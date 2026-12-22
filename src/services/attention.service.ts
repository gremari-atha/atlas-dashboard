import {
  apiFetch,
  mapPaginatedResponse,
  parseApiResponse,
} from "@/lib/api-client";
import {
  type AttentionRequest,
  normalizeAttentionRequest,
} from "@/lib/attention";

export interface AttentionListParams {
  botName?: string;
  status?: string;
  kind?: string;
  page?: number;
  limit?: number;
}

export async function getAttentionRequests(params: AttentionListParams = {}) {
  const response = await apiFetch("/bot/attention", params);
  if (!response.ok) {
    const payload = await parseApiResponse(response);
    throw new Error(
      payload.message || payload.error || "Gagal memuat tindakan",
    );
  }
  const data = await response.json();
  const items = (data.data || []).map(normalizeAttentionRequest);
  return mapPaginatedResponse<AttentionRequest>({
    data: items,
    meta: data.meta || {
      page: params.page || 1,
      limit: params.limit || 20,
      total: items.length,
      totalPages: 1,
    },
  });
}

export async function getAttentionRequest(id: string) {
  const response = await apiFetch(`/bot/attention/${id}`);
  if (!response.ok) {
    const payload = await parseApiResponse(response);
    throw new Error(
      payload.message || payload.error || "Tindakan tidak ditemukan",
    );
  }
  return normalizeAttentionRequest(await response.json());
}

export async function respondAttention(id: string, value?: string) {
  const response = await apiFetch(`/bot/attention/${id}/respond`, undefined, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(value === undefined ? {} : { value }),
  });
  if (!response.ok) {
    const payload = await parseApiResponse(response);
    throw new Error(
      payload.message || payload.error || "Gagal mengirim tindakan",
    );
  }
  return normalizeAttentionRequest(await response.json());
}

export async function resendAttention(id: string) {
  const response = await apiFetch(`/bot/attention/${id}/resend`, undefined, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({}),
  });
  if (!response.ok) {
    const payload = await parseApiResponse(response);
    throw new Error(
      payload.message || payload.error || "Gagal mengirim ulang OTP",
    );
  }
  return response.json();
}
