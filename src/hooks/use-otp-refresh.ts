import { useEffect, useRef, useState } from "react";
import type { OtpItem } from "@/services/otp.service";

export function calculateClockOffset(
  serverTime: string | undefined,
  receivedAt: number,
): number {
  const server = serverTime ? Date.parse(serverTime) : Number.NaN;
  return Number.isNaN(server) ? 0 : server - receivedAt;
}

export function useOtpRefresh(
  items: OtpItem[],
  serverTime?: string,
  onBoundary?: () => void,
) {
  const [now, setNow] = useState(() => Date.now());
  const [offset, setOffset] = useState(0);
  const receivedAt = useRef(Date.now());

  useEffect(() => {
    receivedAt.current = Date.now();
    setOffset(calculateClockOffset(serverTime, receivedAt.current));
  }, [serverTime]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const adjustedNow = now + offset;
  const boundary = items.reduce<number | undefined>((nearest, item) => {
    const expires = item.expires_at ? Date.parse(item.expires_at) : Number.NaN;
    if (Number.isNaN(expires) || expires <= adjustedNow) return nearest;
    return nearest === undefined ? expires : Math.min(nearest, expires);
  }, undefined);

  useEffect(() => {
    if (!boundary || !onBoundary) return;
    const timeout = window.setTimeout(
      onBoundary,
      Math.max(0, boundary - (Date.now() + offset) + 75),
    );
    return () => window.clearTimeout(timeout);
  }, [boundary, offset, onBoundary]);

  return { now: adjustedNow, clockOffset: offset };
}
