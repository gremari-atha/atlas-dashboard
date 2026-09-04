import { describe, expect, it } from "vitest";
import { classifyOtpInput } from "./otp-input-classifier";

describe("classifyOtpInput", () => {
  it.each(["totp", "hotp", "steam"])("classifies otpauth %s", (type) => {
    expect(classifyOtpInput(`otpauth://${type}/Atlas?secret=ABC`)).toBe(
      "otpauth",
    );
  });

  it("classifies Google migration payloads", () => {
    expect(classifyOtpInput("otpauth-migration://offline?data=abc")).toBe(
      "google_migration",
    );
  });
});
