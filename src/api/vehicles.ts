import { apiGet } from "@/api/client";
import type { AvailableSlot, Vehicle } from "@/types/api";

interface Paginated<T> {
  results?: T[];
  count?: number;
  next?: string | null;
  previous?: string | null;
}

export interface VehicleFilters {
  city?: string;
  start_date?: string;
  end_date?: string;
}

function buildQuery(filters: VehicleFilters | undefined): string {
  if (!filters) return "";
  const params = new URLSearchParams();
  if (filters.city) params.set("city", filters.city);
  if (filters.start_date) params.set("start_date", filters.start_date);
  if (filters.end_date) params.set("end_date", filters.end_date);
  const qs = params.toString();
  return qs ? `?${qs}` : "";
}

export async function listVehicles(filters?: VehicleFilters): Promise<Vehicle[]> {
  const res = await apiGet<Vehicle[] | Paginated<Vehicle>>(
    `/api/vehicles/${buildQuery(filters)}`,
  );
  return Array.isArray(res) ? res : (res.results ?? []);
}

export async function getVehicle(id: number | string): Promise<Vehicle> {
  return apiGet<Vehicle>(`/api/vehicles/${id}/`);
}

export async function getAvailableSlots(
  id: number | string,
  opts?: { after?: string; slot_days?: number; limit?: number },
): Promise<AvailableSlot[]> {
  const params = new URLSearchParams();
  if (opts?.after) params.set("after", opts.after);
  if (opts?.slot_days) params.set("slot_days", String(opts.slot_days));
  if (opts?.limit) params.set("limit", String(opts.limit));
  const qs = params.toString();
  return apiGet<AvailableSlot[]>(
    `/api/vehicles/${id}/available_slots/${qs ? `?${qs}` : ""}`,
  );
}
