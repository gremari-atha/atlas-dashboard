// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { PromoForm, PromoSchema, promoExamples } from "./promo.form";
const { getAllPlatformProduct } = vi.hoisted(() => ({
  getAllPlatformProduct: vi.fn(),
}));
vi.mock("@/services/platform-product.service", () => ({
  getAllPlatformProduct,
  getPlatformProductById: vi.fn(),
}));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});
it("paginates and searches portal-only targets beyond the first page", async () => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  getAllPlatformProduct.mockResolvedValue({
    items: [],
    paginationData: { totalPage: 3 },
  });
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <PromoForm onSubmit={vi.fn()} isPending={false} />
    </QueryClientProvider>,
  );
  await waitFor(() =>
    expect(
      (
        screen.getByRole("button", {
          name: "Listing berikutnya",
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(false),
  );
  fireEvent.click(screen.getByRole("button", { name: "Listing berikutnya" }));
  await waitFor(() =>
    expect(getAllPlatformProduct).toHaveBeenCalledWith(
      expect.objectContaining({ platform: "portal", page: 2, limit: 50 }),
    ),
  );
  fireEvent.change(screen.getByLabelText("Cari listing portal"), {
    target: { value: "Other listing" },
  });
  await waitFor(() =>
    expect(getAllPlatformProduct).toHaveBeenCalledWith(
      expect.objectContaining({
        platform: "portal",
        page: 1,
        name: "Other listing",
      }),
    ),
  );
  client.clear();
});
it("validates exact promo examples and rejects zero/100-percent values", () => {
  const base = {
    code: "SAVE15",
    active: true,
    platform_product_id: null,
    discount_type: "percent",
    discount_value: 15,
    revision: 0,
  };
  expect(PromoSchema.safeParse(base).success).toBe(true);
  expect(PromoSchema.safeParse({ ...base, discount_value: 100 }).success).toBe(
    false,
  );
  expect(
    PromoSchema.safeParse({
      ...base,
      discount_type: "price",
      discount_value: 0,
    }).success,
  ).toBe(false);
  expect(promoExamples.percent).toContain("Rp5.900");
  expect(promoExamples.nominal).toContain("Rp5.000");
  expect(promoExamples.price).toContain("bukan diskon");
});
