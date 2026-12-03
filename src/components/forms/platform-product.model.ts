import { z } from "zod";
import type {
  CreatePlatformProductPayload,
  PlatformProduct,
  PortalListing,
} from "@/services/platform-product.service";
export const emptyPortalListing = (): PortalListing => ({
  active: false,
  image_media_id: null,
  enable_otp: false,
  enable_inbox: false,
  subject_ids: [],
  rules: [],
  login_steps: [],
  revision: 0,
});
export const PortalListingSchema = z
  .object({
    active: z.boolean(),
    image_media_id: z.string().nullable(),
    enable_otp: z.boolean(),
    enable_inbox: z.boolean(),
    subject_ids: z.array(z.string()).max(100),
    rules: z.array(z.string().trim().min(1).max(2000)).max(100),
    login_steps: z
      .array(
        z.object({
          id: z.string().optional(),
          image_media_id: z.string().nullable(),
          title: z.string().trim().min(1).max(200),
          description: z.string().trim().min(1).max(10000),
        }),
      )
      .max(100),
    revision: z.number(),
  })
  .refine((v) => !v.enable_inbox || v.subject_ids.length > 0, {
    path: ["subject_ids"],
    message: "Pilih minimal satu subject untuk inbox",
  });
export const PlatformProductFormSchema = z
  .object({
    name: z.string().min(1, "Nama produk wajib diisi"),
    platform: z.string().min(1, "Platform wajib diisi"),
    variant: z.string(),
    platform_product_id: z.string(),
    product_variant_id: z.string().min(1, "Varian produk wajib diisi"),
    portal: z.custom<PortalListing>(),
  })
  .superRefine((v, ctx) => {
    if (v.platform !== "portal") return;
    const parsed = PortalListingSchema.safeParse(v.portal);
    if (!parsed.success)
      for (const issue of parsed.error.issues)
        ctx.addIssue({ ...issue, path: ["portal", ...issue.path] });
  });
export type PlatformProductFormSubmitData = z.infer<
  typeof PlatformProductFormSchema
>;
export function platformProductPayload(
  value: PlatformProductFormSubmitData,
  saved?: PlatformProduct,
): CreatePlatformProductPayload {
  const platform = saved?.platform ?? value.platform;
  return platform === "portal"
    ? {
        name: value.name,
        platform,
        product_variant_id: value.product_variant_id,
        portal: { ...value.portal, revision: saved?.portal?.revision ?? 0 },
      }
    : {
        name: value.name,
        platform,
        product_variant_id: value.product_variant_id,
        variant: value.variant.trim() || null,
        platform_product_id: value.platform_product_id || undefined,
      };
}
