import { QRCodeSVG } from "qrcode.react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { copyTextWithFallback, downloadTextFile } from "@/lib/otp-helpers";
import { exportOtp, type OtpItem } from "@/services/otp.service";

export function OtpExportDialog({
  otp,
  open,
  onOpenChange,
}: {
  otp: OtpItem;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [uri, setUri] = useState("");
  const [loading, setLoading] = useState(false);
  const requestId = useRef(0);
  useEffect(() => {
    if (!open) {
      requestId.current += 1;
      setUri("");
      setLoading(false);
    }
  }, [open]);
  const load = async () => {
    const currentRequest = ++requestId.current;
    setLoading(true);
    try {
      const result = await exportOtp(otp.id);
      if (currentRequest !== requestId.current) return;
      setUri(
        result.uri || (typeof result.data === "string" ? result.data : ""),
      );
    } catch (error) {
      if (currentRequest === requestId.current)
        toast.error((error as Error).message);
    } finally {
      if (currentRequest === requestId.current) setLoading(false);
    }
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="min-w-0 max-w-[calc(100vw-2rem)]">
        <DialogHeader>
          <DialogTitle>Ekspor {otp.label}</DialogTitle>
        </DialogHeader>
        {uri ? (
          <div className="flex min-w-0 flex-col items-center gap-4">
            <QRCodeSVG
              className="h-auto max-w-full"
              value={uri}
              size={256}
              level="M"
            />
            <Textarea
              aria-label="URI OTPAuth"
              readOnly
              value={uri}
              className="max-h-40 min-w-0 max-w-full resize-y overflow-auto whitespace-pre [field-sizing:fixed]"
            />
            <div className="grid w-full gap-2 sm:grid-cols-2">
              <Button
                onClick={() =>
                  void copyTextWithFallback(uri)
                    .then(() => toast.success("URI disalin."))
                    .catch((error) => toast.error(error.message))
                }
              >
                Salin URI
              </Button>
              <Button
                variant="outline"
                onClick={() =>
                  downloadTextFile(`${uri}\n`, `${otp.label || "otp"}.txt`)
                }
              >
                Unduh .txt
              </Button>
            </div>
            {otp.otp_type === "hotp" && (
              <p className="text-xs text-muted-foreground">
                Pastikan counter HOTP tetap tersinkron setelah ekspor.
              </p>
            )}
          </div>
        ) : (
          <Button disabled={loading} onClick={() => void load()}>
            {loading ? "Membuka..." : "Tampilkan rahasia ekspor"}
          </Button>
        )}
      </DialogContent>
    </Dialog>
  );
}
