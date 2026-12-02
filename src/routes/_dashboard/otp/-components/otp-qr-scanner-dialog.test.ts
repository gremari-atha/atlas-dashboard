// @vitest-environment jsdom

import { BrowserQRCodeReader } from "@zxing/browser";
import { render, waitFor } from "@testing-library/react";
import { createElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { OtpQrScannerDialog, stopVideoStream } from "./otp-qr-scanner-dialog";

afterEach(() => vi.restoreAllMocks());

it("closes a camera scan using the reader controls without a reset API", async () => {
  const stop = vi.fn();
  vi.spyOn(
    BrowserQRCodeReader.prototype,
    "decodeFromVideoDevice",
  ).mockResolvedValue({
    stop,
  });
  const view = render(
    createElement(OtpQrScannerDialog, {
      open: true,
      onOpenChange: vi.fn(),
      onDecoded: vi.fn(),
    }),
  );
  await waitFor(() =>
    expect(
      BrowserQRCodeReader.prototype.decodeFromVideoDevice,
    ).toHaveBeenCalledOnce(),
  );
  // Let the decode promise install its controls before closing the dialog.
  await Promise.resolve();
  view.unmount();
  expect(stop).toHaveBeenCalledOnce();
});

describe("stopVideoStream", () => {
  it("stops every camera track and clears the video source", () => {
    const first = { stop: vi.fn() };
    const second = { stop: vi.fn() };
    const video = document.createElement("video");
    Object.defineProperty(video, "srcObject", {
      configurable: true,
      writable: true,
      value: { getTracks: () => [first, second] },
    });
    stopVideoStream(video);
    expect(first.stop).toHaveBeenCalledOnce();
    expect(second.stop).toHaveBeenCalledOnce();
    expect(video.srcObject).toBeNull();
  });
});
