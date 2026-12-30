import type { EraFacet } from "@/api/vrc";

/** Money, date and status formatting. Currency always comes from the API (USD or CAD). */

/** "Jan 1, 2027, 10:00 AM to Jan 3, 2027, 10:00 AM, Mountain time": the time zone said once when both share it. */
export function dateRangeText(pickup: string, ret: string): string {
  const zone = /, ([^,]+ time)$/.exec(ret)?.[1];
  const from = zone && pickup.endsWith(`, ${zone}`) ? pickup.slice(0, -`, ${zone}`.length) : pickup;
  return `${from} to ${ret}`;
}

export function money(amount: string | number | null | undefined, currency = "USD"): string {
  const value = Number(amount ?? 0);
  const formatted = new Intl.NumberFormat(currency === "CAD" ? "en-CA" : "en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: value % 1 === 0 ? 0 : 2,
  }).format(value);
  // Make CAD and USD unambiguous ("CA$" / "US$").
  return currency === "CAD" && !formatted.includes("CA") ? `CA${formatted}` : formatted;
}

/** Date in the car's own time zone (pickup/return are local to the car). */
export function localDate(
  iso: string | null | undefined,
  timeZone?: string,
  withTime = false,
): string {
  if (!iso) return "";
  // In the car's zone the time reads "10:00 AM, Mountain time" (plain words, never "MST" or "America/Boise").
  const plainZone = withTime && !!timeZone;
  const text = new Intl.DateTimeFormat("en-US", {
    timeZone: timeZone || undefined,
    month: "short",
    day: "numeric",
    year: "numeric",
    ...(withTime ? { hour: "numeric", minute: "2-digit", ...(plainZone ? {} : { timeZoneName: "short" as const }) } : {}),
  }).format(new Date(iso));
  return plainZone ? `${text}, ${zoneName(timeZone)}` : text;
}

const ZONES: Record<string, string> = {
  // Pacific
  "America/Los_Angeles": "Pacific time",
  "America/Vancouver": "Pacific time",
  "America/Tijuana": "Pacific time",
  // Mountain (Arizona and Boise are Mountain too)
  "America/Denver": "Mountain time",
  "America/Boise": "Mountain time",
  "America/Phoenix": "Mountain time",
  "America/Edmonton": "Mountain time",
  "America/Yellowknife": "Mountain time",
  "America/Cambridge_Bay": "Mountain time",
  "America/Inuvik": "Mountain time",
  "America/Creston": "Mountain time",
  "America/Dawson_Creek": "Mountain time",
  "America/Fort_Nelson": "Mountain time",
  "America/Whitehorse": "Mountain time",
  "America/Dawson": "Mountain time",
  // Central
  "America/Chicago": "Central time",
  "America/Winnipeg": "Central time",
  "America/Regina": "Central time",
  "America/Swift_Current": "Central time",
  "America/Menominee": "Central time",
  "America/Rainy_River": "Central time",
  "America/Rankin_Inlet": "Central time",
  "America/Resolute": "Central time",
  "America/Matamoros": "Central time",
  "America/Mexico_City": "Central time",
  "America/North_Dakota/Center": "Central time",
  "America/North_Dakota/New_Salem": "Central time",
  "America/North_Dakota/Beulah": "Central time",
  "America/Indiana/Knox": "Central time",
  "America/Indiana/Tell_City": "Central time",
  // Eastern
  "America/New_York": "Eastern time",
  "America/Toronto": "Eastern time",
  "America/Detroit": "Eastern time",
  "America/Nassau": "Eastern time",
  "America/Iqaluit": "Eastern time",
  "America/Nipigon": "Eastern time",
  "America/Thunder_Bay": "Eastern time",
  "America/Pangnirtung": "Eastern time",
  "America/Atikokan": "Eastern time",
  "America/Indiana/Indianapolis": "Eastern time",
  "America/Indiana/Marengo": "Eastern time",
  "America/Indiana/Petersburg": "Eastern time",
  "America/Indiana/Vevay": "Eastern time",
  "America/Indiana/Vincennes": "Eastern time",
  "America/Indiana/Winamac": "Eastern time",
  "America/Kentucky/Louisville": "Eastern time",
  "America/Kentucky/Monticello": "Eastern time",
  // Atlantic
  "America/Halifax": "Atlantic time",
  "America/Moncton": "Atlantic time",
  "America/Glace_Bay": "Atlantic time",
  "America/Goose_Bay": "Atlantic time",
  "America/Thule": "Atlantic time",
  "America/Puerto_Rico": "Atlantic time",
  "Atlantic/Bermuda": "Atlantic time",
  // Newfoundland
  "America/St_Johns": "Newfoundland time",
  // Alaska
  "America/Anchorage": "Alaska time",
  "America/Juneau": "Alaska time",
  "America/Sitka": "Alaska time",
  "America/Yakutat": "Alaska time",
  "America/Nome": "Alaska time",
  "America/Metlakatla": "Alaska time",
  // Hawaii
  "Pacific/Honolulu": "Hawaii time",
  "America/Adak": "Hawaii-Aleutian time",
};

