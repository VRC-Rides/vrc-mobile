/** The search choices shared by Explore and the Search screen (passed as one JSON route param). */
export interface Filters {
  mode: "rent" | "buy";
  city: string;
  maxPrice: string;
  era: string;
  country: string;
  start: string;
  end: string;
}

export const NO_FILTERS: Filters = { mode: "rent", city: "", maxPrice: "", era: "", country: "", start: "", end: "" };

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

/** API query for the current choices. Newest first, as on the website. */
export function filterQuery(f: Filters): Record<string, string | undefined> {
  const dated = f.mode === "rent" && f.start && f.end;
  return {
    city: f.city.trim() || undefined,
    era: f.era || undefined,
    country: f.country || undefined,
    price_max: f.maxPrice.trim() || undefined,
    start_date: dated ? f.start : undefined,
    end_date: dated ? f.end : undefined,
    sort: "newest",
  };
}

/** One line for the Explore search row. */
export function filterSummary(f: Filters): string {
  const parts: string[] = [];
  if (f.city.trim()) parts.push(f.city.trim());
  if (f.start && f.end) parts.push(`${f.start} to ${f.end}`);
  if (f.maxPrice.trim()) parts.push(`up to $${f.maxPrice.trim()}`);
  if (f.era) parts.push(f.era.charAt(0).toUpperCase() + f.era.slice(1));
  return parts.length ? parts.join(", ") : "Any city, any dates";
}
