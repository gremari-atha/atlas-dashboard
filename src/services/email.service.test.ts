import { beforeEach, describe, expect, it, vi } from "vitest";
import { apiFetch, parseApiResponse } from "@/lib/api-client";
import { disconnectEmail, healthCheckEmail } from "./email.service";

vi.mock("@/lib/api-client", () => ({
  apiFetch: vi.fn(),
  mapPaginatedResponse: vi.fn(),
  parseApiResponse: vi.fn(),
}));

const mockedApiFetch = vi.mocked(apiFetch);
const mockedParseApiResponse = vi.mocked(parseApiResponse);

describe("email connection service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("starts a health check for the requested email account", async () => {
    mockedApiFetch.mockResolvedValue({ ok: true, status: 202 } as Response);

    await expect(healthCheckEmail("account-1")).resolves.toEqual({
      pending: true,
    });
    expect(mockedApiFetch).toHaveBeenCalledWith(
      "/email-connections/account-1/health-check",
      undefined,
      { method: "POST" },
    );
  });

  it("parses health-check errors from the API error field", async () => {
    const response = { ok: false, status: 400 } as Response;
    mockedApiFetch.mockResolvedValue(response);
    mockedParseApiResponse.mockResolvedValue({ error: "Koneksi tidak valid" });

    await expect(healthCheckEmail("account-1")).rejects.toThrow(
      "Koneksi tidak valid",
    );
    expect(mockedParseApiResponse).toHaveBeenCalledWith(response);
  });

  it("accepts an asynchronous disconnect and parses disconnect errors", async () => {
    mockedApiFetch.mockResolvedValueOnce({
      ok: true,
      status: 202,
    } as Response);
    await expect(disconnectEmail("account-1")).resolves.toEqual({
      pending: true,
    });

    const response = { ok: false, status: 409 } as Response;
    mockedApiFetch.mockResolvedValueOnce(response);
    mockedParseApiResponse.mockResolvedValueOnce({
      error: "Pemutusan sedang diproses",
    });
    await expect(disconnectEmail("account-1")).rejects.toThrow(
      "Pemutusan sedang diproses",
    );
  });
});