/** "America/Los_Angeles" as "Pacific time". An unknown zone is shown as its city ("Oslo time"). */
export function zoneName(zone: string | null | undefined): string {
  if (!zone) return "";
  const known = ZONES[zone];
  if (known) return known;
  const city = (zone.split("/").pop() ?? zone).replace(/_/g, " ");
  return `${city} time`;
}

/** "4.5 from 12 reviews", "5.0 from 1 review". */
export function reviewsLine(rating: number, count: number): string {
  return `${rating.toFixed(1)} from ${count} ${count === 1 ? "review" : "reviews"}`;
}

/** A calendar day (YYYY-MM-DD) as "Dec 30, 2026", the same style as every other date in the app. */
export function dayLabel(day: string): string {
  return new Date(`${day}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
}

export function isoDay(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function addDays(day: string, n: number): string {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return isoDay(d);
}

/** What a booking's badge says to the person looking at it: an owner is asked to answer, not told to wait. */
export function bookingBadgeLabel(b: { status: string; viewer_role?: string | null; can_accept?: boolean }): string | undefined {
  if (b.viewer_role !== "owner") return undefined;
  return b.status === "requested" || (b.status === "held" && b.can_accept) ? "Needs your answer" : undefined;
}

const AWAITING: Record<string, string> = {
  owner: "the owner",
  license: "your driver's license check",
  insurance: "your insurance check",
};

/** "Card held, waiting for approval: the owner and your driver's license check." Empty when nothing is waited for. */
export function heldText(b: { status: string; awaiting?: string[] }, forOwner = false): string {
  if (b.status !== "held") return "";
  const items = (b.awaiting ?? []).map((a) => (forOwner && a === "owner" ? "you" : AWAITING[a] ?? a));
  if (!items.length) return "Card held, waiting for approval.";
  const list = items.length > 1 ? `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}` : items[0];
  return `Card held, waiting for approval: ${list}.`;
}

/** "18:05" for a number of seconds, or "" when over. */
export function clock(seconds: number): string {
  if (seconds <= 0) return "0:00";
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export const BOOKING_STATUS: Record<
  string,
  { label: string; tone: "default" | "success" | "warning" | "danger" }
> = {
  requested: { label: "Waiting for owner", tone: "warning" },
  awaiting_payment: { label: "Awaiting payment", tone: "warning" },
  held: { label: "Card held", tone: "warning" },
  confirmed: { label: "Confirmed", tone: "success" },
  in_progress: { label: "On trip", tone: "success" },
  completed: { label: "Completed", tone: "default" },
  cancelled: { label: "Canceled", tone: "danger" },
  expired: { label: "Expired", tone: "danger" },
  declined: { label: "Declined", tone: "danger" },
  created: { label: "Awaiting payment", tone: "warning" },
  // listings and offers
  draft: { label: "Draft", tone: "default" },
  active: { label: "Active", tone: "success" },
  under_offer: { label: "Under offer", tone: "warning" },
  sold: { label: "Sold", tone: "default" },
  withdrawn: { label: "Withdrawn", tone: "danger" },
  pending: { label: "Pending", tone: "warning" },
  countered: { label: "Countered", tone: "default" },
  accepted: { label: "Accepted", tone: "success" },
  approved: { label: "Approved", tone: "success" },
  verified: { label: "Verified", tone: "success" },
  submitted: { label: "Submitted", tone: "warning" },
  rejected: { label: "Not approved", tone: "danger" },
  open: { label: "Open", tone: "warning" },
  resolved: { label: "Resolved", tone: "success" },
  dismissed: { label: "Dismissed", tone: "default" },
  // payments
  succeeded: { label: "Paid", tone: "success" },
  refunded: { label: "Refunded", tone: "default" },
  partially_refunded: { label: "Partly refunded", tone: "default" },
  failed: { label: "Failed", tone: "danger" },
  canceled: { label: "Canceled", tone: "default" },
};

/**
 * The eras, as the backend defines them (vrcrides/geo.py ERAS). Search results come with the same
 * list and counts; this copy is only the fallback while they load.
 */
export const ERAS: EraFacet[] = [
  { code: "vintage", label: "Vintage", years: "Before 1946", year_min: null, year_max: 1945 },
  { code: "classic", label: "Classic", years: "1946 to 1979", year_min: 1946, year_max: 1979 },
  { code: "retro", label: "Retro", years: "1980 to 2000", year_min: 1980, year_max: 2000 },
  { code: "modern", label: "Modern", years: "2001 and newer", year_min: 2001, year_max: null },
];

export const POLICY_TEXT: Record<string, string> = {
  flexible: "Flexible: full refund until 24 hours before pickup, then 50%. No refund after pickup.",
  strict:
    "Strict: full refund until 7 days before pickup, 50% until 48 hours before, then no refund. No refund after pickup.",
};

export function distanceLabel(unit: string): string {
  return unit === "km" ? "km" : "miles";
}

const REGIONS: Record<string, string> = {
  AL: "Alabama", AK: "Alaska", AZ: "Arizona", AR: "Arkansas", CA: "California", CO: "Colorado", CT: "Connecticut",
  DE: "Delaware", DC: "District of Columbia", FL: "Florida", GA: "Georgia", HI: "Hawaii", ID: "Idaho", IL: "Illinois",
  IN: "Indiana", IA: "Iowa", KS: "Kansas", KY: "Kentucky", LA: "Louisiana", ME: "Maine", MD: "Maryland",
  MA: "Massachusetts", MI: "Michigan", MN: "Minnesota", MS: "Mississippi", MO: "Missouri", MT: "Montana",
  NE: "Nebraska", NV: "Nevada", NH: "New Hampshire", NJ: "New Jersey", NM: "New Mexico", NY: "New York",
  NC: "North Carolina", ND: "North Dakota", OH: "Ohio", OK: "Oklahoma", OR: "Oregon", PA: "Pennsylvania",
  RI: "Rhode Island", SC: "South Carolina", SD: "South Dakota", TN: "Tennessee", TX: "Texas", UT: "Utah",
  VT: "Vermont", VA: "Virginia", WA: "Washington", WV: "West Virginia", WI: "Wisconsin", WY: "Wyoming",
};
const PROVINCES: Record<string, string> = {
  AB: "Alberta", BC: "British Columbia", MB: "Manitoba", NB: "New Brunswick", NL: "Newfoundland and Labrador",
  NS: "Nova Scotia", NT: "Northwest Territories", NU: "Nunavut", ON: "Ontario", PE: "Prince Edward Island",
  QC: "Quebec", SK: "Saskatchewan", YT: "Yukon",
};

/** "CA" in the US is California, "ON" in Canada is Ontario. Anything else comes back unchanged. */
export function regionName(code: string | null | undefined, country?: string | null): string {
  const c = (code ?? "").trim();
  const key = c.toUpperCase();
  const table = country === "CA" ? PROVINCES : country === "US" ? REGIONS : { ...REGIONS, ...PROVINCES };
  return table[key] ?? c;
}

/** "San Diego, California": city and the full state or province name. */
export function cityRegion(city: string, state: string, country?: string | null): string {
  return [city, regionName(state, country)].filter(Boolean).join(", ");
}

/** "1 seat", "4 seats"; empty when unknown. */
export function seatsLabel(seats: number | null | undefined): string {
  if (!seats) return "";
  return `${seats} ${seats === 1 ? "seat" : "seats"}`;
}

interface Timed {
  start_at: string;
  end_at: string;
  timezone: string;
  pickup_text?: string;
  return_text?: string;
}

/** "Mar 8, 2026, 10:00 AM, Mountain time": the server's own text, or the same built here. */
export function pickupLabel(b: Timed): string {
  return b.pickup_text || localDate(b.start_at, b.timezone, true);
}
export function returnLabel(b: Timed): string {
  return b.return_text || localDate(b.end_at, b.timezone, true);
}

/** A document check in plain words. The API says "approved" or "verified" for the same thing. */
export function documentStatusWord(s: string | null | undefined): string {
  switch ((s ?? "").toLowerCase()) {
    case "approved":
    case "verified":
      return "Approved";
    case "pending":
    case "submitted":
      return "Being checked";
    case "rejected":
      return "Not approved, please send it again";
    default:
      return s ? s.charAt(0).toUpperCase() + s.slice(1).replace(/_/g, " ") : "";
  }
}

/** The pickup place as one line. The newer API sends `address`; the older one the parts. */
export function pickupAddress(p: {
  address?: string;
  address_line?: string;
  city?: string;
  state?: string;
  postal_code?: string;
}): string {
  if (p.address) return p.address;
  return [p.address_line, p.city, [regionName(p.state), p.postal_code].filter(Boolean).join(" ")].filter(Boolean).join(", ");
}

/** "Hillcrest, San Diego" when the car has a neighborhood (no state), else "San Diego, California". */
export function localityText(c: { neighborhood?: string | null; city: string; state: string; country?: string | null }): string {
  const hood = (c.neighborhood ?? "").trim();
  return hood ? [hood, c.city].filter(Boolean).join(", ") : cityRegion(c.city, c.state, c.country);
}

export const INSTANT_BOOK_TEXT = "Instant booking: no owner approval. Your card is charged when you book, or once your driver's license is checked.";
export const REQUEST_BOOK_TEXT = "We hold the total on your card when you book. You are charged only when the owner approves.";

/** What happens to the card. The API's own words (`hold_text`) win; otherwise the fixed words for the car's booking kind. */
export function holdLine(instant: boolean, holdText?: string | null): string {
  return holdText?.trim() || (instant ? INSTANT_BOOK_TEXT : REQUEST_BOOK_TEXT);
}

/** "$300.00 deposit held on your card", or empty when there is none. */
export function depositLine(amount: string | number | null | undefined, currency: string): string {
  return Number(amount) > 0 ? `${money(amount as string, currency)} deposit held on your card` : "";
}

/**
 * A distance written in the one unit of the car's own country (US miles, Canada km), so a car page never mixes
 * both. A value stored in the other unit is converted.
 */
export function carDistance(car: { country?: string | null; distance_unit?: string | null }, value: number): string {
  const unit = car.country === "CA" ? "km" : "mi";
  const stored = car.distance_unit === "km" ? "km" : "mi";
  const n = stored === unit ? value : stored === "mi" ? value * 1.609344 : value / 1.609344;
  return `${Math.round(n).toLocaleString("en-US")} ${unit}`;
}

/**
 * The one way every deadline reads: the car's local time with the zone named, "Dec 30, 2026, 9:13 AM, Pacific time".
 * The server's own wording wins; without a zone the phone's zone is named, never left out.
 */
export function deadlineText(iso: string | null | undefined, timeZone?: string | null, serverText?: string | null): string {
  if (serverText) return serverText;
  if (!iso) return "";
  if (timeZone) return localDate(iso, timeZone, true);
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit", timeZoneName: "short" })
    .format(new Date(iso))
    .replace(" at ", ", ");
}

/** Offers waiting for an answer first (soonest deadline first), then the closed ones, newest first. */
export function offersWaitingFirst<T extends { status: string; expires_at: string; created_at?: string }>(offers: readonly T[]): T[] {
  return [...offers].sort((a, b) => {
    const wa = a.status === "pending";
    const wb = b.status === "pending";
    if (wa !== wb) return wa ? -1 : 1;
    return wa ? a.expires_at.localeCompare(b.expires_at) : (b.created_at ?? "").localeCompare(a.created_at ?? "");
  });
}

/**
 * "12 miles from you" or "19 km from you" in the one unit of the car's own country, worked out from the
 * kilometres the API sends. The API words it for the visitor's country, which would put km beside the car's miles.
 */
export function distanceFromYou(car: { country?: string | null; distance_km?: number | null; distance_text?: string | null }): string | null {
  if (car.distance_km == null || !Number.isFinite(Number(car.distance_km))) return car.distance_text ?? null;
  const km = Number(car.distance_km);
  const suffix = /\bfrom this car\b/i.test(car.distance_text ?? "") ? "from this car" : "from you";
  if (car.country === "CA") return `${Math.max(1, Math.round(km)).toLocaleString("en-US")} km ${suffix}`;
  const n = Math.max(1, Math.round(km * 0.621371));
  return `${n.toLocaleString("en-US")} ${n === 1 ? "mile" : "miles"} ${suffix}`;
}
