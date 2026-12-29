import type { Booking } from "@/api/vrc";
import { money, pickupLabel, returnLabel } from "@/lib/format";

export interface Stage {
  label: string;
  state: "done" | "current" | "todo";
}

const FULL = ["Requested", "Accepted", "Payment", "Pickup", "On trip", "Returned", "Closed"];
// New bookings give the card first (held), then wait for approval, so the first steps read differently.
const HELD = ["Card", "Approval", "Pickup", "On trip", "Returned", "Closed"];

/** Where the trip is, from request to return. Instant bookings skip the two request steps. */
export function tripStages(b: Pick<Booking, "status" | "instant_book"> & { approved_by?: Booking["approved_by"]; viewer_role?: Booking["viewer_role"]; awaiting?: string[] }): Stage[] {
  // While the owner has not answered, the step says so: "Waiting for owner" (the owner reads "Your answer").
  const waiting = b.viewer_role === "owner" ? "Your answer" : "Waiting for owner";
  if (b.status === "held") {
    const owner = !b.awaiting || b.awaiting.includes("owner");
    return HELD.map((label, i) => ({ label: i === 1 && owner ? waiting : label, state: i === 0 ? "done" : i === 1 ? "current" : "todo" }));
  }
  // An instant booking is not approved by an owner, so it has no Requested and Accepted steps.
  const skip = b.instant_book || b.approved_by === "instant" ? 2 : 0;
  const labels = FULL.slice(skip);
  let at: number;
  switch (b.status) {
    case "requested":
      at = 0;
      break;
    case "awaiting_payment":
    case "created":
      // Now: Payment. It reads done only once the booking is confirmed.
      at = 2;
      break;
    case "confirmed":
      // Payment is done; the next step is Pickup, before and after pickup time (the website says the same).
      at = 3;
      break;
    case "in_progress":
      at = 4;
      break;
    case "completed":
      at = 6;
      break;
    default:
      return [];
  }
  const cur = Math.max(0, at - skip);
  return labels.map((label, i) => ({
    label: b.status === "requested" && i === 0 ? waiting : label,
    state: b.status === "completed" || i < cur ? "done" : i === cur ? "current" : "todo",
  }));
}

/** A confirmed trip whose pickup check has not opened: Pickup is what comes next, not what is happening now. */
export function nextNotNow(b: Pick<Booking, "status" | "trip_steps">): boolean {
  return b.status === "confirmed" && !b.trip_steps?.pickup?.open;
}

/** Plain words for a trip that did not go ahead. Empty when it is still going. */
export function endedText(
  b: Pick<Booking, "status" | "cancelled_by" | "viewer_role"> & { refund_amount?: string | null; currency?: string },
): string {
  if (b.status === "declined") return b.viewer_role === "owner" ? "You declined this request." : "The owner declined this request.";
  if (b.status === "expired") return "This request ran out of time and was closed.";
  if (b.status === "cancelled") {
    const by = b.cancelled_by;
    const who =
      by === "owner"
        ? b.viewer_role === "owner" ? "You canceled this trip." : "The owner canceled this trip."
        : by === "renter"
          ? b.viewer_role === "renter" ? "You canceled this trip." : "The renter canceled this trip."
          : "This trip was canceled.";
    // The renter sees what comes back, in the cancellation email's words.
    if (b.viewer_role === "owner" || b.refund_amount == null) return who;
    return Number(b.refund_amount) > 0
      ? `${who} Refund: ${money(b.refund_amount, b.currency)} to your original payment method. It may take a few business days to appear on your statement.`
      : `${who} No refund applies under the cancellation policy for this booking.`;
  }
  return "";
}

export type NextKind = "pay" | "answer" | "none";

