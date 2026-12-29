import { useCallback, useEffect, useState } from "react";

import { getItem, setItem } from "@/auth/storage";
import { encodePosition } from "@/lib/position";

/**
 * The place the person searched near (a ZIP, postal code or town), remembered on the device so cards and car pages can say
 * "12 miles from you" and "Nearest" can sort. Only what they typed; never a street address or a GPS position.
 */
const KEY = "vrc.my_place";

export async function loadMyPlace(): Promise<string> {
  try {
    return (await getItem(KEY)) ?? "";
  } catch {
    return "";
  }
}

export async function saveMyPlace(place: string): Promise<void> {
  try {
    await setItem(KEY, place.trim() || null);
  } catch {
    // Not being able to remember a place is not worth an error.
  }
}

/** The remembered place ("" until loaded or when none), and a way to change it. */
export function useMyPlace(): { place: string; loaded: boolean; set: (p: string) => void } {
  const [place, setPlace] = useState("");
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    let alive = true;
    void loadMyPlace().then((p) => {
      if (!alive) return;
      setPlace(p);
      setLoaded(true);
    });
    return () => {
      alive = false;
    };
  }, []);
  const set = useCallback((p: string) => {
    setPlace(p.trim());
    void saveMyPlace(p);
  }, []);
  return { place, loaded, set };
}

/** Remember where the person is (rounded), after they tapped "Use my location". */
export async function saveMyPosition(lat: number, lng: number): Promise<void> {
  await saveMyPlace(encodePosition(lat, lng));
}
