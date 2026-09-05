import { afterEach, describe, expect, it, vi } from "vitest";
import { getApiErrorMessage } from "@/lib/api-client";
import { exportOtps, getOtps, updateOtp } from "./otp.service";

afterEach(() => vi.unstubAllGlobals());

describe("OTP service", () => {
  it("prioritizes the Atlas error field", () => {
    expect(
      getApiErrorMessage({ error: "otp not found", message: "other" }),
    ).toBe("otp not found");
  });

  it("does not send a dynamic list limit", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          data: [],
          meta: { total: 0, page: 2, limit: 10, totalPages: 1 },
          server_time: "2026-09-05T00:00:00Z",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);
    await getOtps({ page: 2 });
    const url = String(fetchMock.mock.calls[0]?.[0]);
    expect(url).toContain("page=2");
    expect(url).not.toContain("limit=");
  });

  it("serializes batch IDs as JSON numbers", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ uris: [] }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);
    await exportOtps([91, 92], "otpauth_text");
    const init = fetchMock.mock.calls[0]?.[1] as RequestInit;
    expect(JSON.parse(String(init.body))).toEqual({
      otp_ids: [91, 92],
      format: "otpauth_text",
    });
  });

  it("sends account IDs as strings and null", async () => {
    const fetchMock = vi.fn().mockImplementation(() =>
      Promise.resolve(
        new Response(JSON.stringify({}), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      ),
    );
    vi.stubGlobal("fetch", fetchMock);
    await updateOtp("91", { account_id: "9007199254740993" });
    await updateOtp("91", { account_id: null });
    expect(JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body))).toEqual({
      account_id: "9007199254740993",
    });
    expect(JSON.parse(String(fetchMock.mock.calls[1]?.[1]?.body))).toEqual({
      account_id: null,
    });
  });
});
