import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Camera } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import {
  defaultOtpForm,
  OtpForm,
  type OtpFormValue,
} from "@/components/forms/otp.form";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { classifyOtpInput } from "@/lib/otp-input-classifier";
import { createOtp, previewOtp } from "@/services/otp.service";
import { OtpQrInput } from "./otp-qr-input";
import { OtpQrScannerDialog } from "./otp-qr-scanner-dialog";

export function OtpCreateDialog({
  open,
  onOpenChange,
  onImport,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onImport: (payloads: string[]) => void;
}) {
  const queryClient = useQueryClient();
  const [uri, setUri] = useState("");
  const [form, setForm] = useState<OtpFormValue>(defaultOtpForm);
  const [mode, setMode] = useState<"input" | "form">("input");
  const [camera, setCamera] = useState(false);
  const previewController = useRef<AbortController | null>(null);
  const openRef = useRef(open);
  openRef.current = open;
  const reset = () => {
    setUri("");
    setForm(defaultOtpForm);
    setMode("input");
    setCamera(false);
    previewController.current?.abort();
    previewController.current = null;
    mutation.reset();
  };
  const close = (next: boolean) => {
    if (!next) reset();
    onOpenChange(next);
  };
  const decode = async (value: string) => {
    const kind = classifyOtpInput(value);
    if (kind === "google_migration" || kind === "import") {
      close(false);
      onImport([value]);
      return;
    }
    if (kind !== "otpauth") {
      toast.error("Format QR tidak didukung.");
      return;
    }
    try {
      previewController.current?.abort();
      const controller = new AbortController();
      previewController.current = controller;
      const preview = await previewOtp(value, controller.signal);
      if (!openRef.current || controller.signal.aborted) return;
      setUri(value);
      setForm({ ...defaultOtpForm, ...preview, secret: "", account: null });
      setMode("form");
    } catch (error) {
      if ((error as Error).name !== "AbortError")
        toast.error((error as Error).message);
    }
  };
  const mutation = useMutation({
    mutationFn: createOtp,
    onSuccess: () => {
      if (!openRef.current) return;
      void queryClient.invalidateQueries({ queryKey: ["otp"] });
      toast.success("OTP berhasil dibuat.");
      close(false);
    },
    onError: (error) => {
      if (openRef.current) toast.error(error.message);
    },
  });
  return (
    <>
      <Dialog open={open} onOpenChange={close}>
        <DialogContent className="max-h-[90vh] min-w-0 max-w-[calc(100vw-2rem)] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Tambah OTP</DialogTitle>
          </DialogHeader>
          {mode === "input" ? (
            <div className="flex min-w-0 flex-col gap-4">
              <Textarea
                aria-label="Provisioning URI atau payload impor"
                value={uri}
                onChange={(e) => setUri(e.target.value)}
                placeholder="Tempel provisioning URI atau payload impor..."
                rows={5}
                className="max-h-64 min-w-0 max-w-full resize-y overflow-auto break-all [field-sizing:fixed]"
              />
              <div className="grid gap-2 sm:grid-cols-2">
                <Button type="button" onClick={() => void decode(uri)}>
                  Baca Input
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setUri("");
                    setForm(defaultOtpForm);
                    setMode("form");
                  }}
                >
                  Input manual
                </Button>
              </div>
              <OtpQrInput
                onDecoded={(value) => void decode(value)}
                onError={(error) => toast.error(error.message)}
              />
              <Button
                type="button"
                variant="outline"
                onClick={() => setCamera(true)}
              >
                <Camera />
                Gunakan kamera
              </Button>
            </div>
          ) : (
            <OtpForm
              value={form}
              onChange={setForm}
              uri={uri || undefined}
              pending={mutation.isPending}
              onSubmit={(payload) => mutation.mutate(payload)}
            />
          )}
        </DialogContent>
      </Dialog>
      <OtpQrScannerDialog
        open={camera}
        onOpenChange={setCamera}
        onDecoded={(value) => void decode(value)}
      />
    </>
  );
}
