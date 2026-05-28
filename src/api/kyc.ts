import { ApiError, apiGet, apiPost } from "@/api/client";

export type KYCStatus = "pending" | "approved" | "rejected";

export interface KYCProfile {
  id: number;
  user: string | number;
  user_email?: string;
  document_type: string;
  document_number: string;
  status: KYCStatus;
  submitted_at: string;
  reviewed_at: string | null;
}

interface Paginated<T> {
  results?: T[];
}

export async function submitMyKyc(payload: {
  document_type: string;
  document_number: string;
}): Promise<KYCProfile> {
  return apiPost<KYCProfile>("/api/kyc/", payload);
}

export async function getMyKyc(): Promise<KYCProfile | null> {
  try {
    return await apiGet<KYCProfile>("/api/kyc/me/");
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) return null;
    throw err;
  }
}

// --- Admin ---
export async function listKyc(): Promise<KYCProfile[]> {
  const res = await apiGet<KYCProfile[] | Paginated<KYCProfile>>("/api/kyc/");
  return Array.isArray(res) ? res : (res.results ?? []);
}

export async function approveKyc(id: number): Promise<KYCProfile> {
  return apiPost<KYCProfile>(`/api/kyc/${id}/approve/`, {});
}

export async function denyKyc(id: number): Promise<KYCProfile> {
  return apiPost<KYCProfile>(`/api/kyc/${id}/deny/`, {});
}
