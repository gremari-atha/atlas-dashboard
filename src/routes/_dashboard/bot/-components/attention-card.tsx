import { Bell, Clock, ExternalLink, Loader2, Send } from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  type AttentionRequest,
  attentionPayloadString,
  attentionResolvedByLabel,
  formatCountdown,
  resendCooldownSeconds,
  secondsUntil,
} from "@/lib/attention";

interface AttentionCardProps {
  request: AttentionRequest;
  botStatus: "ACTIVE" | "STANDBY" | "OFFLINE";
  now: number;
  busy?: boolean;
  highlighted?: boolean;
  onRespond: (id: string, value?: string) => Promise<void>;
  onResend: (id: string) => Promise<void>;
}

const STATUS_LABEL: Record<string, string> = {
  pending: "Menunggu",
  processing: "Diproses",
  resolved: "Selesai",
  expired: "Kedaluwarsa",
  cancelled: "Dibatalkan",
};

const KIND_LABEL: Record<string, string> = {
  otp: "OTP",
  submit: "Aksi",
  notice: "Pemberitahuan",
  live_assist: "Live Assist",
};

export function AttentionCard({
  request,
  botStatus,
  now,
  busy = false,
  highlighted = false,
  onRespond,
  onResend,
}: AttentionCardProps) {
  const [value, setValue] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);

  const offline = botStatus === "OFFLINE";
  const isPending = request.status === "pending";
  const isProcessing = request.status === "processing";
  const isFinal = !isPending && !isProcessing;
  const remaining = secondsUntil(request.expires_at, now);
  const cooldown = resendCooldownSeconds(request.payload, now);
  const contextLabel = attentionPayloadString(request.payload, [
    "pageLabel",
    "label",
    "phase",
  ]);
  const shopName = attentionPayloadString(request.payload, [
    "shopName",
    "shopUsername",
  ]);
  const orderId = attentionPayloadString(request.payload, ["orderId"]);
  const captchaType = attentionPayloadString(request.payload, ["captchaType"]);

  const submitOtp = async () => {
    const trimmed = value.trim();
    if (!trimmed) {
      setLocalError("Kode OTP wajib diisi");
      return;
    }
    setLocalError(null);
    try {
      await onRespond(request.id, trimmed);
    } catch (error) {
      setLocalError(error instanceof Error ? error.message : "Gagal mengirim");
    }
  };

  const respond = async (payloadValue?: string) => {
    setLocalError(null);
    try {
      await onRespond(request.id, payloadValue);
    } catch (error) {
      setLocalError(error instanceof Error ? error.message : "Gagal mengirim");
    }
  };

  const resend = async () => {
    setLocalError(null);
    try {
      await onResend(request.id);
    } catch (error) {
      setLocalError(
        error instanceof Error ? error.message : "Gagal mengirim ulang OTP",
      );
    }
  };

  return (
    <Card
      data-request-id={request.id}
      className={`border-border/40 bg-card/60 transition-all ${
        highlighted ? "ring-2 ring-primary shadow-lg" : ""
      }`}
    >
      <CardHeader className="pb-2">
        <div className="flex items-start justify-between gap-2">
          <CardTitle className="text-sm font-semibold flex items-center gap-2">
            <Bell className="size-4 text-primary" />
            {request.title || KIND_LABEL[request.kind] || request.kind}
          </CardTitle>
          <div className="flex items-center gap-1.5 shrink-0">
            <Badge variant="outline" className="text-[9px]">
              {KIND_LABEL[request.kind] ?? request.kind}
            </Badge>
            <Badge
              variant={isFinal ? "secondary" : "default"}
              className="text-[9px]"
            >
              {STATUS_LABEL[request.status] ?? request.status}
            </Badge>
          </div>
        </div>
        <div className="text-[10px] text-muted-foreground flex flex-wrap gap-x-3 gap-y-1">
          <span>Bot: {request.bot_name}</span>
          {request.module_instance_id && (
            <span>Module: {request.module_instance_id}</span>
          )}
          <span>
            Dibuat:{" "}
            {request.created_at
              ? new Date(request.created_at).toLocaleString("id-ID")
              : "-"}
          </span>
          {request.expires_at && !isFinal && (
            <span className="flex items-center gap-1">
              <Clock className="size-3" />
              {remaining === 0
                ? "Kedaluwarsa"
                : `Sisa ${formatCountdown(remaining ?? 0)}`}
            </span>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-3 pt-1">
        {request.prompt && (
          <p className="text-xs text-foreground/90 whitespace-pre-wrap">
            {request.prompt}
          </p>
        )}

        {(contextLabel || shopName || orderId || captchaType) && (
          <div className="flex flex-wrap gap-1.5 text-[10px]">
            {contextLabel && (
              <Badge variant="outline" className="text-[9px]">
                Halaman: {contextLabel}
              </Badge>
            )}
            {shopName && (
              <Badge variant="outline" className="text-[9px]">
                Toko: {shopName}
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
        )}

        {request.attempt > 0 && (
          <p className="text-[10px] text-muted-foreground">
            Percobaan: {request.attempt}
          </p>
        )}
        {request.last_error && (
          <p className="text-[11px] text-destructive bg-destructive/10 border border-destructive/20 rounded px-2 py-1.5">
            {request.last_error}
          </p>
        )}
        {localError && (
          <p className="text-[11px] text-destructive">{localError}</p>
        )}

        {request.kind === "otp" && (
          <div className="space-y-2">
            <div className="flex gap-2">
              <Input
                type="text"
                autoComplete="one-time-code"
                spellCheck={false}
                placeholder="Masukkan kode OTP"
                value={value}
                disabled={!isPending || busy || offline}
                onChange={(event) => setValue(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && isPending && !busy && !offline) {
                    void submitOtp();
                  }
                }}
                className="h-9 text-xs font-mono"
              />
              <Button
                size="sm"
                onClick={() => void submitOtp()}
                disabled={!isPending || busy || offline}
                className="h-9 text-xs cursor-pointer"
              >
                {busy || isProcessing ? (
                  <Loader2 className="size-3.5 animate-spin mr-1" />
                ) : (
                  <Send className="size-3.5 mr-1" />
                )}
                Kirim
              </Button>
            </div>
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={() => void resend()}
                disabled={!isPending || busy || offline || cooldown > 0}
                className="h-8 text-[11px] cursor-pointer"
              >
                {cooldown > 0
                  ? `Kirim ulang OTP (${cooldown}d)`
                  : "Kirim ulang OTP"}
              </Button>
              {isProcessing && (
                <span className="text-[10px] text-muted-foreground">
                  Memverifikasi OTP...
                </span>
              )}
            </div>
          </div>
        )}

        {request.kind === "submit" && (
          <div className="flex flex-wrap items-center gap-2">
            {isPending && (
              <Button
                size="sm"
                onClick={() => void respond()}
                disabled={busy || offline}
                className="h-8 text-xs cursor-pointer"
              >
                {busy ? (
                  <Loader2 className="size-3.5 animate-spin mr-1" />
                ) : null}
                {attentionPayloadString(request.payload, ["action"]) ===
                "login_again"
                  ? "Login ulang"
                  : request.title || "Lanjutkan"}
              </Button>
            )}
            {isProcessing && (
              <span className="text-[10px] text-muted-foreground">
                Sedang diproses bot...
              </span>
            )}
          </div>
        )}

        {request.kind === "notice" && (
          <div className="flex items-center gap-2">
            {isPending && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => void respond()}
                disabled={busy || offline}
                className="h-8 text-xs cursor-pointer"
              >
                {busy ? (
                  <Loader2 className="size-3.5 animate-spin mr-1" />
                ) : null}
                Tandai dibaca
              </Button>
            )}
          </div>
        )}

        {request.kind === "live_assist" && (
          <div className="flex flex-wrap items-center gap-2">
            {!isFinal ? (
              <Button
                size="sm"
                asChild
                disabled={offline}
                className="h-8 text-xs cursor-pointer"
              >
                <a
                  href={`/bot/${encodeURIComponent(
                    request.bot_name,
                  )}/live-assist?request=${encodeURIComponent(request.id)}`}
                >
                  <ExternalLink className="size-3.5 mr-1" />
                  Buka Live Assist
                </a>
              </Button>
            ) : null}
            {offline && !isFinal && (
              <span className="text-[10px] text-destructive">Bot offline</span>
            )}
            {request.status === "processing" && (
              <span className="text-[10px] text-muted-foreground">
                Viewer terhubung
              </span>
            )}
          </div>
        )}

        {offline && !isFinal && request.kind !== "live_assist" && (
          <p className="text-[10px] text-destructive">
            Bot offline — tindakan tidak dapat dikirim sampai bot kembali.
          </p>
        )}

        {isFinal && request.resolved_by && (
          <p className="text-[10px] text-muted-foreground">
            {attentionResolvedByLabel(request.resolved_by)}
            {request.resolved_at
              ? ` • ${new Date(request.resolved_at).toLocaleString("id-ID")}`
              : ""}
            {request.resolved_note ? ` — ${request.resolved_note}` : ""}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
