import { expect, it } from "vitest";
import {
  emptyPortalListing,
  platformProductPayload,
  PortalListingSchema,
} from "./platform-product.model";
it("preserves Shopee legacy fields without portal settings", () => {
  const value = {
    name: "Shopee item",
    platform: "Shopee",
    variant: "Legacy variant",
    platform_product_id: "legacy-external",
    product_variant_id: "1",
    portal: emptyPortalListing(),
  };
  expect(platformProductPayload(value)).toEqual({
    name: "Shopee item",
    platform: "Shopee",
    variant: "Legacy variant",
    platform_product_id: "legacy-external",
    product_variant_id: "1",
  });
});
it("keeps ordered steps/IDs and requires selected inbox subjects", () => {
  const portal = { ...emptyPortalListing(), enable_inbox: true };
  expect(PortalListingSchema.safeParse(portal).success).toBe(false);
  const steps = [
    { id: "second", image_media_id: null, title: "Second", description: "B" },
    { id: "first", image_media_id: null, title: "First", description: "A" },
  ];
  const payload = platformProductPayload({
    name: "Portal",
    platform: "portal",
    variant: "hidden",
    platform_product_id: "hidden",
    product_variant_id: "1",
    portal: {
      ...portal,
      subject_ids: ["9007199254740993"],
      login_steps: steps,
    },
  });
  expect(payload).not.toHaveProperty("variant");
  expect(payload.portal?.login_steps.map((s) => s.id)).toEqual([
    "second",
    "first",
  ]);
});

it("defaults and validates metadata, tags and access window minutes", () => {
  const base = emptyPortalListing();
  expect(base.product_metadata).toEqual([]);
  expect(base.tags).toEqual([]);
  expect(base.access_window_minutes).toBe(10);
  expect(PortalListingSchema.safeParse(base).success).toBe(true);

  const metadata = Array.from({ length: 15 }, (_, i) => ({
    title: `Judul ${i}`,
    metadata: `key${i}`,
  }));
  expect(
    PortalListingSchema.safeParse({
      ...base,
      product_metadata: metadata,
      tags: ["Paket 1 bulan", "Lisensi tahunan", "Berbagi 6 pengguna"],
      access_window_minutes: 1440,
    }).success,
  ).toBe(true);
  expect(
    PortalListingSchema.safeParse({
      ...base,
      product_metadata: [...metadata, { title: "X", metadata: "y" }],
    }).success,
  ).toBe(false);
  expect(
    PortalListingSchema.safeParse({
      ...base,
      product_metadata: [{ title: "Judul", metadata: "" }],
    }).success,
  ).toBe(false);
  expect(
    PortalListingSchema.safeParse({
      ...base,
      product_metadata: [{ title: "x".repeat(501), metadata: "pin" }],
    }).success,
  ).toBe(false);
  expect(
    PortalListingSchema.safeParse({ ...base, tags: ["a", "b", "c", "d"] })
      .success,
  ).toBe(false);
  expect(
    PortalListingSchema.safeParse({ ...base, tags: ["x".repeat(25)] }).success,
  ).toBe(false);
  expect(
    PortalListingSchema.safeParse({ ...base, tags: ["x".repeat(24)] }).success,
  ).toBe(true);
  for (const invalid of [0, -1, 1441, 30.5, Number.NaN]) {
    expect(
      PortalListingSchema.safeParse({
        ...base,
        access_window_minutes: invalid,
      }).success,
    ).toBe(false);
  }
  expect(
    PortalListingSchema.safeParse({ ...base, access_window_minutes: 1 })
      .success,
  ).toBe(true);
});
