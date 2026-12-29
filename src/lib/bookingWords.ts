import type { Booking, RenterProfile } from "@/api/vrc";
import { endedText } from "@/lib/tripStages";
import { NO_FILTERS, type Filters } from "@/lib/filters";

export const ACCEPT_TEXT = "Accepting charges the renter's card now if their documents are approved.";

/** A booking that ended (declined, canceled, expired): the API's own sentence, else the app's. Empty while it is going. */
export function outcomeText(b: Pick<Booking, "status" | "outcome_text" | "cancelled_by" | "viewer_role" | "refund_amount" | "currency">): string {
  if (b.outcome_text) return b.outcome_text;
  return endedText(b);
}

/** Money lines that mean "due": hidden once the booking has ended. */
export function showsDueMoney(b: Pick<Booking, "money_state" | "status">): boolean {
  if (b.money_state) return b.money_state !== "ended";
  return !["declined", "cancelled", "expired"].includes(b.status);
}

/** "Please answer by Dec 30, 2026, 10:00 AM, Mountain time": the deadline with its time zone. Empty when none. */
export function deadlineLine(b: Pick<Booking, "status" | "viewer_role" | "expires_text">): string {
  if (!b.expires_text) return "";
  if (b.status === "requested" || b.status === "held") return `${b.viewer_role === "owner" ? "Please answer by" : "The owner must answer by"} ${b.expires_text}`;
  if (b.status === "awaiting_payment" || b.status === "created") return `${b.viewer_role === "owner" ? "The renter must pay by" : "Pay by"} ${b.expires_text}`;
  return "";
}

/** What the owner may know about the renter before answering. */
export function profileLines(p: RenterProfile): string[] {
  const trips = p.past_trips === 1 ? "1 past trip" : `${p.past_trips} past trips`;
  const rating = p.rating !== null && p.reviews > 0 ? `${p.rating.toFixed(1)} from ${p.reviews} ${p.reviews === 1 ? "review" : "reviews"}` : "No reviews yet";
  return [p.license_approved ? "Driver's license approved" : "Driver's license not approved yet", trips, rating, `Member since ${p.member_since}`];
}

const DECLINED_LIKE = new Set(["declined", "expired"]);

/** After a decline (or a request that ran out), the search for other free cars with the same dates. */
export function otherCarsFilters(b: Pick<Booking, "status" | "viewer_role" | "start_at" | "end_at" | "timezone" | "city">): Filters | null {
  if (b.viewer_role !== "renter" || !DECLINED_LIKE.has(b.status)) return null;
  const day = (iso: string): string => new Intl.DateTimeFormat("en-CA", { timeZone: b.timezone || undefined, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(iso));
  return { ...NO_FILTERS, city: b.city, start: day(b.start_at), end: day(b.end_at) };
}
