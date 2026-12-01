import { beforeEach, describe, expect, it, vi } from "vitest";
import { apiFetch } from "@/lib/api-client";
import {
  createNewProduct,
  createNewProductVariant,
  updateProductVariant,
} from "./product.service";

vi.mock("@/lib/api-client", () => ({
  apiFetch: vi.fn(),
  mapPaginatedResponse: vi.fn(),
  parseApiResponse: vi.fn(),
}));

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(apiFetch).mockResolvedValue({
    ok: true,
    json: async () => ({}),
  } as Response);
});

describe("product fill method payload", () => {
  const variant = {
    name: "Premium",
    duration: 1000,
    interval: 1000,
    cooldown: 1000,
    base_price: "10000",
    account_fill_method: "round-robin" as const,
  };

  it("sends the method when creating a variant", async () => {
    await createNewProductVariant({ ...variant, product_id: "1" });
    const options = vi.mocked(apiFetch).mock.calls[0][2];
    expect(JSON.parse(options?.body as string)).toMatchObject({
      account_fill_method: "round-robin",
    });
  });

  it("sends the method when creating a product with nested variants", async () => {
    await createNewProduct({ name: "Product", variants: [variant] });
    const options = vi.mocked(apiFetch).mock.calls[0][2];
    expect(JSON.parse(options?.body as string).variants[0]).toMatchObject({
      account_fill_method: "round-robin",
    });
  });

  it("sends changes and leaves omitted methods out of patch payloads", async () => {
    await updateProductVariant("1", { account_fill_method: "fill-first" });
    await updateProductVariant("1", { name: "Renamed" });
    const calls = vi.mocked(apiFetch).mock.calls;
    expect(JSON.parse(calls[0][2]?.body as string)).toEqual({
      account_fill_method: "fill-first",
    });
    expect(JSON.parse(calls[1][2]?.body as string)).not.toHaveProperty(
      "account_fill_method",
    );
  });
});
