// @vitest-environment jsdom

import { describe, expect, it, vi } from "vitest";
import { stopVideoStream } from "./otp-qr-scanner-dialog";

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
