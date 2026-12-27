import type { SavedSearch } from "@/api/vrc";
import { boxDay, DEFAULT_RADIUS_KM, formatRadius, NO_FILTERS, type Filters } from "@/lib/filters";

/** What the saved-searches API accepts and the alerts can match. Rent keeps place + distance and trip dates, under the names the search uses. */
export function savedParams(f: Filters): Record<string, string> {
  const out: Record<string, string> = {};
  const put = (key: string, value: string): void => {
    if (value.trim()) out[key] = value.trim();
  };
  if (f.mode === "rent") {
    if (f.city.trim()) {
      out.near = f.city.trim();
      out.radius_km = f.radius || String(DEFAULT_RADIUS_KM);
    }
    if (f.start && f.end) {
      out.start_date = f.start;
      out.end_date = f.end;
    }
  } else {
    put("city", f.city);
  }
  put("make", f.make);
  if (f.mode === "buy") put("q", f.q);
  put("year_min", f.yearMin);
  put("year_max", f.yearMax);
  put("price_min", f.priceMin);
  put("price_max", f.maxPrice);
  put("transmission", f.transmission);
  put("era", f.era);
  if (f.mode === "rent" && f.instant) out.instant_book = "1";
  return out;
}

/** A short name for the list, like the website: era, make, city or search words. */
export function savedName(f: Filters): string {
  const p = savedParams(f);
  return [p.era, p.make, p.near ?? p.city ?? p.q].filter(Boolean).join(" ") || "All cars";
}

export function newSavedSearch(f: Filters): Omit<SavedSearch, "id"> {
  return { kind: f.mode, name: savedName(f), params: savedParams(f), alerts_enabled: true };
}

/** The search screen choices for a saved search, to run it again. */
export function filtersFromSaved(s: SavedSearch): Filters {
  const p = s.params ?? {};
  return {
    ...NO_FILTERS,
    mode: s.kind,
    city: p.near ?? p.city ?? "",
    radius: p.near ? p.radius_km ?? "" : "",
    start: p.start_date ?? "",
    end: p.end_date ?? "",
    make: p.make ?? "",
    q: p.q ?? "",
    yearMin: p.year_min ?? "",
    yearMax: p.year_max ?? "",
    priceMin: p.price_min ?? "",
    maxPrice: p.price_max ?? "",
    transmission: p.transmission ?? "",
    era: p.era ?? "",
    instant: p.instant_book === "1" || p.instant_book === "true",
  };
}

/** "Rent: Boise, 1960s, Ford": what the saved search looks for, in plain words. */
export function savedSummary(s: SavedSearch): string {
  const p = s.params ?? {};
  const parts = [p.near ?? p.city, p.era, p.make, p.q].filter(Boolean) as string[];
  if (p.near && p.radius_km) parts.splice(1, 0, `within ${formatRadius(Number(p.radius_km), "mi")}`);
  if (p.start_date && p.end_date) parts.push(`${boxDay(p.start_date)} – ${boxDay(p.end_date)}`);
  if (s.dates_passed) parts.push("dates passed");
  if (p.year_min || p.year_max) parts.push(`${p.year_min || "any"} to ${p.year_max || "any"}`);
  if (p.price_min) parts.push(`from ${p.price_min}`);
  if (p.price_max) parts.push(`up to ${p.price_max}`);
  if (p.transmission) parts.push(p.transmission);
  if (p.instant_book === "1" || p.instant_book === "true") parts.push("instant book");
  return `${s.kind === "rent" ? "Rent" : "Buy"}: ${parts.join(", ") || "all cars"}`;
}
