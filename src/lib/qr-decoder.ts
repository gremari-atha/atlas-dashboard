import { BrowserQRCodeReader } from "@zxing/browser";

export async function decodeQrImage(
  source: Blob | File | string,
): Promise<string> {
  const reader = new BrowserQRCodeReader();
  const objectUrl =
    typeof source === "string" ? source : URL.createObjectURL(source);
  try {
    return (await reader.decodeFromImageUrl(objectUrl)).getText();
  } finally {
    if (typeof source !== "string") URL.revokeObjectURL(objectUrl);
    reader.reset();
  }
}

export async function decodeQrFromClipboard(
  items: readonly ClipboardItem[],
): Promise<string> {
  for (const item of items) {
    const imageType = item.types.find((type) => type.startsWith("image/"));
    if (imageType) return decodeQrImage(await item.getType(imageType));
  }
  throw new Error("Clipboard tidak berisi gambar QR.");
}
