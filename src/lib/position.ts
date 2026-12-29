/**
 * The person's own position, kept as one short string next to a typed place ("92101") so both are stored the same way.
 * Rounded to 2 decimals (about 1 km): enough for "12 miles from you", never a street.
 */
const PREFIX = "pos:";

export function encodePosition(lat: number, lng: number): string {
  return `${PREFIX}${lat.toFixed(2)},${lng.toFixed(2)}`;
}

/** The position in a remembered place, or null when it is a typed place. */
export function decodePosition(place: string): { lat: string; lng: string } | null {
  if (!place.startsWith(PREFIX)) return null;
  const [lat, lng] = place.slice(PREFIX.length).split(",");
  return lat && lng && Number.isFinite(Number(lat)) && Number.isFinite(Number(lng)) ? { lat, lng } : null;
}

/** API parameters that only measure distance from the person (no filtering): from_lat/from_lng, or from_near for a typed place. */
export function fromParams(place: string | undefined): Record<string, string> {
  const p = (place ?? "").trim();
  if (!p) return {};
  const pos = decodePosition(p);
  if (pos) return { from_lat: pos.lat, from_lng: pos.lng };
  return p.startsWith(PREFIX) ? {} : { from_near: p };
}
