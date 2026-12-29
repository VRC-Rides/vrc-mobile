import { getItem, setItem } from "@/auth/storage";
import type { UserMe } from "@/types/api";

/** The last details from the server, for a start-up without a connection (not a secret). Never throws. */
const KEY = "vrc.last_user";

export async function rememberUser(user: UserMe | null): Promise<void> {
  try {
    await setItem(KEY, user ? JSON.stringify(user) : null);
  } catch {
    // storage unavailable: the next start simply needs a connection
  }
}

export async function lastUser(): Promise<UserMe | null> {
  try {
    const saved = await getItem(KEY);
    return saved ? (JSON.parse(saved) as UserMe) : null;
  } catch {
    return null;
  }
}
