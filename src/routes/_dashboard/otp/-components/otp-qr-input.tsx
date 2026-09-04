import { ClipboardPaste, Image } from "lucide-react";
import { Button } from "@/components/ui/button";
import { decodeQrFromClipboard, decodeQrImage } from "@/lib/qr-decoder";

export function OtpQrInput({
  onDecoded,
  onError,
}: {
  onDecoded: (value: string) => void;
  onError: (error: Error) => void;
}) {
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      <label className="inline-flex">
        <input
          className="sr-only"
          type="file"
          accept="image/*"
          onChange={async (event) => {
            const file = event.target.files?.[0];
            if (!file) return;
            try {
              onDecoded(await decodeQrImage(file));
            } catch (error) {
              onError(error as Error);
            } finally {
              event.target.value = "";
            }
          }}
        />
        <span className="inline-flex h-9 w-full cursor-pointer items-center justify-center gap-2 rounded-md border px-4 text-sm">
          <Image />
          Unggah gambar QR
        </span>
      </label>
      <Button
        type="button"
        variant="outline"
        onClick={async () => {
          try {
            onDecoded(
              await decodeQrFromClipboard(await navigator.clipboard.read()),
            );
          } catch (error) {
            onError(error as Error);
          }
        }}
      >
        <ClipboardPaste />
        Tempel gambar
      </Button>
    </div>
  );
}
