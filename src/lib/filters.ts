import { fromParams } from "@/lib/position";

/** The search choices shared by Explore, the Search screen and the filter sheet (passed as one JSON route param). */
export interface Filters {
  mode: "rent" | "buy";
  /** The place searched ("Where"). */
  city: string;
  /** The person's own position (from "Use my location"), used when no place is typed. */
  lat?: string;
  lng?: string;
  /** Distance from the place, always in kilometers (what the API takes). Empty means the default. */
  radius: string;
  /** Buy search: a make or a model, typed by the person. */
  q: string;
  make: string;
  yearMin: string;
  yearMax: string;
  priceMin: string;
  maxPrice: string;
  transmission: string;
  era: string;
  instant: boolean;
  sort: string;
  start: string;
  end: string;
}

export const NO_FILTERS: Filters = {
  mode: "rent",
  city: "",
  radius: "",
  q: "",
  make: "",
  yearMin: "",
  yearMax: "",
  priceMin: "",
  maxPrice: "",
  transmission: "",
  era: "",
  instant: false,
  sort: "",
  start: "",
  end: "",
};

/** The distance used when a place is given and no distance was chosen: 100 mi (161 km), as on the website. */
export const DEFAULT_RADIUS_KM = 161;

/** The default distance in the search's own unit: the 100 mi choice in the US, the 160 km choice in Canada. */
export function defaultRadiusKm(unit: "mi" | "km"): number {
  return unit === "km" ? 160 : DEFAULT_RADIUS_KM;
}

export function parseFilters(raw: string | undefined, mode?: string): Filters {
  let f: Filters = { ...NO_FILTERS };
  if (raw) {
    try {
      f = { ...f, ...(JSON.parse(raw) as Partial<Filters>) };
    } catch {
      // ignore a malformed value and start with no filters
    }
  }
  if (!raw && mode === "buy") f.mode = "buy";
  return f;
}

