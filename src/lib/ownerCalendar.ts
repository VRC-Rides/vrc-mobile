import type { CalendarEntry } from "@/api/vrc";
import { addDays } from "@/lib/format";

export type DayKind = "booking" | "blocked";

/** Day (YYYY-MM-DD) to what happens that day for one car. A booking wins over a block on the same day. */
export function dayMap(entries: CalendarEntry[], carId: number): Record<string, CalendarEntry> {
  const out: Record<string, CalendarEntry> = {};
  for (const e of entries) {
    if (e.vehicle_id !== carId) continue;
    for (let d = e.start_date; d <= e.end_date; d = addDays(d, 1)) {
      const had = out[d];
      if (!had || (e.kind === "booking" && had.kind !== "booking")) out[d] = e;
    }
  }
  return out;
}

/** The kinds that really appear, so the key lists only those. */
export function kindsPresent(entries: CalendarEntry[], carId: number): DayKind[] {
  const kinds = new Set(entries.filter((e) => e.vehicle_id === carId).map((e) => e.kind));
  return (["booking", "blocked"] as DayKind[]).filter((k) => kinds.has(k));
}

export const ENTRY_STATUS: Record<string, string> = {
  requested: "Waiting for your answer",
  awaiting_payment: "Waiting for payment",
  confirmed: "Confirmed",
  in_progress: "On trip",
};

/** First and last day of a month, plus the weeks to draw (null pads the first week). */
export function monthGrid(year: number, month: number): { first: string; last: string; cells: (string | null)[] } {
  const pad = (n: number): string => String(n).padStart(2, "0");
  const first = `${year}-${pad(month + 1)}-01`;
  const days = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const last = `${year}-${pad(month + 1)}-${pad(days)}`;
  const lead = new Date(Date.UTC(year, month, 1)).getUTCDay();
  const cells: (string | null)[] = Array.from({ length: lead }, () => null);
  for (let d = 1; d <= days; d++) cells.push(`${year}-${pad(month + 1)}-${pad(d)}`);
  return { first, last, cells };
}
