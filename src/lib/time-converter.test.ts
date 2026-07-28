import { describe, expect, it } from "vitest";
import { formatDateIdStandard, formatTimeIdStandard } from "./time-converter";

describe("time converter", () => {
  it("formats a complete Jakarta date and time", () => {
    expect(formatDateIdStandard("2026-07-28T12:34:00.000Z")).toBe(
      "28 Juli 2026 19:34 WIB",
    );
    expect(formatTimeIdStandard("2026-07-28T12:34:00.000Z")).toBe("19:34");
  });

  it("returns an empty string for invalid input", () => {
    expect(formatDateIdStandard("invalid")).toBe("");
    expect(formatTimeIdStandard(null)).toBe("");
  });
});
