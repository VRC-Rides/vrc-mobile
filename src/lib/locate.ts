import * as Location from "expo-location";

export type Located = { ok: true; lat: number; lng: number } | { ok: false; message: string };

export const LOCATION_REFUSED = "Location is off for VRC Rides. You can type a place instead, or allow location in your phone settings.";
export const LOCATION_FAILED = "We could not find where you are. You can type a place instead.";

/** A phone that cannot get a fix must not leave the person waiting for ever. */
function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("timeout")), ms);
    p.then(
      (v) => {
        clearTimeout(timer);
        resolve(v);
      },
      (e) => {
        clearTimeout(timer);
        reject(e);
      },
    );
  });
}

/** Asks for the phone's permission only when called (the person tapped "Use my location"), then reads one position. */
export async function locateMe(): Promise<Located> {
  try {
    const perm = await Location.requestForegroundPermissionsAsync();
    if (!perm.granted) return { ok: false, message: LOCATION_REFUSED };
    const pos =
      (await Location.getLastKnownPositionAsync().catch(() => null)) ??
      (await withTimeout(Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }), 10000));
    return { ok: true, lat: pos.coords.latitude, lng: pos.coords.longitude };
  } catch {
    return { ok: false, message: LOCATION_FAILED };
  }
}
