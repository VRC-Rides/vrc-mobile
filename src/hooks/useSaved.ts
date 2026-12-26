import { usePathname, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";

import { rows, saved } from "@/api/vrc";
import { useAuth } from "@/auth/AuthContext";

/** Save (heart) state for one car or sale listing. Logged-out people are sent to log in, then come back. */
export function useSaved(target: { vehicle?: number; sale_listing?: number }): { saved: boolean; toggle: () => void } {
  const { user } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [favoriteId, setFavoriteId] = useState<number | null>(null);
  const vehicle = target.vehicle;
  const listing = target.sale_listing;

  useEffect(() => {
    if (!user) {
      setFavoriteId(null);
      return;
    }
    let alive = true;
    saved
      .favorites()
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

  const toggle = useCallback(() => {
    if (!user) {
      router.push({ pathname: "/(auth)/login", params: { next: pathname } });
      return;
    }
    if (favoriteId != null) {
      const id = favoriteId;
      setFavoriteId(null);
      saved.remove(id).catch(() => setFavoriteId(id));
    } else {
      saved
        .add(vehicle != null ? { vehicle } : { sale_listing: listing })
        .then((f) => setFavoriteId(f.id))
        .catch(() => undefined);
    }
  }, [user, favoriteId, vehicle, listing, router, pathname]);

  return { saved: favoriteId != null, toggle };
}
