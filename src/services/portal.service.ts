import { z } from "zod";
import { apiFetch, parseApiResponse } from "@/lib/api-client";

export const PortalColorThemeSchema = z.enum([
  "ocean",
  "indigo",
  "emerald",
  "amber",
  "rose",
  "graphite",
]);
export type PortalColorTheme = z.infer<typeof PortalColorThemeSchema>;
export const PORTAL_COLOR_THEMES: readonly {
  id: PortalColorTheme;
  label: string;
  description: string;
  swatch: readonly [string, string];
}[] = [
  {
    id: "ocean",
    label: "Samudra",
    description: "Biru tenang dan profesional",
    swatch: ["#0f6fae", "#43b6d8"],
  },
  {
    id: "indigo",
    label: "Nila",
    description: "Ungu modern berkarakter",
    swatch: ["#5b45cf", "#9b7cf2"],
  },
  {
    id: "emerald",
    label: "Zamrud",
    description: "Hijau segar dan tumbuh",
    swatch: ["#10805f", "#3ec59c"],
  },
  {
    id: "amber",
    label: "Jingga",
    description: "Hangat dan bersemangat",
    swatch: ["#a96212", "#e6a23c"],
  },
  {
    id: "rose",
    label: "Mawar",
    description: "Merah muda yang menonjol",
    swatch: ["#c5305a", "#f07a9c"],
  },
  {
    id: "graphite",
    label: "Grafit",
    description: "Netral minimalis",
    swatch: ["#2b2f3a", "#8f96a6"],
  },
];

export const PortalConfigSchema = z.object({
  configured: z.boolean(),
  portal_id: z.string().optional(),
  slug: z.string(),
  brand_name: z.string(),
  whatsapp: z.string(),
  theme: z.enum(["light", "dark"]),
  color_theme: PortalColorThemeSchema.default("ocean"),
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
  color_theme: PortalColorTheme;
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
  invalid_product_metadata: "Metadata profil akun tidak valid.",
  invalid_tag: "Tag produk tidak valid.",
  invalid_access_window: "Durasi lihat akun tidak valid.",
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
