import { apiGet, apiPost } from "@/api/client";
import type { Booking, Package } from "@/types/api";

interface Paginated<T> {
  results?: T[];
}

export interface CreateBookingPayload {
  vehicle: number;
  package: number;
  start_at: string;
  end_at: string;
}

export async function createBooking(payload: CreateBookingPayload): Promise<Booking> {
  return apiPost<Booking>("/api/bookings/", payload);
}

export async function listBookings(): Promise<Booking[]> {
  const res = await apiGet<Booking[] | Paginated<Booking>>("/api/bookings/");
  return Array.isArray(res) ? res : (res.results ?? []);
}

export async function getBooking(id: number | string): Promise<Booking> {
  return apiGet<Booking>(`/api/bookings/${id}/`);
}

export async function listPackages(): Promise<Package[]> {
  const res = await apiGet<Package[] | Paginated<Package>>("/api/packages/");
  return Array.isArray(res) ? res : (res.results ?? []);
}

export interface BookingQuote {
  base_price: string;
  days: number;
  subtotal: string;
  service_fee: string;
  deposit: string;
  total: string;
  currency: string;
}

export async function getQuote(params: {
  packageId: number | string;
  startAt: string;
  endAt: string;
}): Promise<BookingQuote> {
  const search = new URLSearchParams({
    package: String(params.packageId),
    start_at: params.startAt,
    end_at: params.endAt,
  });
  return apiGet<BookingQuote>(`/api/bookings/quote/?${search.toString()}`);
}
