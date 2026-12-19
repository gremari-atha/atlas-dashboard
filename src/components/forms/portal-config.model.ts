import { z } from "zod";
import {
  type PortalConfig,
  type PortalConfigInput,
  PortalColorThemeSchema,
} from "@/services/portal.service";

export const PortalFormSchema = z.object({
  slug: z
    .string()
    .regex(
      /^[a-z0-9][a-z0-9-]{1,48}[a-z0-9]$/,
      "Slug harus 3–50 karakter huruf kecil, angka atau tanda hubung",
    ),
  brand_name: z.string().max(100),
  whatsapp: z
    .string()
    .refine(
      (v) => !v || /^\+[1-9][0-9]{6,14}$/.test(v),
      "Gunakan nomor WhatsApp internasional, misalnya +628123456789",
    ),
  theme: z.enum(["light", "dark"]),
  color_theme: PortalColorThemeSchema,
  sales_enabled: z.boolean(),
  api_key: z.string().max(4096),
  webhook_secret: z.string().max(4096),
  merchant_code: z
    .string()
    .regex(/^[A-Za-z0-9_-]{0,64}$/, "Kode merchant tidak valid"),
  logo_media_id: z.string().nullable(),
  revision: z.number(),
  new_integration: z.boolean(),
});
export type PortalFormValues = z.infer<typeof PortalFormSchema>;
export function portalFormValues(saved: PortalConfig): PortalFormValues {
  return {
    slug: saved.slug,
    brand_name: saved.brand_name,
    whatsapp: saved.whatsapp,
    theme: saved.theme,
    color_theme: saved.color_theme,
    sales_enabled: saved.sales_enabled,
    api_key: "",
    webhook_secret: "",
    merchant_code: saved.merchant_code,
    logo_media_id: saved.logo_media_id,
    revision: saved.revision,
    new_integration: false,
  };
}
export function portalPayload(
  value: PortalFormValues,
  saved: PortalConfig,
): PortalConfigInput {
  return {
    ...value,
    slug: saved.configured ? saved.slug : value.slug,
    revision: saved.revision,
  };
}
