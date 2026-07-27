import { describe, expect, it } from "vitest";
import {
  EMAIL_CONNECTION_CONTEXT,
  getEmailConnectionEventName,
  getEmailConnectionEventStatus,
  sanitizeEmailForEvent,
} from "./email-connection";

describe("email connection events", () => {
  it("builds a tenant-scoped event name", () => {
    expect(
      getEmailConnectionEventName(
        "tenant-123",
        "User.Name@Example.COM",
        EMAIL_CONNECTION_CONTEXT.healthCheckCompleted,
      ),
    ).toBe(
      "tenant-123:user_name_example_com:connection-health-check-completed",
    );
  });

  it("sanitizes every dot and at sign", () => {
    expect(sanitizeEmailForEvent("A.B@Sub.Example.com")).toBe(
      "a_b_sub_example_com",
    );
  });

  it("reads status from supported event payloads", () => {
    expect(getEmailConnectionEventStatus("HEALTHY")).toBe("HEALTHY");
    expect(getEmailConnectionEventStatus({ data: "REPAIRED" })).toBe(
      "REPAIRED",
    );
    expect(getEmailConnectionEventStatus({ status: "DEGRADED" })).toBe(
      "DEGRADED",
    );
  });
});
