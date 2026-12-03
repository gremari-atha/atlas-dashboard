import { afterEach, expect, it, vi } from "vitest";
import { savePromo } from "./promo.service";
import { PromoSchema, promoExamples } from "@/components/forms/promo.form";
afterEach(() => vi.unstubAllGlobals());
it("preserves scope and revision and rejects invalid percent values", async () => {
  const request = vi.fn().mockResolvedValue(Response.json({ data: {} }));
  vi.stubGlobal("fetch", request);
  const payload = {
    code: "SAVE15",
    active: false,
    platform_product_id: "9007199254740993",
    discount_type: "percent" as const,
    discount_value: 15,
    revision: 7,
  };
  await savePromo(payload, "synthetic");
  expect(JSON.parse(request.mock.calls[0][1].body)).toEqual(payload);
  expect(
    PromoSchema.safeParse({ ...payload, discount_value: 100 }).success,
  ).toBe(false);
  expect(promoExamples.percent).toContain("Rp5.900");
  expect(promoExamples.price).toContain("bukan diskon");
});
