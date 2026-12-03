import { apiFetch, type GoPaginatedResponse } from "@/lib/api-client";
import { portalResponse } from "./portal.service";
export interface Promo {
  id: string;
  code: string;
  active: boolean;
  platform_product_id: string | null;
  discount_type: "percent" | "nominal" | "price";
  discount_value: number;
  revision: number;
}
export type PromoInput = Omit<Promo, "id">;
export async function getPromo(id: string): Promise<Promo> {
  return (await portalResponse<{ data: Promo }>(await apiFetch(`/promo/${id}`)))
    .data;
}
export async function getPromos(
  page = 1,
  signal?: AbortSignal,
): Promise<GoPaginatedResponse<Promo>> {
  return portalResponse(await apiFetch("/promo", { page, limit: 20, signal }));
}
export async function savePromo(
  input: PromoInput,
  id?: string,
): Promise<Promo> {
  const result = await portalResponse<{ data: Promo }>(
    await apiFetch(id ? `/promo/${id}` : "/promo", undefined, {
      method: id ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    }),
  );
  return result.data;
}
export async function deletePromo(id: string): Promise<void> {
  await portalResponse(
    await apiFetch(`/promo/${id}`, undefined, { method: "DELETE" }),
  );
}
