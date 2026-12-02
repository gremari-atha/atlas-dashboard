// @vitest-environment jsdom

import { BrowserQRCodeReader } from "@zxing/browser";
import { afterEach, expect, it, vi } from "vitest";
import { decodeQrImage } from "./qr-decoder";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("returns the decoded image value and revokes its temporary URL", async () => {
  const revoke = vi.fn();
  vi.stubGlobal(
    "URL",
    class extends URL {
      static createObjectURL = vi.fn(() => "blob:synthetic-qr");
      static revokeObjectURL = revoke;
    },
  );
  vi.spyOn(
    BrowserQRCodeReader.prototype,
    "decodeFromImageUrl",
  ).mockResolvedValue({
    getText: () => "synthetic-otp-uri",
  } as Awaited<ReturnType<BrowserQRCodeReader["decodeFromImageUrl"]>>);

  await expect(decodeQrImage(new Blob(["synthetic-image"]))).resolves.toBe(
    "synthetic-otp-uri",
  );
  expect(revoke).toHaveBeenCalledWith("blob:synthetic-qr");
});
