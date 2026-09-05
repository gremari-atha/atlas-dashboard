import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Camera } from "lucide-react";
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
import {
  importOtps,
  type OtpImportCandidate,
  previewOtpImport,
} from "@/services/otp.service";
import { OtpImportCandidateRow } from "./otp-import-candidate";
import { OtpQrInput } from "./otp-qr-input";
import { OtpQrScannerDialog } from "./otp-qr-scanner-dialog";

export function OtpImportDialog({
  open,
  onOpenChange,
  initialPayloads = [],
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialPayloads?: string[];
}) {
  const queryClient = useQueryClient();
  const [text, setText] = useState("");
  const [payloads, setPayloads] = useState<string[]>([]);
  const [candidates, setCandidates] = useState<OtpImportCandidate[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [cameraOpen, setCameraOpen] = useState(false);
  const requestRef = useRef<AbortController | null>(null);
  const openRef = useRef(open);
  openRef.current = open;
  useEffect(() => {
    if (open && initialPayloads.length) {
      setPayloads(initialPayloads);
      setText(initialPayloads.join("\n"));
    }
  }, [open, initialPayloads]);
  const reset = () => {
    setText("");
    setPayloads([]);
    setCandidates([]);
    setSelected(new Set());
    setCameraOpen(false);
    requestRef.current?.abort();
    requestRef.current = null;
    preview.reset();
    persist.reset();
  };
  const close = (next: boolean) => {
    if (!next) reset();
    onOpenChange(next);
  };
  const preview = useMutation({
    mutationFn: async (values: string[]) => {
      requestRef.current?.abort();
      const controller = new AbortController();
      requestRef.current = controller;
      return previewOtpImport(values, controller.signal);
    },
    onSuccess: (result) => {
      if (!openRef.current) return;
      setCandidates(result.candidates);
      setSelected(
        new Set(
          result.candidates
            .filter((item) => item.status === "valid" && !item.duplicate)
            .map((item) => item.candidate_id),
        ),
      );
    },
    onError: (error) => {
      if (error.name !== "AbortError") toast.error(error.message);
    },
  });
  const persist = useMutation({
    mutationFn: () => importOtps({ payloads, candidate_ids: [...selected] }),
    onSuccess: (result) => {
      if (!openRef.current) return;
      void queryClient.invalidateQueries({ queryKey: ["otp"] });
      toast.success(`${result.imported} OTP berhasil diimpor.`);
      close(false);
    },
    onError: (error) => {
      if (openRef.current) toast.error(error.message);
    },
  });
  const addPayload = (value: string) => {
    const next = [...payloads, value];
    setPayloads(next);
    setText(next.join("\n"));
  };
  return (
    <>
      <Dialog open={open} onOpenChange={close}>
        <DialogContent className="max-h-[90vh] min-w-0 max-w-[calc(100vw-2rem)] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Impor OTP</DialogTitle>
          </DialogHeader>
          {candidates.length ? (
            <div className="flex flex-col gap-3">
              {candidates.map((candidate) => (
                <OtpImportCandidateRow
                  key={candidate.candidate_id}
                  candidate={candidate}
                  selected={selected.has(candidate.candidate_id)}
                  onChange={(checked) =>
                    setSelected((current) => {
                      const next = new Set(current);
                      checked
                        ? next.add(candidate.candidate_id)
                        : next.delete(candidate.candidate_id);
                      return next;
                    })
                  }
                />
              ))}
              <Button
                disabled={!selected.size || persist.isPending}
                onClick={() => persist.mutate()}
              >
                {persist.isPending
                  ? "Mengimpor..."
                  : `Impor ${selected.size} OTP`}
              </Button>
            </div>
          ) : (
            <div className="flex min-w-0 flex-col gap-4">
              <Textarea
                aria-label="Payload impor OTP"
                value={text}
                onChange={(e) => {
                  setText(e.target.value);
                  setPayloads(e.target.value.trim() ? [e.target.value] : []);
                }}
                rows={9}
                placeholder="Tempel JSON, OTPAuth text, atau Google migration payload..."
                className="max-h-80 min-w-0 max-w-full resize-y overflow-auto break-all [field-sizing:fixed]"
              />
              <OtpQrInput
                onDecoded={addPayload}
                onError={(error) => toast.error(error.message)}
              />
              <Button
                type="button"
                variant="outline"
                onClick={() => setCameraOpen(true)}
              >
                <Camera /> Pindai beberapa QR Google
              </Button>
              {payloads.length > 1 && (
                <output className="text-xs text-muted-foreground">
                  {payloads.length} payload QR terkumpul.
                </output>
              )}
              <Button
                disabled={!payloads.length || preview.isPending}
                onClick={() => preview.mutate(payloads)}
              >
                {preview.isPending ? "Memeriksa..." : "Tampilkan Preview"}
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
      <OtpQrScannerDialog
        open={cameraOpen}
        onOpenChange={setCameraOpen}
        onDecoded={addPayload}
        keepOpenAfterDecode
      />
    </>
  );
}
