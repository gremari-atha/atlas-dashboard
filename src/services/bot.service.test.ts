import { describe, expect, it } from "vitest";
import { normalizeBotLog } from "./bot.service";

describe("normalizeBotLog", () => {
  it("normalizes the historical API camelCase contract", () => {
    expect(
      normalizeBotLog({
        id: 12,
        botName: "atlas-1",
        level: "info",
        message: "ready",
        createdAt: "2026-07-28T12:34:00Z",
      }),
    ).toEqual({
      id: "12",
      bot_name: "atlas-1",
      level: "info",
      message: "ready",
      created_at: "2026-07-28T12:34:00Z",
    });
  });

  it("keeps the canonical snake_case contract", () => {
    expect(
      normalizeBotLog({
        id: "13",
        bot_name: "atlas-2",
        level: "warn",
        message: "waiting",
        created_at: "2026-07-28T12:35:00Z",
      }),
    ).toMatchObject({
      id: "13",
      bot_name: "atlas-2",
      created_at: "2026-07-28T12:35:00Z",
    });
  });
});
