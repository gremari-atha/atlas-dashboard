// @vitest-environment jsdom

import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { calculateClockOffset, useOtpRefresh } from "./use-otp-refresh";

afterEach(() => vi.useRealTimers());

describe("useOtpRefresh", () => {
  it("calculates a stable server offset from receipt time", () => {
    expect(
      calculateClockOffset(
        "2026-09-05T00:00:10.000Z",
        Date.parse("2026-09-05T00:00:00.000Z"),
      ),
    ).toBe(10_000);
  });

  it("ticks countdown time and calls the boundary refresh", () => {
    vi.useFakeTimers();
    vi.setSystemTime("2026-09-05T00:00:00.000Z");
    const refresh = vi.fn();
    const { result } = renderHook(() =>
      useOtpRefresh(
        [{ expires_at: "2026-09-05T00:00:02.000Z" } as never],
        "2026-09-05T00:00:00.000Z",
        refresh,
      ),
    );
    const start = result.current.now;
    act(() => vi.advanceTimersByTime(1_000));
    expect(result.current.now).toBe(start + 1_000);
    act(() => vi.advanceTimersByTime(1_100));
    expect(refresh).toHaveBeenCalledTimes(1);
  });
});
