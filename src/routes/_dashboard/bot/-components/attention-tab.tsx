import { ChevronLeft, ChevronRight, Inbox, Loader2 } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useWebSocket } from "@/hooks/use-websocket";
import { getStoredTenant } from "@/lib/api-client";
import {
  type AttentionRequest,
  FINAL_ATTENTION_STATUSES,
  normalizeAttentionRequest,
  PENDING_ATTENTION_STATUSES,
} from "@/lib/attention";
import {
  getAttentionRequest,
  getAttentionRequests,
  resendAttention,
  respondAttention,
} from "@/services/attention.service";
import { AttentionCard } from "./attention-card";

interface AttentionTabProps {
  botName: string;
  botStatus: "ACTIVE" | "STANDBY" | "OFFLINE";
  requestId?: string;
}

const HISTORY_LIMIT = 10;

export function AttentionTab({
  botName,
  botStatus,
  requestId,
}: AttentionTabProps) {
  const tenantId = getStoredTenant()?.id ?? "";
  const { subscribe } = useWebSocket();
  const [pending, setPending] = useState<AttentionRequest[]>([]);
  const [history, setHistory] = useState<AttentionRequest[]>([]);
  const [historyPage, setHistoryPage] = useState(1);
  const [historyTotalPages, setHistoryTotalPages] = useState(1);
  const [loadingPending, setLoadingPending] = useState(true);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [selected, setSelected] = useState<AttentionRequest | null>(null);
  const [highlighted, setHighlighted] = useState<string | null>(null);
  const [busy, setBusy] = useState<Record<string, boolean>>({});
  const [now, setNow] = useState(() => Date.now());
  const scrollTargetRef = useRef<string | null>(null);

  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, []);

  const loadPending = useCallback(async () => {
    try {
      const res = await getAttentionRequests({
        botName,
        status: PENDING_ATTENTION_STATUSES.join(","),
        limit: 100,
      });
      setPending(res.items);
    } catch (error) {
      console.error("Failed to load pending attention requests", error);
    } finally {
      setLoadingPending(false);
    }
  }, [botName]);

  const loadHistory = useCallback(async () => {
    try {
      const res = await getAttentionRequests({
        botName,
        status: FINAL_ATTENTION_STATUSES.join(","),
        page: historyPage,
        limit: HISTORY_LIMIT,
      });
      setHistory(res.items);
      setHistoryTotalPages(res.paginationData.totalPage || 1);
    } catch (error) {
      console.error("Failed to load attention history", error);
    } finally {
      setLoadingHistory(false);
    }
  }, [botName, historyPage]);

  useEffect(() => {
    if (!botName) return;
    setPending([]);
    setHistory([]);
    setHistoryPage(1);
    setSelected(null);
    setHighlighted(null);
    setLoadingPending(true);
    setLoadingHistory(true);
  }, [botName]);

  useEffect(() => {
    void loadPending();
  }, [loadPending]);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  useEffect(() => {
    if (!tenantId) return;
    const unsubscribe = subscribe(
      `bot:attention:${tenantId}`,
      (data: { action?: string; request?: unknown }) => {
        if (!data?.request) return;
        const request = normalizeAttentionRequest(data.request);
        if (request.bot_name !== botName) return;
        setPending((current) => {
          if (request.status === "pending" || request.status === "processing") {
            const exists = current.some((item) => item.id === request.id);
            const next = exists
              ? current.map((item) => (item.id === request.id ? request : item))
              : [request, ...current];
            return next.sort((a, b) =>
              b.created_at.localeCompare(a.created_at),
            );
          }
          return current.filter((item) => item.id !== request.id);
        });
        if (
          request.status === "resolved" ||
          request.status === "expired" ||
          request.status === "cancelled"
        ) {
          setHistory((current) => {
            const exists = current.some((item) => item.id === request.id);
            if (!exists && historyPage !== 1) return current;
            const next = exists
              ? current.map((item) => (item.id === request.id ? request : item))
              : [request, ...current];
            return next
              .sort((a, b) => b.created_at.localeCompare(a.created_at))
              .slice(0, HISTORY_LIMIT);
          });
        }
      },
    );
    return () => unsubscribe();
  }, [subscribe, tenantId, botName, historyPage]);

  // Deep-link: load the request even when it is on another history page.
  useEffect(() => {
    if (!requestId) return;
    let cancelled = false;
    getAttentionRequest(requestId)
      .then((request) => {
        if (cancelled) return;
        setSelected(request);
        scrollTargetRef.current = request.id;
      })
      .catch(() => {
        if (!cancelled) setSelected(null);
      });
    return () => {
      cancelled = true;
    };
  }, [requestId]);

  const selectedInLists = useMemo(() => {
    if (!selected) return false;
    return [...pending, ...history].some((item) => item.id === selected.id);
  }, [selected, pending, history]);

  useEffect(() => {
    if (!requestId) return;
    const loaded =
      selected?.id === requestId ||
      pending.some((item) => item.id === requestId) ||
      history.some((item) => item.id === requestId);
    if (!loaded) return;
    const element = document.querySelector(
      `[data-request-id="${CSS.escape(requestId)}"]`,
    );
    if (!element) return;
    element.scrollIntoView({ behavior: "smooth", block: "center" });
    setHighlighted(requestId);
    const timeout = setTimeout(() => {
      setHighlighted((current) => (current === requestId ? null : current));
    }, 4000);
    return () => clearTimeout(timeout);
  }, [requestId, pending, history, selected]);

  const applyUpdated = useCallback((updated: AttentionRequest) => {
    setSelected((current) => (current?.id === updated.id ? updated : current));
    if (updated.status === "pending" || updated.status === "processing") {
      setPending((current) => {
        const exists = current.some((item) => item.id === updated.id);
        return exists
          ? current.map((item) => (item.id === updated.id ? updated : item))
          : [updated, ...current];
      });
      setHistory((current) => current.filter((item) => item.id !== updated.id));
    } else {
      setPending((current) => current.filter((item) => item.id !== updated.id));
      setHistory((current) => {
        const exists = current.some((item) => item.id === updated.id);
        const next = exists
          ? current.map((item) => (item.id === updated.id ? updated : item))
          : [updated, ...current];
        return next
          .sort((a, b) => b.created_at.localeCompare(a.created_at))
          .slice(0, HISTORY_LIMIT);
      });
    }
  }, []);

  const handleRespond = useCallback(
    async (id: string, value?: string) => {
      setBusy((current) => ({ ...current, [id]: true }));
      try {
        const updated = await respondAttention(id, value);
        applyUpdated(updated);
        toast.success("Tindakan berhasil dikirim");
      } finally {
        setBusy((current) => ({ ...current, [id]: false }));
      }
    },
    [applyUpdated],
  );

  const handleResend = useCallback(async (id: string) => {
    setBusy((current) => ({ ...current, [id]: true }));
    try {
      await resendAttention(id);
      toast.success("Permintaan kirim ulang OTP dikirim ke bot");
    } finally {
      setBusy((current) => ({ ...current, [id]: false }));
    }
  }, []);

  const sortedPending = useMemo(
    () => [...pending].sort((a, b) => b.created_at.localeCompare(a.created_at)),
    [pending],
  );

  return (
    <div className="flex flex-col gap-6">
      <Card className="border-border/40 bg-card/60 backdrop-blur-md">
        <CardHeader className="pb-3 border-b border-border/30 flex flex-row items-center justify-between space-y-0">
          <div>
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              Perlu Tindakan
              <Badge variant="outline" className="text-[9px]">
                {sortedPending.length}
              </Badge>
            </CardTitle>
            <CardDescription className="text-[10px]">
              Permintaan OTP, aksi, pemberitahuan, dan Live Assist yang menunggu
              tindakan Anda.
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent className="p-4 space-y-3">
          {loadingPending ? (
            <div className="flex items-center justify-center py-8 text-xs text-muted-foreground gap-2">
              <Loader2 className="size-4 animate-spin" />
              Memuat tindakan...
            </div>
          ) : sortedPending.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-8 text-xs text-muted-foreground gap-2">
              <Inbox className="size-6 opacity-40" />
              Tidak ada tindakan yang menunggu.
            </div>
          ) : (
            sortedPending.map((request) => (
              <AttentionCard
                key={request.id}
                request={request}
                botStatus={botStatus}
                now={now}
                busy={busy[request.id] === true}
                highlighted={highlighted === request.id}
                onRespond={handleRespond}
                onResend={handleResend}
              />
            ))
          )}
        </CardContent>
      </Card>

      {requestId && selected && !selectedInLists && (
        <Card className="border-border/40 bg-card/60 backdrop-blur-md">
          <CardHeader className="pb-3 border-b border-border/30">
            <CardTitle className="text-sm font-semibold">
              Request dari tautan
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4">
            <AttentionCard
              request={selected}
              botStatus={botStatus}
              now={now}
              busy={busy[selected.id] === true}
              highlighted={highlighted === selected.id}
              onRespond={handleRespond}
              onResend={handleResend}
            />
          </CardContent>
        </Card>
      )}

      <Card className="border-border/40 bg-card/60 backdrop-blur-md">
        <CardHeader className="pb-3 border-b border-border/30">
          <CardTitle className="text-sm font-semibold">Riwayat</CardTitle>
          <CardDescription className="text-[10px]">
            Request final dalam 1 bulan terakhir. Data lebih lama terhapus
            otomatis oleh retensi.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-4 space-y-3">
          {loadingHistory ? (
            <div className="flex items-center justify-center py-6 text-xs text-muted-foreground gap-2">
              <Loader2 className="size-4 animate-spin" />
              Memuat riwayat...
            </div>
          ) : history.length === 0 ? (
            <div className="text-center py-6 text-xs text-muted-foreground italic">
              Belum ada riwayat tindakan.
            </div>
          ) : (
            history
              .filter((item) => item.id !== requestId || selectedInLists)
              .map((request) => (
                <AttentionCard
                  key={request.id}
                  request={request}
                  botStatus={botStatus}
                  now={now}
                  busy={false}
                  highlighted={highlighted === request.id}
                  onRespond={handleRespond}
                  onResend={handleResend}
                />
              ))
          )}

          <div className="flex items-center justify-between pt-2">
            <span className="text-[10px] text-muted-foreground">
              Halaman {historyPage} dari {historyTotalPages}
            </span>
            <div className="flex items-center gap-1.5">
              <Button
                size="sm"
                variant="outline"
                className="h-7 text-[10px] cursor-pointer"
                disabled={historyPage <= 1 || loadingHistory}
                onClick={() => setHistoryPage((page) => Math.max(1, page - 1))}
              >
                <ChevronLeft className="size-3.5" />
                Sebelumnya
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="h-7 text-[10px] cursor-pointer"
                disabled={historyPage >= historyTotalPages || loadingHistory}
                onClick={() =>
                  setHistoryPage((page) =>
                    Math.min(historyTotalPages, page + 1),
                  )
                }
              >
                Berikutnya
                <ChevronRight className="size-3.5" />
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
