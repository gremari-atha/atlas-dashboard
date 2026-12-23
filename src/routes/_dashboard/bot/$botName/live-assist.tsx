import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Loader2,
  MonitorSmartphone,
  Send,
  XCircle,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useGlobalAlertDialog } from "@/context-providers/alert-dialog.provider";
import { useWebSocket } from "@/hooks/use-websocket";
import {
  type AttentionRequest,
  attentionPayloadString,
  formatCountdown,
  secondsUntil,
} from "@/lib/attention";
import {
  LIVE_ASSIST_STATUS_LABEL,
  type LiveAssistViewerStatus,
  mapLiveAssistRemoteState,
} from "@/lib/live-assist";
import { getAttentionRequest } from "@/services/attention.service";

type LiveAssistSearch = { request?: string };

export const Route = createFileRoute("/_dashboard/bot/$botName/live-assist")({
  validateSearch: (search: Record<string, unknown>): LiveAssistSearch => ({
    request:
      typeof search.request === "string" && search.request.length > 0
        ? search.request
        : undefined,
  }),
  component: LiveAssistRoute,
});

type ViewerStatus = LiveAssistViewerStatus;

interface LiveAssistFrame {
  requestId: string;
  seq: number;
  ts: number;
  width: number;
  height: number;
  dpr: number;
  bytes: number;
  captureMs: number;
  reason: string;
  page: string;
  data: string;
}

interface LiveAssistStateData {
  requestId?: string;
  status?: string;
  warning?: string;
  note?: string;
  resolvedBy?: string;
}

interface LiveAssistErrorData {
  requestId?: string;
  code?: string;
  message?: string;
  status?: string;
}

