/**
 * Typed client for the VRC Rides API (marketplace v1), the mobile subset of
 * vrc-web/src/lib/vrc.ts. Keep the two in step when the API changes.
 */
import {
  API_BASE_URL,
  ApiError,
  apiDelete,
  apiGet,
  apiPatch,
  apiPost,
  apiRequest,
} from "@/api/client";
import { fromParams } from "@/lib/position";
import type { Country } from "@/types/api";

export type Paged<T> =
  { results: T[]; count?: number; next?: string | null } | T[];

export function rows<T>(data: Paged<T> | null | undefined): T[] {
  if (!data) return [];
  return Array.isArray(data) ? data : data.results;
}

function qs(
  params: Record<string, string | number | undefined | null>,
): string {
  const parts = Object.entries(params)
    .filter(([, v]) => v !== undefined && v !== null && v !== "")
    .map(
      ([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`,
    );
  return parts.length ? `?${parts.join("&")}` : "";
}

/* ---------- Cars (rent) ---------- */
export interface VehicleImage {
  id: number;
  url?: string;
  image?: string;
  /** Smaller copies the API makes (480, 960 and 1600 px wide); the original when none exist. */
  thumb?: string;
  medium?: string;
  large?: string;
  srcset?: string;
  position: number;
}
export interface OwnerSummary {
  name: string;
  organization_name: string;
  member_since: string | null;
  approved: boolean;
  rating: number | null;
  review_count: number;
}
export interface Addon {
  id: number;
  name: string;
  base_price: string;
  description?: string;
}
export type CancellationPolicy = "flexible" | "strict";
export interface Vehicle {
  id: number;
  name: string;
  year: number;
  make: string;
  model: string;
  trim: string;
  era: string;
  description: string;
  mileage: number | null;
  distance_unit: "mi" | "km";
  transmission: string;
  seats: number;
  country: Country;
  state: string;
  city: string;
  timezone: string;
  min_renter_age: number;
  daily_distance_limit: number | null;
  drive_mode: "self_drive" | "chauffeur_only";
  currency: string;
  daily_rate: string | null;
  weekend_rate: string | null;
  min_days: number;
  security_deposit: string;
  cancellation_policy: CancellationPolicy;
  instant_book: boolean;
  images: VehicleImage[];
  owner: OwnerSummary | null;
  addons: Addon[];
  for_sale_listing_id: number | null;
  /** Only when searching near a place. */
  distance_km?: number | null;
  /** "12 miles from you" (miles for US cars, km for Canadian). Only when the request has a place. */
  distance_text?: string;
  neighborhood?: string;
  /** The ZIP or postal area, never the street. `exact` only when the owner chose to show a business address. */
  area?: AreaCircle | null;
  public_address?: string | null;
  pickup_hours?: PickupHours;
  turnaround_hours?: number;
}
export interface AreaCircle {
  lat: number;
  lng: number;
  radius_m: number;
  exact: boolean;
}
export interface PickupHours {
  start: string;
  end: string;
}
/** `label` is true when ticked; `todo` is the action shown when not done. */
export interface ChecklistItem {
  code: string;
  label: string;
  done: boolean;
  todo?: string;
}

export interface OwnerVehicle extends Vehicle {
  is_listed: boolean;
  is_active?: boolean;
  /** Never published: no on/off switch, only Publish once nothing is missing. */
  is_draft?: boolean;
  can_publish?: boolean;
  fuel?: string;
  condition?: string;
  registration_number?: string;
  address_line?: string;
  postal_code?: string;
  pickup_instructions?: string;
  /** Owner chose to show a business address and its pin on the car page. */
  show_exact_address?: boolean;
  checklist: ChecklistItem[];
}
export interface Quote {
  /** Pickup under the deposit lead time: the deposit is held now and what canceling returns. Empty otherwise. */
  late_pickup_text?: string;
  currency: string;
  days: number;
  daily_rate: string;
  weekend_rate: string | null;
  weekday_days: number;
  weekend_days: number;
  subtotal: string;
  addon_amount: string;
  service_fee: string;
  tax: string;
  tax_percent: string;
  total: string;
  deposit: string;
  cancellation_policy: CancellationPolicy;
  instant_book: boolean;
  min_days: number;
  timezone: string;
  /** "Each started 24 hours counts as one day." */
  day_rule_text?: string;
}
export type SearchParams = Record<string, string | undefined>;

/** A stretch of days a car cannot be booked: someone has it, or the owner blocked it. */
export interface BusyRange {
  start_date: string;
  end_date: string;
  kind: "booked" | "blocked";
}

export interface BlockedDate {
  id: number;
  start_date: string;
  end_date: string;
  reason: string;
}
/** Fields the owner can send when creating or editing a car. */
export type CarPayload = Partial<
  Pick<
    OwnerVehicle,
    | "year"
    | "make"
    | "model"
    | "trim"
    | "description"
    | "transmission"
    | "fuel"
    | "condition"
    | "mileage"
    | "country"
    | "state"
    | "city"
    | "postal_code"
    | "address_line"
    | "pickup_instructions"
    | "registration_number"
    | "daily_rate"
    | "weekend_rate"
    | "min_days"
    | "security_deposit"
    | "cancellation_policy"
    | "instant_book"
    | "drive_mode"
    | "min_renter_age"
    | "daily_distance_limit"
    | "is_active"
    | "distance_unit"
    | "turnaround_hours"
    | "show_exact_address"
  > & { capacity: number; pickup_hours_start: string; pickup_hours_end: string }
>;

/** One thing that needs the signed-in person now (GET /api/me/todo/). Only items with a count above zero come back. */
export interface TodoItem {
  kind: string;
  count: number;
  label: string;
  ids?: number[];
  web_path?: string;
  app_path: string;
  due_at?: string | null;
  /** The deadline in the car's own time with the zone named. */
  due_text?: string;
}
export const me = {
  todo: () => apiGet<{ items: TodoItem[] }>("/api/me/todo/"),
};

/** One booking or blocked stretch on the owner calendar. Dates are inclusive, in the car's time zone. */
export interface CalendarEntry {
  vehicle_id: number;
  kind: "booking" | "blocked";
  start_date: string;
  end_date: string;
  status?: string;
  booking_id?: number;
  block_id?: number;
  renter_first_name?: string;
}
export interface OwnerCalendar {
  cars: { id: number; name: string; timezone: string }[];
  entries: CalendarEntry[];
}

export const cars = {
  ownerCalendar: (start: string, end: string) =>
    apiGet<OwnerCalendar>(`/api/vehicles/owner_calendar/${qs({ start, end })}`),
  reorderImages: (id: number, order: number[]) =>
    apiPost<{ id: number; url: string; position: number }[]>(
      `/api/vehicles/${id}/images/reorder/`,
      { order },
    ),
  search: (p: SearchParams) => apiGet<Paged<Vehicle>>(`/api/vehicles/${qs(p)}`),
  /** `fromNear` (the person's remembered ZIP or town) adds distance_km and distance_text; sent as `from_near`,
   * which only measures (the API's `near` is a search filter). */
  get: (id: number | string, fromNear?: string) =>
    apiGet<Vehicle>(`/api/vehicles/${id}/${qs(fromParams(fromNear))}`),
  mine: () => apiGet<OwnerVehicle[]>("/api/vehicles/mine/"),
  mineOne: (id: number | string) =>
    apiGet<OwnerVehicle>(`/api/vehicles/${id}/`),
  create: (body: CarPayload) => apiPost<OwnerVehicle>("/api/vehicles/", body),
  update: (id: number, body: CarPayload) =>
    apiPatch<OwnerVehicle>(`/api/vehicles/${id}/`, body),
  publish: (id: number) =>
    apiPost<OwnerVehicle>(`/api/vehicles/${id}/publish/`, {}),
  regions: () =>
    apiGet<Record<Country, { code: string; name: string }[]>>(
      "/api/meta/regions/",
    ),
  addImage: (id: number, fd: FormData) =>
    apiRequest<VehicleImage>(`/api/vehicles/${id}/add_image/`, {
      method: "POST",
      formData: fd,
    }),
  removeImage: (id: number, imageId: number) =>
    apiPost(`/api/vehicles/${id}/images/${imageId}/remove/`),
  calendar: (id: number | string) =>
    apiGet<BusyRange[]>(`/api/vehicles/${id}/calendar/`),
  blockedDates: (id: number) =>
    apiGet<BlockedDate[]>(`/api/vehicles/${id}/blocked_dates/`),
  addBlockedDate: (
    id: number,
    body: { start_date: string; end_date: string; reason?: string },
  ) => apiPost(`/api/vehicles/${id}/blocked_dates/`, body),
  removeBlockedDate: (id: number, blockId: number) =>
    apiPost(`/api/vehicles/${id}/blocked_dates/${blockId}/remove/`),
  quote: (p: DateTimes & { vehicle: number | string }) =>
    apiGet<Quote>(`/api/bookings/quote/${qs(p)}`),
  availability: (id: number | string, from: string, to: string) =>
    apiGet<Availability>(
      `/api/vehicles/${id}/availability/${qs({ from, to })}`,
    ),
};

/** Local pickup and return, in the car's own time zone. Times are "HH:MM", 24-hour. */
export type DateTimes = {
  start_date: string;
  end_date: string;
  start_time?: string;
  end_time?: string;
};
export interface Availability {
  timezone: string;
  timezone_label: string;
  pickup_hours: PickupHours;
  turnaround_hours: number;
  /** Includes the gap kept before and after each trip, and owner blocks. ISO times with offset. */
  busy: { start: string; end: string }[];
  /** A day not listed is free. `taken`: no pickup or return that day. `partial`: some hours free. */
  /** "closed": today after its pickup hours (not booked, just over). */
  days: Record<string, "taken" | "partial" | "closed">;
}

/* ---------- Bookings ---------- */
export type BookingStatus =
  | "requested"
  | "awaiting_payment"
  | "held"
  | "confirmed"
  | "in_progress"
  | "completed"
  | "cancelled"
  | "expired"
  | "declined"
  | "created";
export interface Pickup {
  address?: string;
  map_url?: string;
  notes?: string;
  owner_name?: string;
  owner_phone?: string;
  address_line?: string;
  city?: string;
  state?: string;
  postal_code?: string;
  instructions?: string;
}
export interface BookingMoney {
  currency: string;
  charged: string;
  held: string;
  refunded: string;
  kept: string;
  commission: string;
  owner_share: string;
  expected: string;
  claim_taken: string;
  claim: {
    claim_id: number;
    status: string;
    requested: string;
    taken: string;
    currency: string;
    transfer_status: ClaimTransferStatus;
    transfer_text: string;
  } | null;
}
export type ClaimTransferStatus = "" | "pending" | "processing" | "sent" | "failed";
export interface Booking {
  id: number;
  vehicle: number;
  vehicle_name: string;
  vehicle_image: string | null;
  city: string;
  renter_name: string;
  start_at: string;
  end_at: string;
  status: BookingStatus;
  timezone: string;
  currency: string;
  days: number;
  subtotal: string;
  addon_amount: string;
  service_fee: string;
  tax_amount: string;
  total_amount: string;
  deposit_amount: string;
  owner_payout_amount?: string;
  /** Owner and admin only: the money after refunds. Renters never get it. */
  money?: BookingMoney;
  cancellation_policy: CancellationPolicy;
  instant_book: boolean;
  expires_at: string | null;
  cancelled_by: string;
  refund_amount: string;
  renter_message: string;
  viewer_role: "renter" | "owner" | "admin" | null;
  /** Only while confirmed or in progress (and to the owner). The newer API sends address, map_url, notes and the owner's contact; the older one address_line and instructions. */
  pickup: Pickup | null;
  /** "owner" when an owner accepted, "instant" for instant-book cars, null before. */
  approved_by?: "owner" | "instant" | null;
  deposit_state?:
    "none" | "will_hold" | "held" | "released" | "captured" | "failed";
  deposit_text?: string;
  /** Renter only: a close pickup, so the deposit is held now and what canceling returns. Empty otherwise. */
  late_pickup_text?: string;
  start_time_text?: string;
  end_time_text?: string;
  can_pay: boolean;
  /** Card held, not charged. What a held booking waits for: "owner", "license", "insurance". */
  awaiting?: string[];
  owner_approved_at?: string | null;
  /** True for the car's owner while a held booking waits for the owner. */
  can_accept?: boolean;
  /** The API's own words for what is held and when it is charged. */
  hold_text?: string;
  /** "Mar 8, 2026, 10:00 AM, Mountain time": the car's own time zone, in plain words. */
  pickup_text?: string;
  return_text?: string;
  timezone_label?: string;
  is_guest?: boolean;
  /** The API's own words for a booking that ended (declined, canceled, expired), worded for the viewer. */
  outcome_text?: string;
  /** "ended": show what happened, never "You pay" or "Your payout" as due. */
  money_state?: "due" | "ended";
  /** The answer or payment deadline with the car's time zone. Empty when there is none. */
  expires_text?: string;
  /** Owner and admin only: what may be known about the renter before answering. */
  renter_profile?: RenterProfile | null;
  /** The signed-in side only: true when the app takes test cards (no Stripe keys on the server). */
  test_payments?: boolean;
  trip_steps?: TripSteps | null;
  claim?: DamageClaim | null;
  can_open_claim?: boolean;
  /** Owner and admin: pickup time came and the deposit hold is still not in place. */
  deposit_missing_at_pickup?: boolean;
}
export interface RenterProfile {
  first_name: string;
  is_guest?: boolean;
  license_approved: boolean;
  past_trips: number;
  rating: number | null;
  reviews: number;
  member_since: number;
}
export interface TripPhotoRef {
  id: number;
  kind: "car" | "odometer" | string;
}
export interface StepRecord {
  id: number;
  odometer: number;
  fuel_level: number;
  confirms_other: boolean;
  original_odometer: number | null;
  correction_note: string;
  difference_accepted: boolean;
  created_at: string;
  photos: TripPhotoRef[];
}
export interface TripStep {
  renter: StepRecord | null;
  owner: StepRecord | null;
  differ: boolean;
  /** "renter", "owner", "renter_accepts_difference", "owner_accepts_difference", "deposit". */
  missing: string[];
  open: boolean;
  /** Pickup only: when the deposit is held ("We hold the deposit on ..."), empty once held or when the hold failed. */
  deposit_note?: string;
}
export interface TripSteps {
  pickup: TripStep & { opens_at: string; opens_text: string };
  return: TripStep & { early: boolean };
  photos_needed: { car: number; odometer: number };
}
export interface CancelPreview {
  refund_percent: string;
  refund_amount: string;
  paid_amount: string;
  currency: string;
  rule: string;
}
export interface Requirements {
  blockers: string[];
}
export interface TripCheck {
  id: number;
  kind: "check_in" | "check_out";
  party: "renter" | "owner";
  odometer: number;
  fuel_level: number;
  notes: string;
  created_at: string;
}
export interface Review {
  id: number;
  direction: "renter_to_owner" | "owner_to_renter";
  rating: number;
  comment: string;
  author_name: string;
}

export const bookings = {
  list: (p: { as?: "renter" | "owner"; when?: string } = {}) =>
    apiGet<Paged<Booking>>(`/api/bookings/${qs(p)}`),
  get: (id: number | string, trip?: string) =>
    apiGet<Booking>(`/api/bookings/${id}/`, { trip }),
  create: (
    body: DateTimes & { vehicle: number; message?: string; package?: number },
  ) => apiPost<Booking>("/api/bookings/", body),
  accept: (id: number) => apiPost<Booking>(`/api/bookings/${id}/accept/`),
  decline: (id: number, reason?: string) =>
    apiPost<Booking>(`/api/bookings/${id}/decline/`, { reason }),
  cancelPreview: (id: number, trip?: string) =>
    apiGet<CancelPreview>(`/api/bookings/${id}/cancel_preview/`, { trip }),
  cancel: (id: number, reason: string, trip?: string) =>
    apiPost<{ ok: boolean; refund_amount: string }>(
      `/api/bookings/${id}/cancel/`,
      { reason },
      { trip },
    ),
  requirements: (id: number, trip?: string) =>
    apiGet<Requirements>(`/api/bookings/${id}/requirements/`, { trip }),
  checks: (id: number) => apiGet<TripCheck[]>(`/api/bookings/${id}/checks/`),
  uploadInsurance: (id: number, fd: FormData, trip?: string) =>
    apiRequest<unknown>(`/api/bookings/${id}/insurance/`, {
      method: "POST",
      formData: fd,
      trip,
    }),
  /** QA only: an approved sample insurance proof. */
  sampleInsurance: (id: number, trip?: string) =>
    apiPost<unknown>(
      `/api/bookings/${id}/insurance/`,
      { sample: true },
      { trip },
    ),
  addCheck: (id: number, fd: FormData) =>
    apiRequest<TripCheck>(`/api/bookings/${id}/checks/`, {
      method: "POST",
      formData: fd,
    }),
  acceptDifference: (id: number, kind: "check_in" | "check_out") =>
    apiPost<TripCheck>(`/api/bookings/${id}/accept_difference/`, { kind }),
  correctReading: (id: number, checkId: number, odometer: number, note: string) =>
    apiPost<TripCheck>(`/api/bookings/${id}/checks/${checkId}/correct`, { odometer, note }),
  /** After a failed deposit hold: another card. `test_outcome` stands in for a card where the server has no Stripe keys. */
  depositCard: (id: number, body: { test_outcome?: "approve" | "decline"; payment_method_id?: string }) =>
    apiPost<{ deposit_status: string | null; booking: Booking }>(`/api/bookings/${id}/deposit_card/`, body),
  reviews: (id: number) => apiGet<Review[]>(`/api/bookings/${id}/reviews/`),
  review: (id: number, rating: number, comment: string) =>
    apiPost<Review>(`/api/bookings/${id}/reviews/`, { rating, comment }),
  damageClaim: (id: number, fd: FormData) =>
    apiRequest<DamageClaim>(`/api/bookings/${id}/damage_claim/`, {
      method: "POST",
      formData: fd,
    }),
};

/** An owner's damage claim on a trip. Both sides see it; an admin decides. */
export interface DamageClaim {
  id: number;
  booking: number;
  description: string;
  amount_requested: string;
  currency: string;
  status: "open" | "approved" | "rejected";
  status_text: string;
  capture_amount: string;
  decision_note: string;
  decided_at: string | null;
  created_at: string;
  photo_ids: number[];
  photos: { id: number; by: "owner" | "renter" }[];
  answer_due_at: string | null;
  answer_due_text: string;
  /** The car's time zone (IANA): every time on a claim reads in it. */
  timezone?: string;
  renter_answer: string;
  renter_answered_at: string | null;
  /** The most that can be taken from the deposit for this claim. */
  deposit_takeable: string;
  outcomes?: unknown;
  transfer_status?: ClaimTransferStatus;
  transfer_text?: string;
}
export const damageClaims = {
  list: () => apiGet<Paged<DamageClaim>>("/api/damage-claims/"),
  answer: (id: number, fd: FormData) =>
    apiRequest<DamageClaim>(`/api/damage-claims/${id}/answer/`, { method: "POST", formData: fd }),
  /** A claim photo is private: load it with the signed-in token. */
  photoUrl: (photoId: number) =>
    `${API_BASE_URL}/api/trip-photos/claim/${photoId}/`,
};
/** A pickup or return photo is private: load it with the signed-in token. */
export const checkPhotoUrl = (photoId: number): string => `${API_BASE_URL}/api/trip-photos/check/${photoId}/`;

/* ---------- Payments ---------- */
export type PaymentStatus =
  "pending" | "authorized" | "succeeded" | "failed" | "canceled" | "refunded";
export type PayoutState = "upcoming" | "on_hold" | "paid" | "none";
/** What the owner gets for one payment, after refunds. `charged` is what the renter's card was charged. */
export interface PayoutView {
  state: PayoutState;
  amount: string;
  text: string;
  charged: string;
  due_at?: string | null;
  /** Like "Damage claim: $120, sent". */
  claim_text?: string;
}
export interface PayoutTotals {
  upcoming: string;
  on_hold: string;
  paid: string;
}
export interface CurrencyTotals extends PayoutTotals {
  currency: string;
}
export interface Payment {
  id: number;
  /** Plain words: Held, Paid, Paid, part refunded, Refunded, Hold released, Not paid yet, Failed. */
  status_text?: string;
  split?: unknown;
  vehicle_name?: string;
  trip_start?: string;
  trip_end?: string;
  /** Owners only. */
  payout?: PayoutView;
  booking: number;
  amount: string;
  currency: string;
  status: PaymentStatus | string;
  provider_data?: {
    client_secret?: string;
    publishable_key?: string;
    status?: string;
    /** QA: no Stripe, the app shows Pay (test) and Decline (test). */
    test_mode?: boolean;
  } | null;
}
export const payments = {
  /** The owner's payments with their payout state and totals. `payout` filters by state. */
  earnings: (payout?: PayoutState) =>
    apiGet<{ results: Payment[]; totals: PayoutTotals; totals_by_currency?: CurrencyTotals[]; next?: string | null }>(
      `/api/payments/${qs({ totals: 1, payout })}`,
    ),
  create: (booking: number, idempotencyKey: string, trip?: string) =>
    apiPost<Payment>(
      "/api/payments/",
      { booking_id: booking },
      { headers: { "Idempotency-Key": idempotencyKey }, trip },
    ),
  /** Syncs with Stripe; use it after the card step. */
  status: (id: number, trip?: string) =>
    apiGet<Payment>(`/api/payments/${id}/status/`, { trip }),
  /** QA only. */
  testPay: (id: number, outcome: "success" | "decline", trip?: string) =>
    apiPost<Payment>(`/api/payments/${id}/test_pay/`, { outcome }, { trip }),
};

/* ---------- Checkout without an account ---------- */
export interface Checkout {
  vehicle: {
    id: number;
    name: string;
    image: string | null;
    city: string;
    instant_book: boolean;
    drive_mode: "self_drive" | "chauffeur_only";
    min_renter_age: number;
  };
  start_at: string;
  end_at: string;
  pickup_text: string;
  return_text: string;
  timezone_label: string;
  quote: Quote;
  available: boolean;
  problems: string[];
  /** True when the reason is that the car is already booked then (newer servers send it). */
  taken?: boolean;
  needs: {
    license: boolean;
    insurance: boolean;
    phone: boolean;
    name: boolean;
  };
  have: { license_status: string | null; phone: boolean; name: boolean };
  hold_text: string;
  approval_text: string;
  qa_tools: boolean;
  /** When the chosen time is taken: the closest free windows (same length) and other cars free then. */
  nearest?: FreeWindow[];
  alternatives?: Vehicle[];
}
export interface FreeWindow {
  start_date: string;
  start_time: string;
  end_date: string;
  end_time: string;
  text: string;
  when: "before" | "after";
}
export const checkout = {
  get: (
    p: DateTimes & { vehicle: number | string; package?: number | string },
  ) => apiGet<Checkout>(`/api/checkout/${qs(p)}`),
};

/** What a guest booking reply holds. `trip_link` is on QA only. */
export interface GuestBookingReply {
  booking: Booking;
  trip_token: string;
  trip_link?: string;
  payment_window_minutes: number;
}
export interface GuestTrip {
  booking: Booking;
  payment: Payment | null;
  license_status: string | null;
  insurance_status: string | null;
  conversation_id: number | null;
  can_cancel: boolean;
  can_add_password: boolean;
  /** False for the link checkout returned: "Add a password" then emails a link and asks for no password. */
  link_proven: boolean;
  email_hint: string;
  qa_tools?: boolean;
}
export type KeepReply =
  | { status: "email_sent" }
  | { status: "account_created"; access: string; refresh: string };

export const guest = {
  book: (fd: FormData, idempotencyKey?: string) =>
    apiRequest<GuestBookingReply>("/api/guest/bookings/", {
      method: "POST",
      formData: fd,
      noAuth: true,
      headers: idempotencyKey
        ? { "Idempotency-Key": idempotencyKey }
        : undefined,
    }),
  trip: (token: string) =>
    apiGet<GuestTrip>("/api/guest/trip/", { trip: token }),
  replace: (token: string) =>
    apiPost<{ trip_token: string }>(
      "/api/guest/trip/replace/",
      {},
      { trip: token },
    ),
  lost: (email: string) =>
    apiPost<unknown>("/api/guest/trip/lost/", { email }, { noAuth: true }),
  /** An unproven link sends no password: we email a link to finish. */
  keep: (token: string, password?: string) =>
    apiPost<KeepReply>("/api/guest/trip/keep/", password ? { password } : {}, {
      trip: token,
    }),
  /** Logged in, with the emailed link's token: moves the trip into the account. */
  claim: (token: string) =>
    apiPost<{ status: "added"; booking_id: number }>(
      "/api/guest/trip/claim/",
      {},
      { headers: { "X-Trip-Token": token } },
    ),
  /** QA only. */
  sampleLicense: (trip?: string) =>
    apiPost<unknown>("/api/licenses/sample/", {}, { trip }),
  submitLicense: (fd: FormData, trip?: string) =>
    apiRequest<ReviewRecord>("/api/licenses/", {
      method: "POST",
      formData: fd,
      trip,
    }),
};

/* ---------- Identity ---------- */
export type ReviewStatus = "pending" | "approved" | "rejected";
export interface ReviewRecord {
  status: ReviewStatus;
  rejection_reason: string;
}
/** Returns null when nothing was submitted yet (the API answers 404). */
async function orNull<T>(p: Promise<T>): Promise<T | null> {
  try {
    return await p;
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) return null;
    throw err;
  }
}
const upload = <T>(path: string, fd: FormData) =>
  apiRequest<T>(path, { method: "POST", formData: fd });

export const identity = {
  myVerification: () => orNull(apiGet<ReviewRecord>("/api/kyc/me/")),
  myLicence: () => orNull(apiGet<ReviewRecord>("/api/licenses/me/")),
  submitVerification: (fd: FormData) => upload<ReviewRecord>("/api/kyc/", fd),
  resubmitVerification: (fd: FormData) =>
    upload<ReviewRecord>("/api/kyc/resubmit/", fd),
  submitLicence: (fd: FormData) => upload<ReviewRecord>("/api/licenses/", fd),
  resubmitLicence: (fd: FormData) =>
    upload<ReviewRecord>("/api/licenses/resubmit/", fd),
};

/* ---------- Insurance ---------- */
export interface InsurancePolicy {
  id: number;
  vehicle: number | null;
  policy_number: string;
  provider_name: string;
  coverage_amount: string;
  active_from: string;
  active_to: string;
  status: "pending" | "verified" | "rejected";
  rejection_reason: string;
  has_document: boolean;
}
export const insurance = {
  policies: () => apiGet<Paged<InsurancePolicy>>("/api/policies/"),
  addPolicy: (fd: FormData) => upload<InsurancePolicy>("/api/policies/", fd),
};

/* ---------- Buy & sell ---------- */
export type ListingStatus =
  "draft" | "active" | "under_offer" | "sold" | "withdrawn";
export interface SaleListing {
  id: number;
  title: string;
  year: number;
  make: string;
  model: string;
  trim?: string;
  era: string;
  description: string;
  mileage: number | null;
  distance_unit: "mi" | "km";
  transmission: string;
  country: Country;
  state: string;
  city: string;
  asking_price: string;
  currency: string;
  negotiable: boolean;
  vin_masked: string;
  title_status: string;
  condition_report: string;
  service_history: string;
  status: ListingStatus;
  images: { id: number; url: string; position: number }[];
  seller: {
    first_name: string;
    verified: boolean;
    rating: number | null;
    review_count: number;
  };
  is_seller: boolean;
  /** Only when searching near a place. */
  distance_km?: number | null;
}
export interface OwnerSaleListing extends SaleListing {
  open_offer_count: number;
  vin?: string;
  trim?: string;
  publish_issues?: string[];
}
export type SalePayload = Partial<
  Pick<
    OwnerSaleListing,
    | "year"
    | "make"
    | "model"
    | "asking_price"
    | "negotiable"
    | "title_status"
    | "country"
    | "state"
    | "city"
    | "mileage"
    | "transmission"
    | "vin"
    | "description"
    | "condition_report"
    | "service_history"
  >
>;
export interface Contact {
  name: string;
  email: string;
  phone: string;
}
export interface Offer {
  id: number;
  listing: number;
  listing_title: string;
  listing_status: ListingStatus;
  made_by: "buyer" | "seller";
  parent?: number | null;
  amount: string;
  currency: string;
  message: string;
  status: string;
  expires_at: string;
  /** The deadline in the car's local time with the zone named, worded by the server. */
  expires_text?: string;
  timezone?: string;
  created_at?: string;
  viewer_party: "buyer" | "seller" | null;
  can_respond: boolean;
  contacts: { buyer: Contact; seller: Contact } | null;
  buyer_name: string;
  /** The listing's asking price, to read beside the offer. */
  asking_price?: string;
  /** Why an accepted deal was reopened (the buyer reads it). */
  closed_reason?: string;
}
export const market = {
  search: (p: SearchParams) =>
    apiGet<Paged<SaleListing>>(`/api/sale-listings/${qs(p)}`),
  get: (id: number | string) =>
    apiGet<SaleListing>(`/api/sale-listings/${id}/`),
  mine: () => apiGet<OwnerSaleListing[]>("/api/sale-listings/mine/"),
  create: (body: SalePayload) =>
    apiPost<OwnerSaleListing>("/api/sale-listings/", body),
  update: (id: number, body: SalePayload) =>
    apiPatch<OwnerSaleListing>(`/api/sale-listings/${id}/`, body),
  action: (id: number, name: "publish" | "withdraw" | "mark_sold") =>
    apiPost<OwnerSaleListing>(`/api/sale-listings/${id}/${name}/`),
  addImage: (id: number, fd: FormData) =>
    upload(`/api/sale-listings/${id}/add_image/`, fd),
  reorderImages: (id: number, order: number[]) =>
    apiPost<{ id: number; url: string; position: number }[]>(
      `/api/sale-listings/${id}/images/reorder/`,
      { order },
    ),
  removeImage: (id: number, imageId: number) =>
    apiPost(`/api/sale-listings/${id}/images/${imageId}/remove/`),
  documents: (id: number) =>
    apiGet<{ id: number; kind: string; label: string; created_at: string }[]>(
      `/api/sale-listings/${id}/documents/`,
    ),
  addDocument: (id: number, fd: FormData) =>
    upload(`/api/sale-listings/${id}/documents/`, fd),
  makeOffer: (id: number, amount: string, message: string) =>
    apiPost<Offer>(`/api/sale-listings/${id}/offers/`, { amount, message }),
  /** The signed-in buyer's offers on one listing (the seller gets all of them). */
  listingOffers: (id: number) =>
    apiGet<Offer[]>(`/api/sale-listings/${id}/offers/`),
  myOffers: (as: "buyer" | "seller") =>
    apiGet<Paged<Offer>>(`/api/offers/${qs({ as })}`),
  /** The seller reopens a listing after an accepted deal fell through; the reason goes to the buyer. */
  reopen: (id: number, reason: string) =>
    apiPost<OwnerSaleListing>(`/api/sale-listings/${id}/reopen/`, { reason }),
  respond: (id: number, name: "accept" | "decline" | "withdraw") =>
    apiPost<Offer>(`/api/offers/${id}/${name}/`),
  counter: (id: number, amount: string, message: string) =>
    apiPost<Offer>(`/api/offers/${id}/counter/`, { amount, message }),
};

/* ---------- Favorites ---------- */
export interface Favorite {
  id: number;
  vehicle: number | null;
  sale_listing: number | null;
}
export const saved = {
  favorites: () => apiGet<Paged<Favorite>>("/api/favorites/"),
  add: (body: { vehicle?: number; sale_listing?: number }) =>
    apiPost<Favorite>("/api/favorites/", body),
  remove: (id: number) => apiDelete(`/api/favorites/${id}/`),
  searches: () => apiGet<Paged<SavedSearch>>("/api/saved-searches/"),
  addSearch: (body: Omit<SavedSearch, "id">) =>
    apiPost<SavedSearch>("/api/saved-searches/", body),
  setSearchAlerts: (id: number, alerts_enabled: boolean) =>
    apiPatch<SavedSearch>(`/api/saved-searches/${id}/`, { alerts_enabled }),
  removeSearch: (id: number) => apiDelete(`/api/saved-searches/${id}/`),
};
export interface SavedSearch {
  id: number;
  kind: "rent" | "buy";
  name: string;
  params: Record<string, string>;
  alerts_enabled: boolean;
  /** True when the saved trip dates are over: no alerts are sent. */
  dates_passed?: boolean;
}

/* ---------- Messages ---------- */
export interface Conversation {
  id: number;
  subject: { type: "booking" | "sale_listing"; id: number; title: string };
  other_party: { id: number; first_name: string } | null;
  unread_count: number;
  last_message: string;
  last_message_mine?: boolean;
  last_message_at: string | null;
  blocked: boolean;
}
export interface Message {
  id: number;
  body: string;
  created_at: string;
  is_mine: boolean;
  sender_name: string;
}
export const inbox = {
  list: () => apiGet<Paged<Conversation>>("/api/conversations/"),
  get: (id: number | string, trip?: string) =>
    apiGet<Conversation>(`/api/conversations/${id}/`, { trip }),
  start: (
    body: { booking?: number; sale_listing?: number; body?: string },
    trip?: string,
  ) => apiPost<Conversation>("/api/conversations/", body, { trip }),
  messages: (id: number | string, trip?: string) =>
    apiGet<Message[]>(`/api/conversations/${id}/messages/`, { trip }),
  send: (id: number | string, body: string, trip?: string) =>
    apiPost<Message>(`/api/conversations/${id}/messages/`, { body }, { trip }),
};

/** Absolute URL for an image path the API returns (absolute or relative). */
export function mediaUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  return path.startsWith("http") ? path : `${API_BASE_URL}${path}`;
}

export function errorMessage(
  err: unknown,
  fallback = "Something went wrong. Please try again.",
): string {
  const e = err as { message?: string; details?: unknown } | null;
  const details = e?.details as
    Record<string, unknown> | unknown[] | null | undefined;
  if (Array.isArray(details) && typeof details[0] === "string")
    return details[0];
  if (details && typeof details === "object") {
    const d = details as Record<string, unknown>;
    if (typeof d.detail === "string") return d.detail;
    for (const value of Object.values(d)) {
      if (Array.isArray(value) && typeof value[0] === "string") return value[0];
      if (typeof value === "string") return value;
    }
  }
  return e?.message && e.message !== "Request failed." ? e.message : fallback;
}

/* ---------- Search (counts, places, help when nothing matches) ---------- */
export interface SearchHelp {
  /** Nearest cars, nearest first, each with distance_km. */
  nearest: (Vehicle | SaleListing)[];
  other_mode: { mode: "rent" | "buy"; count: number } | null;
  drop: { filter: string; keys: string[]; count: number }[];
}
export interface PlaceChoice {
  label: string;
  near: string;
  country: string;
}
/** What a typed Where was understood as: a town, a ZIP or postal area, or a whole state or province. */
export interface SearchPlace {
  city: string | null;
  state?: string | null;
  label?: string;
  kind?: "town" | "postal" | "state" | null;
  country: string | null;
  unit: "mi" | "km" | null;
  unknown?: boolean;
  ambiguous?: boolean;
  choices?: PlaceChoice[];
}
export interface PlaceSuggestion {
  label: string;
  near: string;
  country: string;
  count: number;
  kind: "city" | "town" | "postal" | "state";
}
export interface EraFacet {
  code: string;
  label: string;
  years: string;
  year_min: number | null;
  year_max: number | null;
  count?: number;
}
export interface RangeFacet {
  label: string;
  year_min?: number;
  year_max?: number;
  price_min?: string;
  price_max?: string;
  count: number;
}
export interface SearchFacets {
  era: EraFacet[];
  year: RangeFacet[];
  price: RangeFacet[];
  transmission: { value: string; label: string; count: number }[];
}
export interface SearchSummary {
  mode: "rent" | "buy";
  total: number;
  place: SearchPlace | null;
  unit: "mi" | "km" | null;
  terms: string[];
  makes: { make: string; count: number }[];
  cities: { city: string; state: string; country: string; count: number }[];
  /** The proper name of the make searched ("Chevrolet" for "chevy"), or null. */
  make_label?: string | null;
  /** What was typed in the search box, with makes and models spelled properly ("Chevrolet Impala" for "chevy impala"). */
  q_label?: string | null;
  /** Choices for era, year, price and transmission, from the cars listed, each with its count. */
  facets?: SearchFacets;
  help?: SearchHelp;
}
export const placesApi = {
  suggest: (q: string, mode: "rent" | "buy") =>
    apiGet<PlaceSuggestion[]>(`/api/places/${qs({ q, mode })}`),
};
export const searchApi = {
  run: (mode: "rent" | "buy", p: SearchParams) =>
    apiGet<SearchSummary>(`/api/search/${qs({ ...p, mode })}`),
};
