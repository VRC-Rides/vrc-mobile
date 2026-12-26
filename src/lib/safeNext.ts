import type { Href } from "expo-router";

/** Only in-app paths are allowed as a "next" destination after logging in. */
export function safeNext(next: string | undefined): Href | null {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.includes("://")) return null;
  return next as Href;
}
