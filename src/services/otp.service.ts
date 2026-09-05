import { z } from "zod";
import {
  apiFetch,
  getApiErrorMessage,
  parseApiResponse,
} from "@/lib/api-client";

export const OtpTypeSchema = z.enum(["totp", "hotp", "steamtotp"]);
export const OtpAlgorithmSchema = z.enum(["sha1", "sha256", "sha512", "md5"]);
export type OtpType = z.infer<typeof OtpTypeSchema>;
export type OtpAlgorithm = z.infer<typeof OtpAlgorithmSchema>;

export interface OtpAccount {
  id: string;
  label?: string | null;
  email?: string | null;
  product_name?: string | null;
  variant_name?: string | null;
}
export interface OtpItem {
  id: string;
  issuer?: string | null;
  label: string;
  otp_type: OtpType;
  algorithm: OtpAlgorithm;
  digits: number;
  period?: number | null;
  counter?: number | null;
  account?: OtpAccount | null;
  source?: string | null;
  current_code: string;
  next_code?: string | null;
  window_start?: string | null;
  expires_at?: string | null;
  created_at: string;
  updated_at: string;
}
export interface OtpListResponse {
  data: OtpItem[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages?: number;
    total_pages?: number;
  };
  server_time: string;
}
export interface OtpParams {
  page?: number;
  search?: string;
  account_id?: string;
  otp_type?: OtpType;
  order_by?: string;
  order_direction?: "asc" | "desc";
  signal?: AbortSignal;
}
export interface OtpMetadata {
  issuer?: string | null;
  label: string;
  otp_type: OtpType;
  algorithm: OtpAlgorithm;
  digits: number;
  period?: number | null;
  counter?: number | null;
  preview_code?: string;
}
export interface OtpCreatePayload extends Partial<OtpMetadata> {
  uri?: string;
  secret?: string;
  account_id?: string | null;
}
export interface OtpUpdatePayload {
  issuer?: string | null;
  label?: string;
  algorithm?: OtpAlgorithm;
  digits?: number;
  period?: number | null;
  counter?: number | null;
  secret?: string;
  account_id?: string | null;
}
export interface OtpImportCandidate extends OtpMetadata {
  candidate_id: string;
  status: "valid" | "invalid";
  duplicate: boolean;
  error?: string | null;
}
export interface OtpImportPreview {
  candidates: OtpImportCandidate[];
}
export interface OtpImportPayload {
  payloads: string[];
  candidate_ids?: string[];
}
export interface OtpImportResult {
  imported: number;
  skipped: number;
  data?: OtpItem[];
}
export interface OtpExportResponse {
  uri?: string;
  uris?: string[];
  payloads?: string[];
  data?: string | string[];
}

async function request<T>(
  endpoint: string,
  init?: RequestInit,
  params?: Record<string, unknown>,
): Promise<T> {
  const response = await apiFetch(endpoint, params, init);
  if (!response.ok)
    throw new Error(
      getApiErrorMessage(await parseApiResponse(response), response.statusText),
    );
  if (response.status === 204) return undefined as T;
  return response.json();
}

export const getOtps = ({ signal, ...params }: OtpParams = {}) =>
  request<OtpListResponse>("/otp", undefined, { ...params, signal });
export const getOtp = (id: string, signal?: AbortSignal) =>
  request<OtpItem>(`/otp/${id}`, undefined, { signal });
export const previewOtp = (uri: string, signal?: AbortSignal) =>
  request<OtpMetadata>("/otp/preview", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ uri }),
    signal,
  });
export const createOtp = (payload: OtpCreatePayload) =>
  request<OtpItem>("/otp", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
export const updateOtp = (id: string, payload: OtpUpdatePayload) =>
  request<OtpItem>(`/otp/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
export const deleteOtp = (id: string) =>
  request<void>(`/otp/${id}`, { method: "DELETE" });
export const generateOtpCode = (id: string) =>
  request<{ code: string; counter?: number; next_counter?: number }>(
    `/otp/${id}/code`,
    { method: "POST" },
  );
export const generateOtpCodeByAccount = (accountId: string) =>
  request<{ code: string; counter?: number; next_counter?: number }>(
    `/otp/by-account/${accountId}/code`,
    { method: "POST" },
  );
export const previewOtpImport = (payloads: string[], signal?: AbortSignal) =>
  request<OtpImportPreview>("/otp/import/preview", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ payloads }),
    signal,
  });
export const importOtps = (payload: OtpImportPayload) =>
  request<OtpImportResult>("/otp/import", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
export const exportOtp = (id: string) =>
  request<OtpExportResponse>(`/otp/${id}/export`, { method: "POST" });
export const exportOtps = (
  otp_ids: number[],
  format: "otpauth_text" | "google_auth_migration",
) =>
  request<OtpExportResponse>("/otp/export", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ otp_ids, format }),
  });
