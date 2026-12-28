import { getItem, setItem } from "@/auth/storage";

/**
 * A guest's private trip link token, kept in secure storage, one per booking.
 * The token is the only key to a guest trip, so it is never put in a URL other than /trip/<token>.
 */
const KEY = (bookingId: number | string): string => `vrc.trip.${bookingId}`;
const INDEX = "vrc.trips";

export interface SavedTrip {
  bookingId: number;
  title: string;
}

export async function saveTripToken(bookingId: number, token: string, title: string): Promise<void> {
  await setItem(KEY(bookingId), token);
  const list = (await savedTrips()).filter((t) => t.bookingId !== bookingId);
  list.unshift({ bookingId, title });
  await setItem(INDEX, JSON.stringify(list.slice(0, 20)));
}

export async function tripTokenFor(bookingId: number | string): Promise<string | null> {
  return getItem(KEY(bookingId));
}

export async function savedTrips(): Promise<SavedTrip[]> {
  try {
    const raw = await getItem(INDEX);
    const list = raw ? (JSON.parse(raw) as SavedTrip[]) : [];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export async function forgetTrip(bookingId: number): Promise<void> {
  await setItem(KEY(bookingId), null);
  await setItem(INDEX, JSON.stringify((await savedTrips()).filter((t) => t.bookingId !== bookingId)));
}
