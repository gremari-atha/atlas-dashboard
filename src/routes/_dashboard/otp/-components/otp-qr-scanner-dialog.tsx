import { BrowserQRCodeReader } from "@zxing/browser";
import { useEffect, useRef, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export function stopVideoStream(video: HTMLVideoElement | null): void {
  if (!video?.srcObject) return;
  for (const track of (video.srcObject as MediaStream).getTracks())
    track.stop();
  video.srcObject = null;
}

export function OtpQrScannerDialog({
  open,
  onOpenChange,
  onDecoded,
  keepOpenAfterDecode = false,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDecoded: (value: string) => void;
  keepOpenAfterDecode?: boolean;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const onDecodedRef = useRef(onDecoded);
  const onOpenChangeRef = useRef(onOpenChange);
  onDecodedRef.current = onDecoded;
  onOpenChangeRef.current = onOpenChange;
  const [error, setError] = useState("");
  useEffect(() => {
    if (!open || !videoRef.current) return;
    setError("");
    const reader = new BrowserQRCodeReader();
    let disposed = false;
    let lastValue = "";
    let controls:
      | Awaited<ReturnType<typeof reader.decodeFromVideoDevice>>
      | undefined;
    reader
      .decodeFromVideoDevice(undefined, videoRef.current, (result) => {
        if (result && !disposed && result.getText() !== lastValue) {
          lastValue = result.getText();
          onDecodedRef.current(lastValue);
          if (!keepOpenAfterDecode) onOpenChangeRef.current(false);
        }
      })
      .then((value) => {
        if (disposed) {
          value.stop();
          return;
        }
        controls = value;
      })
      .catch((reason) => {
        if (!disposed)
          setError(
            reason instanceof Error ? reason.message : "Kamera tidak tersedia",
          );
      });
    return () => {
      disposed = true;
      controls?.stop();
      reader.reset();
      stopVideoStream(videoRef.current);
    };
  }, [keepOpenAfterDecode, open]);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Pindai QR OTP</DialogTitle>
        </DialogHeader>
        <video
          ref={videoRef}
          className="aspect-video w-full rounded-lg bg-muted"
          muted
          playsInline
          aria-label="Pratinjau kamera pemindai QR"
        />
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
      </DialogContent>
    </Dialog>
  );
}
