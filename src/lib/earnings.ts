import type { Payment, PayoutState } from "@/api/vrc";
import { money } from "@/lib/format";

export const PAYOUT_FILTERS: { value: PayoutState | ""; label: string }[] = [
  { value: "", label: "All" },
  { value: "upcoming", label: "Upcoming" },
  { value: "on_hold", label: "On hold" },
  { value: "paid", label: "Paid" },
  { value: "none", label: "No payout" },
];

const STATE_WORD: Record<PayoutState, string> = {
  upcoming: "Upcoming",
  on_hold: "On hold",
  paid: "Paid",
  none: "No payout",
};

/** The words for one payment's payout. A released hold or a payment never charged is never shown as a charge. */
export function payoutWords(p: Pick<Payment, "status" | "currency" | "payout">): { state: string; amount: string; detail: string; charged: string } {
  const v = p.payout;
  if (!v) return { state: "", amount: "", detail: "", charged: "" };
  const wasCharged = Number(v.charged) > 0 && !["canceled", "authorized", "pending", "failed"].includes(String(p.status));
  return {
    state: STATE_WORD[v.state],
    amount: v.state === "none" ? "No payout" : money(v.amount, p.currency),
    detail: v.text,
    charged: wasCharged ? `Renter charged ${money(v.charged, p.currency)}` : "",
  };
}
