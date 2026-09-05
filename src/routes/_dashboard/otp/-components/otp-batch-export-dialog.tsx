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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  copyTextWithFallback,
  downloadTextFile,
  serializeOtpIds,
} from "@/lib/otp-helpers";
import { exportOtps, type OtpItem } from "@/services/otp.service";

export function OtpBatchExportDialog({
  items,
  open,
  onOpenChange,
}: {
  items: OtpItem[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const steam = items.some((item) => item.otp_type === "steamtotp");
  const hotp = items.some((item) => item.otp_type === "hotp");
  const [format, setFormat] = useState<
    "otpauth_text" | "google_auth_migration"
  >("otpauth_text");
  const [values, setValues] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const requestId = useRef(0);
  useEffect(() => {
    if (!open) {
      setValues([]);
      setFormat("otpauth_text");
      setLoading(false);
      requestId.current += 1;
    }
  }, [open]);
  const run = async () => {
    const currentRequest = ++requestId.current;
    setLoading(true);
    try {
      const result = await exportOtps(
        serializeOtpIds(items.map((item) => item.id)),
        format,
      );
      const raw =
        result.payloads ||
        result.uris ||
        (Array.isArray(result.data)
          ? result.data
          : result.data
            ? [result.data]
            : []);
      if (currentRequest === requestId.current) setValues(raw);
    } catch (error) {
      if (currentRequest === requestId.current)
        toast.error((error as Error).message);
    } finally {
      if (currentRequest === requestId.current) setLoading(false);
    }
  };
  const text = values.join("\n");
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] min-w-0 max-w-[calc(100vw-2rem)] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Ekspor {items.length} OTP</DialogTitle>
        </DialogHeader>
        <Select
          value={format}
          onValueChange={(value) => {
            setFormat(value as typeof format);
            setValues([]);
          }}
        >
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="otpauth_text">Plaintext OTPAuth</SelectItem>
            <SelectItem value="google_auth_migration" disabled={steam}>
              Google Authenticator QR
            </SelectItem>
          </SelectContent>
        </Select>
        {steam && (
          <p className="text-xs text-muted-foreground">
            Google Authenticator tidak mendukung Steam. Gunakan plaintext
            OTPAuth.
          </p>
        )}
        {hotp && (
          <p className="text-xs text-muted-foreground">
            Ekspor HOTP memakai snapshot counter saat ini. Jaga sinkronisasi
            counter.
          </p>
        )}
        {values.length ? (
          format === "otpauth_text" ? (
            <div className="flex min-w-0 flex-col gap-3">
              <Textarea
                aria-label="URI OTPAuth yang diekspor"
                readOnly
                value={text}
                rows={10}
                className="max-h-80 min-w-0 max-w-full resize-y overflow-auto whitespace-pre [field-sizing:fixed]"
              />
              <div className="grid gap-2 sm:grid-cols-2">
                <Button
                  onClick={() =>
                    void copyTextWithFallback(text)
                      .then(() => toast.success("Semua URI disalin."))
                      .catch((error) => toast.error(error.message))
                  }
                >
                  Salin semua
                </Button>
                <Button
                  variant="outline"
                  onClick={() =>
                    downloadTextFile(`${text}\n`, "atlas-otp-export.txt")
                  }
                >
                  Unduh .txt
                </Button>
              </div>
            </div>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2">
              {values.map((value, index) => (
                <div
                  key={`${index}-${value.length}`}
                  className="flex flex-col items-center gap-2"
                >
                  <p className="text-sm font-medium">
                    QR {index + 1} dari {values.length}
                  </p>
                  <QRCodeSVG
                    className="h-auto max-w-full"
                    value={value}
                    size={240}
                    level="M"
                  />
                </div>
              ))}
            </div>
          )
        ) : (
          <Button disabled={loading} onClick={() => void run()}>
            {loading ? "Menyiapkan..." : "Buat ekspor"}
          </Button>
        )}
      </DialogContent>
    </Dialog>
  );
}
