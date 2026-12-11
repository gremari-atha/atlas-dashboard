import { apiFetch } from "@/lib/api-client";
import { API_URL } from "@/constants/api-url.cont";
import { portalResponse } from "./portal.service";

export interface MediaAsset {
  id: string;
  state: string;
  original_name: string;
  mime_type: string;
  bytes: number;
  width: number;
  height: number;
  url: string;
}
export interface MediaCollection {
  data: MediaAsset[];
  meta: { total: number; page: number; limit: number; totalPages: number };
  quota: { used: number; limit: number };
}
export const mediaURL = (asset: MediaAsset) =>
  new URL(asset.url, API_URL).toString();
export async function getMedia(
  page = 1,
  signal?: AbortSignal,
): Promise<MediaCollection> {
  return portalResponse(await apiFetch("/media", { page, limit: 15, signal }));
}
export function validateMedia(file: File): string | undefined {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type))
    return "Pilih JPEG, PNG atau WebP.";
  if (file.size > 5 * 1024 * 1024) return "Ukuran gambar maksimal 5 MiB.";
}
export async function uploadMedia(file: File): Promise<MediaAsset> {
  const issue = validateMedia(file);
  if (issue) throw new Error(issue);
  const body = new FormData();
  body.append("file", file);
  const result = await portalResponse<{ data: MediaAsset }>(
    await apiFetch("/media", undefined, { method: "POST", body }),
  );
  return result.data;
}
export async function deleteMedia(id: string): Promise<void> {
  await portalResponse(
    await apiFetch(`/media/${encodeURIComponent(id)}`, undefined, {
      method: "DELETE",
    }),
  );
}
