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
