import type { AccountSelection } from "@/components/custom/select/account.select";
import type { OtpItem, OtpUpdatePayload } from "@/services/otp.service";

export function serializeOtpIds(ids: Iterable<string>): number[] {
  return [...ids].map((id) => {
    const value = Number(id);
    if (!Number.isSafeInteger(value) || value <= 0) {
      throw new Error("ID OTP tidak valid.");
    }
    return value;
  });
}

export function buildOtpUpdatePayload(
  initial: OtpItem,
  value: {
    issuer?: string | null;
    label: string;
    algorithm: OtpItem["algorithm"];
    digits: number;
    period?: number | null;
    counter?: number | null;
    secret: string;
    account: AccountSelection | null;
  },
): OtpUpdatePayload {
  const payload: OtpUpdatePayload = {
    issuer: value.issuer || null,
    label: value.label,
    algorithm: value.algorithm,
    digits: value.digits,
    ...(initial.otp_type === "hotp"
      ? { counter: value.counter ?? 0 }
      : { period: value.period ?? 30 }),
  };
  if (value.secret.trim()) payload.secret = value.secret.trim();
  const initialAccountId = initial.account?.id ?? null;
  const nextAccountId = value.account?.id ?? null;
  if (initialAccountId !== nextAccountId) payload.account_id = nextAccountId;
  return payload;
}

export async function copyTextWithFallback(value: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(value);
    return;
  } catch {
    const textarea = document.createElement("textarea");
    textarea.value = value;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.append(textarea);
    textarea.select();
    const copied = document.execCommand("copy");
    textarea.remove();
    if (!copied) throw new Error("Clipboard tidak tersedia.");
  }
}

export function downloadTextFile(value: string, filename: string): void {
  const url = URL.createObjectURL(
    new Blob([value], { type: "text/plain;charset=utf-8" }),
  );
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}
