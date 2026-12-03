import { z } from "zod";
import { apiFetch, parseApiResponse } from "@/lib/api-client";

export const PortalConfigSchema = z.object({
  configured: z.boolean(),
  portal_id: z.string().optional(),
  slug: z.string(),
  brand_name: z.string(),
  whatsapp: z.string(),
  theme: z.enum(["light", "dark"]),
  sales_enabled: z.boolean(),
  api_key_configured: z.boolean(),
  webhook_secret_configured: z.boolean(),
  merchant_code: z.string(),
  logo_media_id: z.string().nullable(),
  revision: z.number().int(),
  url: z.string().optional(),
  webhook_url: z.string().optional(),
});
export type PortalConfig = z.infer<typeof PortalConfigSchema>;
export interface PortalConfigInput {
  slug: string;
  brand_name: string;
  whatsapp: string;
  theme: "light" | "dark";
  sales_enabled: boolean;
  api_key: string;
  webhook_secret: string;
  merchant_code: string;
  logo_media_id: string | null;
  revision: number;
  new_integration: boolean;
}

const messages: Record<string, string> = {
  promo_in_use:
    "Promo sudah digunakan. Nonaktifkan promo alih-alih menghapusnya.",
  promo_exists: "Kode promo sudah digunakan dalam tenant ini.",
  listing_exists: "Varian produk ini sudah memiliki listing portal.",
  inbox_subject_required:
    "Pilih minimal satu subject untuk mengaktifkan inbox.",
  revision_conflict:
    "Konfigurasi telah berubah. Muat ulang sebelum menyimpan kembali.",
  immutable_slug: "Slug portal yang sudah disimpan tidak dapat diubah.",
  slug_immutable: "Slug portal yang sudah disimpan tidak dapat diubah.",
  slug_taken: "Slug sudah digunakan. Pilih slug lain.",
  activation_incomplete:
    "Lengkapi nama, WhatsApp, merchant dan kedua secret sebelum mengaktifkan penjualan.",
  invalid_slug:
    "Slug harus 3–50 karakter huruf kecil, angka atau tanda hubung.",
  invalid_configuration: "Periksa kembali konfigurasi portal.",
  media_in_use: "Gambar masih digunakan dan tidak dapat dihapus.",
  media_quota_exceeded: "Kuota 100 gambar telah penuh.",
};
export class PortalServiceError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
  ) {
    super(
      messages[code] ??
        "Permintaan belum berhasil. Coba lagi atau muat ulang data.",
    );
  }
}
export async function portalResponse<T>(response: Response): Promise<T> {
  const body = await parseApiResponse(response);
  if (!response.ok)
    throw new PortalServiceError(
      response.status,
      typeof body?.error?.code === "string"
        ? body.error.code
        : "request_failed",
    );
  return body as T;
}
export async function getPortal(signal?: AbortSignal): Promise<PortalConfig> {
  const body = await portalResponse<{ data: unknown }>(
    await apiFetch("/portal", { signal }),
  );
  return PortalConfigSchema.parse(body.data);
}
export async function savePortal(
  input: PortalConfigInput,
): Promise<PortalConfig> {
  const body = await portalResponse<{ data: unknown }>(
    await apiFetch("/portal", undefined, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    }),
  );
  return PortalConfigSchema.parse(body.data);
}
