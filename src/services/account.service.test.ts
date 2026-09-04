import { beforeEach, describe, expect, it, vi } from "vitest";
import { apiFetch } from "@/lib/api-client";
import { countStatusAccount } from "./account.service";

vi.mock("@/lib/api-client", () => ({
  apiFetch: vi.fn(),
  mapPaginatedResponse: vi.fn(),
  parseApiResponse: vi.fn(),
}));

const mockedApiFetch = vi.mocked(apiFetch);

describe("account count service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("sends product and variant filters together", async () => {
    const response = {
      ok: true,
      json: vi.fn().mockResolvedValue({ accounts_with_slots: 1 }),
    } as unknown as Response;
    mockedApiFetch.mockResolvedValue(response);

    const signal = new AbortController().signal;
    await countStatusAccount({
      product_id: "product-1",
      product_variant_id: "variant-1",
      signal,
    });

    expect(mockedApiFetch).toHaveBeenCalledWith("/account/count", {
      product_id: "product-1",
      product_variant_id: "variant-1",
      signal,
    });
  });
});
