import { apiGet, apiPost } from "@/api/client";
import type { Payment } from "@/types/api";

interface Paginated<T> {
  results?: T[];
}

export async function createPaymentForBooking(
  bookingId: number,
  idempotencyKey: string,
): Promise<Payment> {
  return apiPost<Payment>(
    "/api/payments/",
    { booking_id: bookingId },
    { headers: { "Idempotency-Key": idempotencyKey } },
  );
}

export async function listPayments(): Promise<Payment[]> {
  const res = await apiGet<Payment[] | Paginated<Payment>>("/api/payments/");
  return Array.isArray(res) ? res : (res.results ?? []);
}

export async function getPaymentStatus(id: number): Promise<{
  payment_id: number;
  status: string;
  gateway: string;
  gateway_status: string;
  gateway_reference: string;
}> {
  return apiGet(`/api/payments/${id}/status/`);
}
