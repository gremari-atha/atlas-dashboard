import { describe, expect, it } from "vitest";
import {
  dismissAttention,
  formatCountdown,
  groupPendingAttentionByBot,
  isAttentionDismissed,
  normalizeAttentionRequest,
  resendCooldownSeconds,
  secondsUntil,
} from "./attention";

function memoryStorage() {
  const data = new Map<string, string>();
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => {
      data.set(key, value);
    },
  };
}

function request(overrides: Record<string, unknown> = {}) {
  return normalizeAttentionRequest({
    id: "req-1",
    tenant_id: "tenant",
    bot_name: "bot-a",
    kind: "otp",
    status: "pending",
    payload: {},
    created_at: "2026-12-23T10:00:00.000Z",
    updated_at: "2026-12-23T10:00:00.000Z",
    ...overrides,
  });
}

describe("attention helpers", () => {
  it("normalizes snake_case and camelCase server contracts", () => {
    const normalized = normalizeAttentionRequest({
      id: "req-1",
      botName: "bot-a",
      moduleInstanceId: "module-1",
      kind: "otp",
      status: "pending",
      lastError: "wrong otp",
      expiresAt: "2026-12-23T10:05:00.000Z",
      createdAt: "2026-12-23T10:00:00.000Z",
      payload: { resendAvailableAt: "2026-12-23T10:01:00.000Z" },
    });
    expect(normalized.bot_name).toBe("bot-a");
    expect(normalized.module_instance_id).toBe("module-1");
    expect(normalized.last_error).toBe("wrong otp");
    expect(normalized.expires_at).toBe("2026-12-23T10:05:00.000Z");
  });

  it("groups pending requests per bot, newest first, excluding final statuses", () => {
    const groups = groupPendingAttentionByBot([
      request({
        id: "a-old",
        created_at: "2026-12-23T09:00:00.000Z",
      }),
      request({
        id: "a-new",
        created_at: "2026-12-23T10:00:00.000Z",
        status: "processing",
      }),
      request({ id: "a-final", status: "resolved" }),
      request({
        id: "b-1",
        bot_name: "bot-b",
        created_at: "2026-12-23T11:00:00.000Z",
      }),
    ]);
    expect(groups.map((group) => group.botName)).toEqual(["bot-b", "bot-a"]);
    expect(groups[1]).toMatchObject({
      botName: "bot-a",
      count: 2,
      latestRequestId: "a-new",
    });
  });

  it("remembers dismissed request per bot in session storage only for that request", () => {
    const storage = memoryStorage();
    expect(isAttentionDismissed("bot-a", "req-1", storage)).toBe(false);
    dismissAttention("bot-a", "req-1", storage);
    expect(isAttentionDismissed("bot-a", "req-1", storage)).toBe(true);
    expect(isAttentionDismissed("bot-a", "req-2", storage)).toBe(false);
    expect(isAttentionDismissed("bot-b", "req-1", storage)).toBe(false);
  });

  it("formats countdowns and resend cooldowns", () => {
    expect(formatCountdown(0)).toBe("00:00");
    expect(formatCountdown(65)).toBe("01:05");
    expect(
      secondsUntil(
        "2026-12-23T10:01:05.000Z",
        Date.parse("2026-12-23T10:01:00.000Z"),
      ),
    ).toBe(5);
    expect(
      resendCooldownSeconds(
        { resendAvailableAt: "2026-12-23T10:01:00.000Z" },
        Date.parse("2026-12-23T10:00:30.000Z"),
      ),
    ).toBe(30);
    expect(resendCooldownSeconds({}, 0)).toBe(0);
  });
});