function LiveAssistRoute() {
  const { botName } = Route.useParams();
  const search = Route.useSearch();
  const navigate = useNavigate();
  const requestId = search.request;
  const { isConnected: isWsConnected, subscribe, send } = useWebSocket();
  const { showAlertDialog } = useGlobalAlertDialog();

  const [request, setRequest] = useState<AttentionRequest | null>(null);
  const [status, setStatus] = useState<ViewerStatus>("loading");
  const [frame, setFrame] = useState<LiveAssistFrame | null>(null);
  const [warning, setWarning] = useState<string | null>(null);
  const [stats, setStats] = useState({
    fps: 0,
    bytes: 0,
    frames: 0,
    inputs: 0,
  });
  const [now, setNow] = useState(() => Date.now());
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const joinedRef = useRef(false);
  const rejectedRef = useRef(false);
  const finalRef = useRef(false);
  const redirectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const frameTimesRef = useRef<number[]>([]);
  const lastMoveSentRef = useRef(0);
  const pointerDownRef = useRef(false);
  const inputCountRef = useRef(0);

  const goToActions = useCallback(() => {
    if (!requestId) return;
    navigate({
      to: "/bot/$botName",
      params: { botName },
      search: { tab: "tindakan", request: requestId },
      replace: true,
    });
  }, [botName, navigate, requestId]);

  useEffect(() => {
    setRequest(null);
    setFrame(null);
    setStatus("loading");
    setWarning(null);
    setStats({ fps: 0, bytes: 0, frames: 0, inputs: 0 });
    joinedRef.current = false;
    rejectedRef.current = false;
    finalRef.current = false;
    frameTimesRef.current = [];
    inputCountRef.current = 0;
    if (!requestId) {
      setStatus("invalid");
      return;
    }
    let cancelled = false;
    getAttentionRequest(requestId)
      .then((loaded) => {
        if (cancelled) return;
        setRequest(loaded);
        if (loaded.kind !== "live_assist") {
          setStatus("invalid");
          finalRef.current = true;
          return;
        }
        if (
          loaded.status === "resolved" ||
          loaded.status === "expired" ||
          loaded.status === "cancelled"
        ) {
          finalRef.current = true;
          setStatus(loaded.status);
          return;
        }
        setStatus("waiting");
      })
      .catch(() => {
        if (!cancelled) setStatus("not_found");
      });
    return () => {
      cancelled = true;
    };
  }, [requestId]);

  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    // Input events (especially pointer moves) can arrive at 60Hz; update the
    // counter in batches so sending input does not trigger a React render per event.
    const interval = setInterval(() => {
      setStats((current) =>
        current.inputs === inputCountRef.current
          ? current
          : { ...current, inputs: inputCountRef.current },
      );
    }, 200);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (
      !requestId ||
      !isWsConnected ||
      !request ||
      finalRef.current ||
      rejectedRef.current ||
      request.kind !== "live_assist"
    ) {
      return;
    }
    joinedRef.current = true;
    send("live-assist:join", { requestId });
  }, [isWsConnected, request, requestId, send]);

  useEffect(() => {
    if (!requestId) return;
    return () => {
      if (joinedRef.current && !finalRef.current && !rejectedRef.current) {
        send("live-assist:leave", { requestId });
      }
      if (redirectTimerRef.current) clearTimeout(redirectTimerRef.current);
    };
  }, [requestId, send]);

  useEffect(() => {
    const scheduleRedirect = (delayMs: number) => {
      if (redirectTimerRef.current) return;
      redirectTimerRef.current = setTimeout(() => {
        goToActions();
      }, delayMs);
    };

    const unsubFrame = subscribe<LiveAssistFrame>(
      "live-assist:frame",
      (data) => {
        if (!data || data.requestId !== requestId) return;
        setFrame(data);
        const nowMs = Date.now();
        frameTimesRef.current.push(nowMs);
        frameTimesRef.current = frameTimesRef.current.filter(
          (timestamp) => nowMs - timestamp <= 2000,
        );
        setStats((current) => ({
          ...current,
          bytes: data.bytes,
          frames: current.frames + 1,
          fps: Number((frameTimesRef.current.length / 2).toFixed(1)),
        }));
        setStatus((current) =>
          current === "waiting" || current === "bot_disconnected"
            ? "connected"
            : current,
        );
        setWarning(null);
      },
      { serverSubscription: false },
    );

    const unsubState = subscribe<LiveAssistStateData>(
      "live-assist:state",
      (data) => {
        if (!data || data.requestId !== requestId) return;
        if (data.warning) setWarning(data.warning);
        else if (data.status === "processing") setWarning(null);
        const mapped = mapLiveAssistRemoteState(data.status);
        if (!mapped) return;
        setStatus(mapped);
        if (mapped === "resolved") {
          finalRef.current = true;
          scheduleRedirect(1600);
        } else if (mapped === "expired") {
          finalRef.current = true;
          scheduleRedirect(900);
        }
      },
      { serverSubscription: false },
    );

    const unsubError = subscribe<LiveAssistErrorData>(
      "live-assist:error",
      (data) => {
        if (!data || (data.requestId && data.requestId !== requestId)) return;
        if (data.code === "viewer_exists") {
          rejectedRef.current = true;
          setStatus("rejected");
          toast.error(data.message || "Viewer lain sudah terhubung");
          return;
        }
        if (
          data.status === "resolved" ||
          data.status === "expired" ||
          data.status === "cancelled"
        ) {
          finalRef.current = true;
          setStatus(data.status);
        }
        if (data.message) toast.error(data.message);
      },
      { serverSubscription: false },
    );

    return () => {
      unsubFrame();
      unsubState();
      unsubError();
    };
  }, [goToActions, requestId, subscribe]);

  useEffect(() => {
    if (!frame || !canvasRef.current) return;
    const image = new Image();
    image.onload = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      canvas.width = frame.width;
      canvas.height = frame.height;
      const context = canvas.getContext("2d");
      context?.drawImage(image, 0, 0, frame.width, frame.height);
    };
    image.src = `data:image/jpeg;base64,${frame.data}`;
  }, [frame]);

  const canInput =
    status === "connected" && isWsConnected && !rejectedRef.current;

  const sendInput = useCallback(
    (payload: Record<string, unknown>) => {
      if (!requestId || !frame || !canInput) return;
      const accepted = send("live-assist:input", {
        requestId,
        frameWidth: frame.width,
        frameHeight: frame.height,
        ...payload,
      });
      if (accepted) {
        inputCountRef.current += 1;
      }
    },
    [canInput, frame, requestId, send],
  );

  const toLogical = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas || !frame) return null;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    return {
      x: ((event.clientX - rect.left) * frame.width) / rect.width,
      y: ((event.clientY - rect.top) * frame.height) / rect.height,
    };
  };

  const confirmOperatorAction = (action: "finish" | "cancel") => {
    showAlertDialog({
      title: action === "finish" ? "Selesai paksa" : "Batalkan Live Assist",
      description:
        action === "finish"
          ? "Bot akan melanjutkan dari kondisi halaman saat ini. Jika captcha masih ada, request baru dapat dibuat."
          : "Operasi yang terblokir tidak dilanjutkan dan module mengikuti fallback captcha.",
      confirmText: action === "finish" ? "Selesai paksa" : "Batalkan",
      onConfirm: async () => {
        if (requestId) {
          finalRef.current = true;
          send(`live-assist:${action}`, { requestId });
          goToActions();
        }
      },
    });
  };

  const expiresIn = secondsUntil(request?.expires_at, now);
  const bannerLabel = LIVE_ASSIST_STATUS_LABEL[status];
  const pageLabel = attentionPayloadString(request?.payload ?? {}, [
    "pageLabel",
    "phase",
  ]);
  const shopLabel = attentionPayloadString(request?.payload ?? {}, [
    "shopName",
    "shopUsername",
  ]);
  const orderId = attentionPayloadString(request?.payload ?? {}, ["orderId"]);
  const captchaType = attentionPayloadString(request?.payload ?? {}, [
    "captchaType",
  ]);
  const isTerminal = useMemo(
    () =>
      status === "resolved" ||
      status === "cancelled" ||
      status === "expired" ||
      status === "final" ||
      status === "invalid" ||
      status === "not_found" ||
      status === "rejected",
    [status],
  );

  return (
    <div className="flex flex-col gap-5 animate-in fade-in duration-300">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" asChild className="cursor-pointer">
          <Link to="/bot/$botName" params={{ botName }}>
            <ArrowLeft className="size-4" />
          </Link>
        </Button>
        <div>
          <h1 className="text-xl font-bold tracking-tight flex items-center gap-2">
            <MonitorSmartphone className="size-5 text-primary" />
            Live Assist — {botName}
          </h1>
          <p className="text-[11px] text-muted-foreground">
            Assisted screenshot relay untuk menyelesaikan captcha Shopee.
          </p>
        </div>
      </div>

      <Card className="border-border/40 bg-card/60 backdrop-blur-md">
        <CardHeader className="pb-3 border-b border-border/30">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <Badge
                variant={status === "connected" ? "default" : "outline"}
                className="text-[9px]"
              >
                {bannerLabel}
              </Badge>
              {request?.module_instance_id && (
                <span className="text-[10px] font-normal text-muted-foreground">
                  Module: {request.module_instance_id}
                </span>
              )}
            </CardTitle>
            <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
              {pageLabel && (
                <Badge variant="outline" className="text-[9px]">
                  Halaman: {pageLabel}
                </Badge>
              )}
              {shopLabel && (
                <Badge variant="outline" className="text-[9px]">
                  Toko: {shopLabel}
                </Badge>
              )}
              {orderId && (
                <Badge variant="outline" className="text-[9px]">
                  Order: {orderId}
                </Badge>
              )}
              {captchaType && (
                <Badge variant="outline" className="text-[9px]">
                  Captcha: {captchaType}
                </Badge>
              )}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-[10px] text-muted-foreground pt-1">
            {request?.expires_at && !isTerminal && (
              <span className="flex items-center gap-1">
                <Clock className="size-3" />
                {expiresIn === 0
                  ? "Kedaluwarsa"
                  : `Sisa waktu ${formatCountdown(expiresIn ?? 0)}`}
              </span>
            )}
            <span>FPS: {stats.fps}</span>
            <span>
              Frame: {(stats.bytes / 1024).toFixed(1)} KB (#{stats.frames})
            </span>
            <span>Input: {stats.inputs}</span>
            <span
              className={
                isWsConnected ? "text-emerald-500" : "text-destructive"
              }
            >
              WS: {isWsConnected ? "CONNECTED" : "DISCONNECTED"}
            </span>
          </div>
        </CardHeader>
        <CardContent className="p-4 space-y-3">
          {status === "loading" && (
            <div className="flex items-center justify-center py-16 gap-2 text-xs text-muted-foreground">
              <Loader2 className="size-4 animate-spin" />
              Memuat Live Assist...
            </div>
          )}

          {status === "not_found" && (
            <div className="flex flex-col items-center gap-3 py-12 text-center">
              <XCircle className="size-8 text-destructive" />
              <p className="text-sm font-medium">Request tidak ditemukan.</p>
              <Button size="sm" variant="outline" asChild>
                <Link
                  to="/bot/$botName"
                  params={{ botName }}
                  search={{ tab: "tindakan" }}
                >
                  Kembali ke tab Tindakan
                </Link>
              </Button>
            </div>
          )}

          {status === "invalid" && (
            <div className="flex flex-col items-center gap-3 py-12 text-center">
              <AlertTriangle className="size-8 text-amber-500" />
              <p className="text-sm font-medium">
                Request ini bukan Live Assist atau tidak memiliki parameter
                request.
              </p>
              <Button size="sm" variant="outline" asChild>
                <Link
                  to="/bot/$botName"
                  params={{ botName }}
                  search={{ tab: "tindakan" }}
                >
                  Kembali ke tab Tindakan
                </Link>
              </Button>
            </div>
          )}

          {status === "rejected" && (
            <div className="flex flex-col items-center gap-3 py-12 text-center">
              <XCircle className="size-8 text-destructive" />
              <p className="text-sm font-medium">
                Viewer lain sudah terhubung untuk request ini.
              </p>
              <p className="text-xs text-muted-foreground">
                Hanya satu viewer aktif per request. Tutup halaman viewer lain
                lalu coba lagi.
              </p>
              <Button size="sm" variant="outline" asChild>
                <Link
                  to="/bot/$botName"
                  params={{ botName }}
                  search={{ tab: "tindakan" }}
                >
                  Kembali ke tab Tindakan
                </Link>
              </Button>
            </div>
          )}

          {status === "final" && (
            <div className="flex flex-col items-center gap-3 py-12 text-center">
              <XCircle className="size-8 text-muted-foreground" />
              <p className="text-sm font-medium">
                Request sudah final
                {request?.resolved_by ? ` (${request.resolved_by})` : ""}.
              </p>
              <Button size="sm" variant="outline" asChild>
                <Link
                  to="/bot/$botName"
                  params={{ botName }}
                  search={{ tab: "tindakan", request: requestId }}
                >
                  Kembali ke tab Tindakan
                </Link>
              </Button>
            </div>
          )}

          {(status === "resolved" ||
            status === "cancelled" ||
            status === "expired") && (
            <div className="flex flex-col items-center gap-3 py-12 text-center">
              {status === "resolved" ? (
                <CheckCircle2 className="size-10 text-emerald-500" />
              ) : (
                <XCircle className="size-10 text-destructive" />
              )}
              <p className="text-sm font-medium">{bannerLabel}</p>
              <p className="text-xs text-muted-foreground">
                {status === "resolved"
                  ? "Module melanjutkan operasi otomatis."
                  : status === "cancelled"
                    ? "Module menjalankan fallback captcha."
                    : "Batas waktu Live Assist tercapai; module menjalankan fallback."}
              </p>
            </div>
          )}

          {!isTerminal &&
            status !== "loading" &&
            status !== "invalid" &&
            status !== "not_found" && (
              <>
                {status === "bot_disconnected" && (
                  <div className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive">
                    Bot terputus sementara. Stream berhenti dan input
                    dinonaktifkan sampai bot tersambung kembali.
                  </div>
                )}
                {warning === "frame_too_large" && (
                  <div className="rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-500">
                    Frame terakhir melebihi batas ukuran; menampilkan frame
                    valid terakhir.
                  </div>
                )}
                <div className="relative overflow-hidden rounded-lg border border-border/50 bg-slate-950">
                  <canvas
                    ref={canvasRef}
                    tabIndex={0}
                    aria-label="Live Assist stream"
                    className={`block w-full h-auto outline-none ${
                      canInput ? "cursor-crosshair" : "cursor-not-allowed"
                    }`}
                    onPointerDown={(event) => {
                      if (!canInput) return;
                      event.currentTarget.focus();
                      const point = toLogical(event);
                      if (!point) return;
                      pointerDownRef.current = true;
                      event.currentTarget.setPointerCapture(event.pointerId);
                      sendInput({
                        type: "mouseDown",
                        ...point,
                        button: event.button,
                      });
                    }}
                    onPointerMove={(event) => {
                      if (!canInput || !frame) return;
                      const point = toLogical(event);
                      if (!point) return;
                      const nowMs = Date.now();
                      if (nowMs - lastMoveSentRef.current < 16) return;
                      lastMoveSentRef.current = nowMs;
                      sendInput({ type: "mouseMove", ...point });
                    }}
                    onPointerUp={(event) => {
                      if (!canInput) return;
                      pointerDownRef.current = false;
                      const point = toLogical(event);
                      if (!point) return;
                      sendInput({
                        type: "mouseUp",
                        ...point,
                        button: event.button,
                      });
                    }}
                    onWheel={(event) => {
                      if (!canInput || !frame) return;
                      event.preventDefault();
                      const canvas = canvasRef.current;
                      if (!canvas) return;
                      const rect = canvas.getBoundingClientRect();
                      sendInput({
                        type: "wheel",
                        x:
                          ((event.clientX - rect.left) * frame.width) /
                          Math.max(1, rect.width),
                        y:
                          ((event.clientY - rect.top) * frame.height) /
                          Math.max(1, rect.height),
                        deltaX: event.deltaX,
                        deltaY: event.deltaY,
                      });
                    }}
                    onKeyDown={(event) => {
                      if (!canInput) return;
                      event.preventDefault();
                      if (
                        event.key.length === 1 &&
                        !event.ctrlKey &&
                        !event.metaKey &&
                        !event.altKey
                      ) {
                        sendInput({ type: "type", text: event.key });
                      } else {
                        sendInput({ type: "keyDown", key: event.key });
                      }
                    }}
                    onKeyUp={(event) => {
                      if (!canInput) return;
                      if (event.key.length === 1 && !event.ctrlKey) return;
                      sendInput({ type: "keyUp", key: event.key });
                    }}
                  />
                  {!frame && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-xs text-slate-400 min-h-[240px]">
                      <Loader2 className="size-5 animate-spin" />
                      {status === "waiting"
                        ? "Menunggu stream dari bot..."
                        : status === "connected"
                          ? "Menyiapkan frame..."
                          : "Stream belum tersedia"}
                    </div>
                  )}
                  {frame && !canInput && (
                    <div className="pointer-events-none absolute inset-0 bg-slate-950/40 flex items-center justify-center">
                      <span className="rounded bg-slate-950/80 px-3 py-1.5 text-[11px] text-slate-200">
                        {status === "bot_disconnected"
                          ? "Bot terputus"
                          : status === "waiting"
                            ? "Menunggu koneksi viewer"
                            : "Input dinonaktifkan"}
                      </span>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[10px] text-muted-foreground max-w-xl">
                    Gunakan mouse/keyboard di atas untuk menyelesaikan captcha.
                    Stream hanya berjalan selama halaman ini terbuka. Frame
                    tidak disimpan ke disk/database.
                  </p>
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => confirmOperatorAction("cancel")}
                      className="h-8 text-xs cursor-pointer border-destructive/30 text-destructive hover:bg-destructive/5"
                    >
                      <XCircle className="size-3.5 mr-1" />
                      Batalkan
                    </Button>
                    <Button
                      size="sm"
                      onClick={() => confirmOperatorAction("finish")}
                      className="h-8 text-xs cursor-pointer"
                    >
                      <Send className="size-3.5 mr-1" />
                      Selesai paksa
                    </Button>
                  </div>
                </div>
              </>
            )}

          {request && (status === "resolved" || status === "final") && (
            <div className="flex justify-center">
              <Button size="sm" variant="outline" asChild>
                <Link
                  to="/bot/$botName"
                  params={{ botName }}
                  search={{ tab: "tindakan", request: requestId }}
                >
                  Kembali ke tab Tindakan
                </Link>
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
