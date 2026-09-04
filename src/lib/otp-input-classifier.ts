export type OtpInputKind =
  | "otpauth"
  | "google_migration"
  | "import"
  | "unsupported";

export function classifyOtpInput(value: string): OtpInputKind {
  const input = value.trim();
  if (/^otpauth:\/\/(totp|hotp|steam)\//i.test(input)) return "otpauth";
  if (/^otpauth-migration:\/\/offline\?/i.test(input))
    return "google_migration";
  if (
    input.startsWith("{") ||
    input.startsWith("[") ||
    input.split(/\r?\n/).some((line) => /^otpauth:\/\//i.test(line.trim()))
  )
    return "import";
  return "unsupported";
}
