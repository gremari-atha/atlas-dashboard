export type AttentionKind = "otp" | "submit" | "notice" | "live_assist";
export type AttentionStatus =
  | "pending"
  | "processing"
  | "resolved"
  | "expired"
  | "cancelled";

export interface AttentionRequest {
  id: string;
  tenant_id: string;
  bot_name: string;
  module_instance_id: string | null;
  kind: AttentionKind;
  status: AttentionStatus;
  title: string | null;
  prompt: string | null;
  payload: Record<string, unknown>;
  sensitive: boolean;
  attempt: number;
  last_error: string | null;
  expires_at: string | null;
  created_at: string;
  updated_at: string;
  resolved_at: string | null;
  resolved_by: string | null;
  resolved_note: string | null;
}

export interface AttentionEventPayload {
  action?: "create" | "update";
  request?: unknown;
}

export const PENDING_ATTENTION_STATUSES: AttentionStatus[] = [
  "pending",
  "processing",
];
export const FINAL_ATTENTION_STATUSES: AttentionStatus[] = [
  "resolved",
  "expired",
  "cancelled",
];

function stringOrNull(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

export function normalizeAttentionRequest(raw: unknown): AttentionRequest {
  const data = (raw ?? {}) as Record<string, unknown>;
  const rawPayload =
    data.payload &&
    typeof data.payload === "object" &&
    !Array.isArray(data.payload)
      ? (data.payload as Record<string, unknown>)
      : {};
  return {
    id: String(data.id ?? ""),
    tenant_id: String(data.tenant_id ?? data.tenantId ?? ""),
    bot_name: String(data.bot_name ?? data.botName ?? ""),
    module_instance_id: stringOrNull(
      data.module_instance_id ?? data.moduleInstanceId,
    ),
    kind: String(data.kind ?? "notice") as AttentionKind,
    status: String(data.status ?? "pending") as AttentionStatus,
    title: stringOrNull(data.title),
    prompt: stringOrNull(data.prompt),
    payload: rawPayload,
    sensitive: data.sensitive === true,
    attempt: typeof data.attempt === "number" ? data.attempt : 0,
    last_error: stringOrNull(data.last_error ?? data.lastError),
    expires_at: stringOrNull(data.expires_at ?? data.expiresAt),
    created_at: String(data.created_at ?? data.createdAt ?? ""),
    updated_at: String(data.updated_at ?? data.updatedAt ?? ""),
    resolved_at: stringOrNull(data.resolved_at ?? data.resolvedAt),
    resolved_by: stringOrNull(data.resolved_by ?? data.resolvedBy),
    resolved_note: stringOrNull(data.resolved_note ?? data.resolvedNote),
  };
}

export function isPendingAttention(request: AttentionRequest): boolean {
  return request.status === "pending" || request.status === "processing";
}

export interface AttentionBotGroup {
  botName: string;
  count: number;
  latestRequestId: string;
  latestCreatedAt: string;
  requests: AttentionRequest[];
}

export function groupPendingAttentionByBot(
  requests: AttentionRequest[],
): AttentionBotGroup[] {
  const groups = new Map<string, AttentionRequest[]>();
  for (const request of requests) {
    if (!isPendingAttention(request)) continue;
    const list = groups.get(request.bot_name) ?? [];
    list.push(request);
    groups.set(request.bot_name, list);
  }
  return Array.from(groups.entries())
    .map(([botName, list]) => {
      const sorted = [...list].sort((a, b) =>
        b.created_at.localeCompare(a.created_at),
      );
      return {
        botName,
        count: sorted.length,
        latestRequestId: sorted[0].id,
        latestCreatedAt: sorted[0].created_at,
        requests: sorted,
      };
    })
    .sort((a, b) => b.latestCreatedAt.localeCompare(a.latestCreatedAt));
}

const DISMISSED_KEY = "attention.dismissed.v1";

export function isAttentionDismissed(
  botName: string,
  requestId: string,
  storage: Pick<Storage, "getItem" | "setItem"> | null = typeof window !==
  "undefined"
    ? window.sessionStorage
    : null,
): boolean {
  if (!storage) return false;
  try {
    const raw = storage.getItem(DISMISSED_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const ids = parsed[botName];
    return Array.isArray(ids) && ids.includes(requestId);
  } catch {
    return false;
  }
}

export function dismissAttention(
  botName: string,
  requestId: string,
  storage: Pick<Storage, "getItem" | "setItem"> | null = typeof window !==
  "undefined"
    ? window.sessionStorage
    : null,
): void {
  if (!storage) return;
  try {
    const all = readDismissedFrom(storage);
    // Keep only the latest dismissed request per bot to bound session storage.
    all[botName] = [requestId];
    storage.setItem(DISMISSED_KEY, JSON.stringify(all));
  } catch {
    // Storage can be unavailable in private mode; dismissal is best-effort.
  }
}

function readDismissedFrom(
  storage: Pick<Storage, "getItem" | "setItem">,
): Record<string, string[]> {
  try {
    const raw = storage.getItem(DISMISSED_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const result: Record<string, string[]> = {};
    for (const [bot, ids] of Object.entries(parsed)) {
      if (Array.isArray(ids)) {
        result[bot] = ids.filter((id): id is string => typeof id === "string");
      }
    }
    return result;
  } catch {
    return {};
  }
}

export function formatCountdown(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

export function secondsUntil(iso: string | null | undefined, now = Date.now()) {
  if (!iso) return null;
  const target = Date.parse(iso);
  if (!Number.isFinite(target)) return null;
  return Math.max(0, Math.ceil((target - now) / 1000));
}

export function resendCooldownSeconds(
  payload: Record<string, unknown>,
  now = Date.now(),
): number {
  const raw = payload.resendAvailableAt;
  if (typeof raw !== "string" && typeof raw !== "number") return 0;
  const target = typeof raw === "number" ? raw : Date.parse(raw);
  if (!Number.isFinite(target)) return 0;
  return Math.max(0, Math.ceil((target - now) / 1000));
}

export function attentionPayloadString(
  payload: Record<string, unknown>,
  keys: string[],
): string | null {
  for (const key of keys) {
    const value = payload[key];
    if (typeof value === "string" && value.trim()) return value;
    if (typeof value === "number") return String(value);
  }
  return null;
}

export function attentionResolvedByLabel(value: string | null): string {
  switch (value) {
    case "manual":
      return "Diselesaikan manual";
    case "dashboard":
      return "Diselesaikan dari dashboard";
    case "bot":
      return "Diselesaikan otomatis oleh bot";
    case "system":
      return "Diselesaikan sistem";
    default:
      return "";
  }
}
