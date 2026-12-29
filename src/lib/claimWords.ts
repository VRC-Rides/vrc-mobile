import type { BookingMoney, ClaimTransferStatus, DamageClaim } from "@/api/vrc";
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

/** Where the owner's claim money is. An empty state falls back to the server's own text. */
export function claimTransferWords(status: ClaimTransferStatus | undefined, text = ""): string {
  if (status === "sent") return "sent to your Stripe account";
  if (status === "pending" || status === "processing") return "being sent to your Stripe account";
  if (status === "failed") return "not sent yet, our team is retrying";
  return text;
}

/** The extra line under a decided claim that took money, for each side. */
export function claimMoneyLine(c: DamageClaim, role: string | null | undefined): string {
  const taken = Number(c.capture_amount ?? 0);
  if (c.status !== "approved" || taken <= 0) return "";
  const amount = money(String(taken), c.currency);
  if (role === "renter") return `${amount} was taken from your deposit; the rest of the hold is released.`;
  if (role === "owner") {
    const where = claimTransferWords(c.transfer_status, c.transfer_text);
    return `${amount} for you, on top of the trip payout${where ? `: ${where}` : ""}`;
  }
  return "";
}

/** The claim row in the owner's trip money box; nothing when nothing was taken. */
export function ownerClaimRow(c: Pick<NonNullable<BookingMoney["claim"]>, "taken" | "currency" | "transfer_status"> | null | undefined): { label: string; value: string } | null {
  if (!c || !(Number(c.taken) > 0)) return null;
  const how = c.transfer_status === "sent" ? "sent" : c.transfer_status === "failed" ? "not sent yet, retrying" : c.transfer_status ? "being sent" : "";
  return { label: how ? `Damage claim, ${how}` : "Damage claim", value: money(c.taken, c.currency) };
}
