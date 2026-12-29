import type { UserMe } from "@/types/api";

/**
 * Start-up: who is logged in. Only the server ending the session (401) logs someone out. With no connection
 * (or a server error) the person stays logged in with the details saved at the last good start.
 */
export async function loadSession(deps: {
  token: () => Promise<string | null>;
  me: () => Promise<UserMe>;
  cached: () => Promise<UserMe | null>;
  save: (user: UserMe) => Promise<void> | void;
}): Promise<{ user: UserMe | null; offline: boolean }> {
  if (!(await deps.token())) return { user: null, offline: false };
  try {
    const user = await deps.me();
    await deps.save(user);
    return { user, offline: false };
  } catch (err) {
    if ((err as { status?: number } | null)?.status === 401) return { user: null, offline: false };
    const last = await deps.cached();
    return { user: last, offline: last !== null };
  }
}