/** API query for the current choices. Newest first unless another sort is chosen. */
export function filterQuery(f: Filters, myPlace = ""): Record<string, string | undefined> {
  const dated = f.mode === "rent" && f.start && f.end;
  const city = f.city.trim();
  // With no place searched, the remembered one only adds distances (and the Nearest sort); it never narrows the list.
  const here = !city && f.mode === "rent" && f.lat && f.lng ? { lat: f.lat, lng: f.lng } : null;
  const distancesOnly = !city && !here && f.mode === "rent" ? myPlace.trim() : "";
  const nearest = f.mode === "rent" && f.sort === "nearest";
  return {
    near: city || undefined,
    ...fromParams(distancesOnly),
    lat: here?.lat,
    lng: here?.lng,
    radius_km: city || here ? f.radius || String(DEFAULT_RADIUS_KM) : undefined,
    q: f.mode === "buy" ? f.q.trim() || undefined : undefined,
    make: f.make || undefined,
    year_min: f.yearMin || undefined,
    year_max: f.yearMax || undefined,
    price_min: f.priceMin || undefined,
    price_max: f.maxPrice.trim() || undefined,
    transmission: f.transmission || undefined,
    era: f.era || undefined,
    instant_book: f.mode === "rent" && f.instant ? "1" : undefined,
    start_date: dated ? f.start : undefined,
    end_date: dated ? f.end : undefined,
    sort: nearest ? undefined : f.sort === "nearest" ? "newest" : f.sort || "newest",
    ordering: nearest ? "nearest" : undefined,
  };
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "Mar 4" from an ISO day. */
export function shortDay(day: string): string {
  const [, m, d] = day.split("-").map(Number);
  return m && d ? `${MONTHS[m - 1]} ${d}` : "";
}

/** A day for the date boxes: "Mar 4", with the year ("Mar 4, 2027") when it is not this year. */
export function boxDay(day: string, now: Date = new Date()): string {
  const short = shortDay(day);
  const year = Number(day.split("-")[0]);
  return short && year && year !== now.getFullYear() ? `${short}, ${year}` : short;
}

export function shortRange(start: string, end: string): string {
  if (start && end) return `${shortDay(start)} – ${shortDay(end)}`;
  return start ? shortDay(start) : "";
}

/** One line for the search box on Explore: "Boise, Mar 4 – Mar 7, Any make". `makeLabel` is the make's proper name. */
export function filterSummary(f: Filters, makeLabel?: string | null, qLabel?: string | null): string {
  const parts: string[] = [f.city.trim() || (f.lat && f.lng ? "Near me" : "Anywhere")];
  if (f.mode === "rent") {
    parts.push(f.start && f.end ? shortRange(f.start, f.end) : "Any dates");
    parts.push(makeLabel || f.make || "Any make");
  } else {
    parts.push((f.q.trim() && qLabel) || f.q.trim() || makeLabel || f.make || "Any make or model");
    if (f.maxPrice.trim()) parts.push(`Up to $${Number(f.maxPrice).toLocaleString("en-US")}`);
  }
  return parts.join(", ");
}

const cap = (s: string): string => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

export interface Tag {
  key: string;
  label: string;
  /** What to clear when the tag is removed. */
  clear: Partial<Filters>;
}

/** The choices made in the filter sheet or the search box, as removable tags. */
export function activeTags(f: Filters, unit: "mi" | "km" = "mi", makeLabel?: string | null, qLabel?: string | null): Tag[] {
  const tags: Tag[] = [];
  const cur = unit === "km" ? "CA$" : "$";
  if (f.make) tags.push({ key: "make", label: makeLabel || f.make, clear: { make: "" } });
  if (f.mode === "buy" && f.q.trim()) tags.push({ key: "q", label: qLabel || f.q.trim(), clear: { q: "" } });
  if (f.yearMin || f.yearMax) {
    const label = f.yearMin && f.yearMax ? `${f.yearMin} to ${f.yearMax}` : f.yearMin ? `${f.yearMin} or newer` : `${f.yearMax} or older`;
    tags.push({ key: "year", label, clear: { yearMin: "", yearMax: "" } });
  }
  if (f.priceMin || f.maxPrice) {
    const a = Number(f.priceMin).toLocaleString("en-US");
    const b = Number(f.maxPrice).toLocaleString("en-US");
    const label =
      f.priceMin && f.maxPrice ? `${cur}${a} to ${cur}${b}` : f.priceMin ? `${cur}${a} and up` : `Up to ${cur}${b}`;
    tags.push({ key: "price", label, clear: { priceMin: "", maxPrice: "" } });
  }
  if (f.transmission) tags.push({ key: "transmission", label: cap(f.transmission), clear: { transmission: "" } });
  if (f.era) tags.push({ key: "era", label: cap(f.era), clear: { era: "" } });
  if (f.mode === "rent" && f.instant) tags.push({ key: "instant", label: "Instant book", clear: { instant: false } });
  if ((f.city.trim() || (f.lat && f.lng)) && f.radius) {
    tags.push({ key: "radius", label: `Within ${formatRadius(Number(f.radius), unit)}`, clear: { radius: "" } });
  }
  return tags;
}

/** Filters in the sheet (everything except place, dates and sort). */
export function filterCount(f: Filters): number {
  return activeTags(f).filter((t) => t.key !== "q").length;
}

/** Which Filters fields each API query key belongs to, for "Remove the ... filter" buttons. */
const KEY_TO_FIELDS: Record<string, (keyof Filters)[]> = {
  near: ["city", "lat", "lng", "radius"],
  lat: ["lat", "lng", "radius"],
  radius_km: ["radius"],
  city: ["city", "radius"],
  q: ["q"],
  make: ["make"],
  year_min: ["yearMin"],
  year_max: ["yearMax"],
  price_min: ["priceMin"],
  price_max: ["maxPrice"],
  transmission: ["transmission"],
  era: ["era"],
  instant_book: ["instant"],
  start_date: ["start", "end"],
  end_date: ["start", "end"],
};

export function removeKeys(f: Filters, keys: string[]): Filters {
  const next: Filters = { ...f };
  for (const k of keys) {
    for (const field of KEY_TO_FIELDS[k] ?? []) {
      (next as unknown as Record<string, unknown>)[field] = (NO_FILTERS as unknown as Record<string, unknown>)[field];
    }
  }
  return next;
}

/** Name of a filter for "Remove the Manual filter to see 2 cars". */
export function dropLabel(filter: string, f: Filters): string {
  switch (filter) {
    case "transmission":
      return cap(f.transmission) || "Transmission";
    case "make":
      return f.make || "Make";
    case "q":
      return f.q.trim() ? `“${f.q.trim()}”` : "Search words";
    case "era":
      return cap(f.era) || "Era";
    case "instant_book":
    case "instant":
      return "Instant book";
    case "price":
      return "Price";
    case "year":
      return "Year";
    case "dates":
      return "Dates";
    case "where":
      return f.city.trim() || "Near me";
    default:
      return cap(filter);
  }
}

/* ---------- Distance: miles in the US, kilometers in Canada ---------- */
const KM_PER_MILE = 1.609344;

export function formatRadius(km: number, unit: "mi" | "km"): string {
  return unit === "mi" ? `${Math.round(km / KM_PER_MILE)} mi` : `${Math.round(km)} km`;
}

/** Distance choices as { label, km }: 25/50/100/250 mi, or 40/80/160/400 km. */
export function radiusChoices(unit: "mi" | "km"): { label: string; km: number }[] {
  return unit === "mi"
    ? [25, 50, 100, 250].map((n) => ({ label: `${n} mi`, km: Math.round(n * KM_PER_MILE) }))
    : [40, 80, 160, 400].map((n) => ({ label: `${n} km`, km: n }));
}

/** "In Boise" for a car in the searched city (or under 8 km away), else "Vancouver, 121 mi away". Null when no distance is known. */
export function distanceText(
  distanceKm: number | null | undefined,
  carCity: string,
  place: { city: string | null } | null | undefined,
  unit: "mi" | "km" = "mi",
): string | null {
  if (!place) return null;
  const searched = (place.city ?? "").trim();
  if (searched && carCity.trim().toLowerCase() === searched.toLowerCase()) return `In ${carCity}`;
  if (distanceKm == null) return null;
  if (searched && distanceKm < 8) return `In ${searched}`;
  return `${carCity}, ${formatRadius(distanceKm, unit)} away`;
}
