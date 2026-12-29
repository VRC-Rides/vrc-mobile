import type { DamageClaim } from "@/api/vrc";
import { money } from "@/lib/format";

type Words = Pick<DamageClaim, "status" | "capture_amount" | "amount_requested" | "status_text">;

/** One or two words for the heading. A decision that takes nothing is never called approved. */
export function claimWord(c: Words): string {
  if (c.status === "open") return c.status_text || "Open";
  const taken = Number(c.capture_amount ?? 0);
  if (c.status === "rejected" || taken <= 0) return "Rejected";
  return taken >= Number(c.amount_requested) ? "Approved in full" : "Approved in part";
}

/** What was decided, in a sentence. */
export function claimResult(c: Pick<DamageClaim, "status" | "capture_amount" | "amount_requested" | "currency">): string {
  const taken = Number(c.capture_amount ?? 0);
  if (c.status === "open") return "Open";
  if (c.status === "rejected" || taken <= 0) return "Rejected. Nothing is taken from the deposit.";
  if (taken >= Number(c.amount_requested)) return `Approved in full. ${money(String(taken), c.currency)} is taken from the deposit.`;
  return `Approved in part. ${money(String(taken), c.currency)} of ${money(c.amount_requested, c.currency)} is taken from the deposit.`;
}
