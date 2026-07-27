export const EMAIL_CONNECTION_CONTEXT = {
  connectionSuccess: "connection-success",
  statusChanged: "connection-status-changed",
  disconnected: "connection-disconnected",
  healthCheckCompleted: "connection-health-check-completed",
} as const;

export type EmailConnectionContext =
  (typeof EMAIL_CONNECTION_CONTEXT)[keyof typeof EMAIL_CONNECTION_CONTEXT];

export type HealthCheckResult =
  | "HEALTHY"
  | "REPAIRED"
  | "DEGRADED"
  | "REAUTH_REQUIRED";

export function sanitizeEmailForEvent(email: string) {
  return email.toLowerCase().replace(/[.@]/g, "_");
}

export function getEmailConnectionEventName(
  tenantId: string,
  email: string,
  context: EmailConnectionContext,
) {
  return `${tenantId}:${sanitizeEmailForEvent(email)}:${context}`;
}

export function getEmailConnectionEventStatus(payload: unknown) {
  if (typeof payload === "string") return payload;
  if (!payload || typeof payload !== "object") return undefined;

  const event = payload as Record<string, unknown>;
  for (const key of ["status", "result", "data"] as const) {
    if (typeof event[key] === "string") return event[key];
  }

  return undefined;
}
