import type { Href } from "expo-router";

/** Only in-app paths are allowed as a "next" destination after logging in. */
export function safeNext(next: string | undefined): Href | null {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.includes("://") || next.includes("\\")) return null;
  // After an account is deleted the screen sends you to login; never send the next login back to it.
  if (next.split("?")[0] === "/settings/delete") return null;
  return next as Href;
}

/**
 * The current screen as a path with its query, e.g. /booking/payment?bookingId=12, to pass as "next" to login.
 * Values that are already part of the path (like the id in /booking/12) and "next" itself are left out.
 */
export function currentPath(pathname: string, params: Record<string, string | string[] | undefined>): string {
  const inPath = new Set(pathname.split("/").filter(Boolean).map((s) => decodeURIComponent(s)));
  const parts: string[] = [];
  for (const [key, value] of Object.entries(params)) {
    if (key === "next" || value === undefined) continue;
    for (const v of Array.isArray(value) ? value : [value]) {
      if (inPath.has(v)) continue;
      parts.push(`${encodeURIComponent(key)}=${encodeURIComponent(v)}`);
    }
  }
  return parts.length ? `${pathname}?${parts.join("&")}` : pathname;
}
