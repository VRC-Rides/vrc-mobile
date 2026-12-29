import type { Availability, BusyRange, PickupHours } from "@/api/vrc";

/** The owner's default pickup and return hours. */
export const DEFAULT_HOURS: PickupHours = { start: "09:00", end: "18:00" };
export const STEP_MINUTES = 15;

const toMinutes = (hhmm: string): number => {
  const [h = 0, m = 0] = hhmm.split(":").map(Number);
  return h * 60 + m;
};
const fromMinutes = (n: number): string =>
  `${String(Math.floor(n / 60)).padStart(2, "0")}:${String(n % 60).padStart(2, "0")}`;

/** "09:00" as "9:00 AM". */
export function timeLabel(hhmm: string): string {
  const [h = 0, m = 0] = hhmm.split(":").map(Number);
  return `${h % 12 === 0 ? 12 : h % 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}

/** Every 15 minutes from the opening to the closing hour, both included. */
export function timeSlots(hours: PickupHours = DEFAULT_HOURS): string[] {
  const out: string[] = [];
  for (
    let m = toMinutes(hours.start);
    m <= toMinutes(hours.end);
    m += STEP_MINUTES
  )
    out.push(fromMinutes(m));
  return out;
}

/** A busy stretch as local wall-clock keys ("2027-06-03T08:00"). The ISO offset already is the car's local offset. */
export function busyKeys(
  busy: Availability["busy"],
): { from: string; to: string }[] {
  return busy.map((b) => ({
    from: b.start.slice(0, 16),
    to: b.end.slice(0, 16),
  }));
}

const key = (day: string, time: string): string => `${day}T${time}`;

/** True when the moment falls inside a busy stretch (the end of a stretch is free again). */
export function momentTaken(
  day: string,
  time: string,
  busy: { from: string; to: string }[],
): boolean {
  const k = key(day, time);
  return busy.some((b) => b.from <= k && k < b.to);
}

/** True when a trip from one moment to another overlaps a busy stretch. */
export function tripTaken(
  startDay: string,
  startTime: string,
  endDay: string,
  endTime: string,
  busy: { from: string; to: string }[],
): boolean {
  const a = key(startDay, startTime);
  const b = key(endDay, endTime);
  return busy.some((x) => x.from < b && a < x.to);
}

/** Pickup times on a day that are free. */
export function pickupChoices(
  day: string,
  hours: PickupHours | undefined,
  busy: { from: string; to: string }[],
): string[] {
  return timeSlots(hours).filter((t) => !momentTaken(day, t, busy));
}

/** Return times on the return day that are free and keep the whole trip clear of other trips, after the pickup. */
export function returnChoices(
  startDay: string,
  startTime: string,
  endDay: string,
  hours: PickupHours | undefined,
  busy: { from: string; to: string }[],
): string[] {
  return timeSlots(hours).filter(
    (t) =>
      key(endDay, t) > key(startDay, startTime) &&
      !momentTaken(endDay, t, busy) &&
      !tripTaken(startDay, startTime, endDay, t, busy),
  );
}

/** The first free pickup time that day, or the opening hour when nothing else is known. */
export function firstFree(
  day: string,
  hours: PickupHours | undefined,
  busy: { from: string; to: string }[],
): string {
  return pickupChoices(day, hours, busy)[0] ?? (hours ?? DEFAULT_HOURS).start;
}

/** The days the calendar must not offer: no pickup or return is possible. */
export function takenDays(days: Availability["days"] | undefined): BusyRange[] {
  return (
    Object.entries(days ?? {})
      .filter(([, v]) => v === "taken" || v === "closed")
      // A day whose pickup hours are over is not offered, but it is not booked either.
      .map(([d, v]) => ({
        start_date: d,
        end_date: d,
        kind: v === "closed" ? ("blocked" as const) : ("booked" as const),
      }))
  );
}

/** Each started 24 hours counts as one day. */
export const DAY_RULE = "Each started 24 hours counts as one day.";

/** Today's date and clock in a time zone (the car's own), "2027-06-03" and "14:07". Falls back to this device. */
export function nowIn(timeZone?: string | null, at: Date = new Date()): { date: string; time: string } {
  let parts: Intl.DateTimeFormatPart[];
  try {
    parts = new Intl.DateTimeFormat("en-US", {
      timeZone: timeZone || undefined,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).formatToParts(at);
  } catch {
    parts = new Intl.DateTimeFormat("en-US", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).formatToParts(at);
  }
  const get = (t: string): string => parts.find((p) => p.type === t)?.value ?? "00";
  const hour = get("hour") === "24" ? "00" : get("hour");
  return { date: `${get("year")}-${get("month")}-${get("day")}`, time: `${hour}:${get("minute")}` };
}

/**
 * Times that have not passed yet on that day: none for an earlier day, only later ones for today (in the car's
 * zone), all of them for a later day or when no day is chosen.
 */
export function notPast(slots: string[], date: string, now: { date: string; time: string }): string[] {
  if (!date || date > now.date) return slots;
  if (date < now.date) return [];
  return slots.filter((t) => t > now.time);
}