/** What the viewer does next, in one sentence, and whether a button belongs with it. */
export function nextStep(b: Booking, otherFirst: string, now: Date = new Date()): { text: string; kind: NextKind } {
  const owner = b.viewer_role === "owner";
  const pick = pickupLabel(b);
  const ret = returnLabel(b);
  const who = otherFirst || (owner ? "The renter" : "The owner");
  const whoMid = otherFirst || (owner ? "the renter" : "the owner");
  switch (b.status) {
    case "requested":
      return owner
        ? { text: `Answer this request. ${who} is waiting.`, kind: "answer" }
        : { text: `Waiting for ${whoMid} to answer. You pay only after they accept.`, kind: "none" };
    case "held":
      if (owner) {
        return b.can_accept
          ? { text: `Answer this request. ${who} is waiting. Their card is held, not charged.`, kind: "answer" }
          : { text: `${who}'s card is held. Waiting for their license or insurance to be checked.`, kind: "none" };
      }
      return {
        text: b.instant_book || b.approved_by === "instant"
          ? "Your card is held until your driver's license is checked, then it is charged."
          : "Your card is held, not charged. It is charged only when the owner approves and everything is checked.",
        kind: "none",
      };
    case "awaiting_payment":
    case "created":
      return owner
        ? { text: `Waiting for ${whoMid} to pay. Nothing to do yet.`, kind: "none" }
        : b.can_pay
          ? { text: `${b.approved_by === "owner" ? "The owner approved. " : ""}Pay to confirm the trip.`, kind: "pay" }
          : { text: "Finish the items below, then pay to confirm.", kind: "none" };
    case "confirmed":
      return new Date(b.start_at).getTime() <= now.getTime()
        ? { text: owner ? "Pickup time has come. Check in when you hand over the car." : "Pickup time has come. Check in when you collect the car.", kind: "none" }
        : { text: `Pickup is ${pick}.${owner ? "" : b.pickup?.address || b.pickup?.address_line ? " The pickup address and notes are below." : " The pickup address is below once it is shared."}`, kind: "none" };
    case "in_progress":
      return { text: `On trip. Return is ${ret}. Check out when the car is back.`, kind: "none" };
    case "completed":
      return { text: "", kind: "none" };
    default:
      return { text: "", kind: "none" };
  }
}

const ENDED = new Set(["cancelled", "declined", "expired", "completed"]);

/** Trips still going (waiting, to pay, booked, on the road) first; ended ones after. Otherwise the order given. */
export function liveFirst<T extends Pick<Booking, "status">>(list: T[]): T[] {
  return [...list.filter((b) => !ENDED.has(b.status)), ...list.filter((b) => ENDED.has(b.status))];
}

/** The next trips for the home screen: still going or coming, soonest first. Finished, canceled, declined and expired ones never show. */
export function nextTrips<T extends Pick<Booking, "status" | "start_at">>(list: T[], limit = 3): T[] {
  return list
    .filter((b) => !ENDED.has(b.status))
    .sort((a, b) => new Date(a.start_at).getTime() - new Date(b.start_at).getTime())
    .slice(0, limit);
}

export type TripGroup = "action" | "upcoming" | "past";

/**
 * Where a trip sits in the Trips list. Needs action: an owner's request to answer, a renter's payment, a trip
 * whose pickup time has come or that is on the road. Past: finished, canceled, declined or expired.
 */
export function tripGroup(b: Pick<Booking, "status" | "viewer_role" | "can_pay" | "start_at" | "can_accept">, now: Date = new Date()): TripGroup {
  if (ENDED.has(b.status)) return "past";
  const owner = b.viewer_role === "owner";
  if (b.status === "requested") return owner ? "action" : "upcoming";
  if (b.status === "held") return owner && b.can_accept ? "action" : "upcoming";
  if (b.status === "awaiting_payment" || b.status === "created") return !owner && b.can_pay ? "action" : "upcoming";
  if (b.status === "in_progress") return "action";
  if (b.status === "confirmed" && new Date(b.start_at).getTime() <= now.getTime()) return "action";
  return "upcoming";
}

/** Rows in order for the Trips list: sections with their trips, empty sections left out. */
export function tripSections<T extends Pick<Booking, "status" | "viewer_role" | "can_pay" | "start_at" | "can_accept">>(
  list: T[],
  now: Date = new Date(),
): { key: TripGroup; title: string; data: T[] }[] {
  const titles: Record<TripGroup, string> = { action: "Needs your action", upcoming: "Upcoming", past: "Past" };
  const byStart = (a: T, b: T): number => new Date(a.start_at).getTime() - new Date(b.start_at).getTime();
  return (["action", "upcoming", "past"] as TripGroup[])
    .map((key) => {
      const data = list.filter((b) => tripGroup(b, now) === key).sort(byStart);
      return { key, title: titles[key], data: key === "past" ? data.reverse() : data };
    })
    .filter((s) => s.data.length > 0);
}
