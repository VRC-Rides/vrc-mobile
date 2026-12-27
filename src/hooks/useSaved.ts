import { useGlobalSearchParams, usePathname, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";

import { rows, saved } from "@/api/vrc";
import { useAuth } from "@/auth/AuthContext";
import { currentPath } from "@/lib/safeNext";

const PENDING = -1;

// Many cards on one screen share one request for the saved list.
let inflight: ReturnType<typeof saved.favorites> | null = null;
function favoritesOnce(): ReturnType<typeof saved.favorites> {
  if (!inflight) {
    const p = saved.favorites();
    inflight = p;
    const clear = (): void => {
      if (inflight === p) inflight = null;
    };
    p.then(clear, clear);
  }
  return inflight;
}

/** Save (heart) state for one car or sale listing. Logged-out people are sent to log in, then come back. */
export function useSaved(target: { vehicle?: number; sale_listing?: number }): { saved: boolean; toggle: () => void; message: string | null } {
  const { user } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const params = useGlobalSearchParams();
  const here = currentPath(pathname, params);
  const [message, setMessage] = useState<string | null>(null);
  const [favoriteId, setFavoriteId] = useState<number | null>(null);
  const vehicle = target.vehicle;
  const listing = target.sale_listing;

  useEffect(() => {
    if (!user) {
      setFavoriteId(null);
      return;
    }
    let alive = true;
    favoritesOnce()
      .then((r) => {
        if (!alive) return;
        const hit = rows(r).find((f) => (vehicle != null ? f.vehicle === vehicle : f.sale_listing === listing));
        setFavoriteId(hit ? hit.id : null);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [user, vehicle, listing]);

  // A failure message stays a few seconds, then goes.
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(null), 4000);
    return () => clearTimeout(timer);
  }, [message]);

  const toggle = useCallback(() => {
    if (!user) {
      router.push({ pathname: "/(auth)/login", params: { next: here } });
      return;
    }
    if (favoriteId === PENDING) return;
    setMessage(null);
    if (favoriteId != null) {
      const id = favoriteId;
      setFavoriteId(null);
      saved.remove(id).catch(() => {
        setFavoriteId(id);
        setMessage("Could not remove. Try again.");
      });
    } else {
      setFavoriteId(PENDING); // heart fills at once
      saved
        .add(vehicle != null ? { vehicle } : { sale_listing: listing })
        .then((f) => setFavoriteId(f.id))
        .catch(() => {
          setFavoriteId(null);
          setMessage("Could not save. Try again.");
        });
    }
  }, [user, favoriteId, vehicle, listing, router, here]);

  return { saved: favoriteId != null, toggle, message };
}
