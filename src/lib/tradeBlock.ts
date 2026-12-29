import { useSyncExternalStore } from "react";

import { useAuth } from "@/auth/AuthContext";
import { getSuspendedText, subscribeSuspended } from "@/lib/suspension";

/** What the API says to an admin who tries to rent, list, buy or sell. */
export const ADMIN_CANNOT_TRADE_TEXT = "Admin accounts cannot rent, list, buy or sell. Use a member account for that.";

export type TradeBlock = { kind: "admin" | "suspended"; text: string } | null;

/** Pure rule: an admin is always blocked; a suspended member once the API has refused them. */
export function tradeBlockFor(isAdmin: boolean, suspendedText: string | null): TradeBlock {
  if (isAdmin) return { kind: "admin", text: ADMIN_CANNOT_TRADE_TEXT };
  return suspendedText ? { kind: "suspended", text: suspendedText } : null;
}

/** Why this person may not book, list, offer or sell. Null when they may. */
export function useTradeBlock(): TradeBlock {
  const { user } = useAuth();
  const text = useSyncExternalStore(subscribeSuspended, getSuspendedText, () => null);
  return tradeBlockFor(!!user?.is_admin, text);
}
