import { useGlobalSearchParams, usePathname, useRouter, useSegments } from "expo-router";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import {
  login as loginRequest,
  logout as logoutRequest,
  me as meRequest,
  register as registerRequest,
  type RegisterPayload,
} from "@/api/auth";
import { setSessionExpiredHandler } from "@/api/client";
import { loadSession } from "@/auth/session";
import { lastUser, rememberUser } from "@/auth/lastUser";
import { getAccessToken } from "@/auth/storage";
import { setSuspendedText } from "@/lib/suspension";
import { unregisterPush } from "@/lib/push";
import { currentPath } from "@/lib/safeNext";
import type { UserMe } from "@/types/api";

interface AuthContextValue {
  user: UserMe | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<UserMe>;
  register: (payload: RegisterPayload) => Promise<UserMe>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }): React.JSX.Element {
  const [user, setUser] = useState<UserMe | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();
  const segments = useSegments();
  const pathname = usePathname();
  const params = useGlobalSearchParams();
  const here = currentPath(pathname, params);
  const initialized = useRef(false);
  const ended = useRef(false); // the session ended on its own (not a log out), so login says so

  const refresh = useCallback(async () => {
    try {
      // A lost connection keeps the person logged in with their last details; only the server ends a session.
      const { user: current } = await loadSession({
        token: getAccessToken,
        me: meRequest,
        cached: lastUser,
        save: rememberUser,
      });
      setUser(current);
    } finally {
      setLoading(false);
    }
  }, []);

  // Boot: load any saved session.
  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;
    void refresh();
  }, [refresh]);

  // Wire api/client session-expired callback so a failed refresh drops state.
  useEffect(() => {
    setSessionExpiredHandler(() => {
      ended.current = true;
      void rememberUser(null);
      setUser(null);
    });
    return () => setSessionExpiredHandler(null);
  }, []);

  // Route guard: Explore, Sell, Account, car pages and the offer and date steps are public (they ask
  // for a login only when an action needs it). Trips, messages, forms and checkout need a session
  // and come back to the same screen after logging in.
  useEffect(() => {
    if (loading) return;
    const [first, second] = segments as string[];
    const privateRoute =
      ["booking", "messages", "settings", "car", "sell", "offers", "saved-searches", "earnings"].includes(first ?? "") &&
      !(first === "booking" && (second === "new" || second === "checkout"));
    if (!user && privateRoute) {
      const reason = ended.current ? { reason: "expired" } : {};
      router.replace({ pathname: "/(auth)/login", params: { next: here, ...reason } });
    }
  }, [user, loading, segments, router, here]);

  const login = useCallback(
    async (email: string, password: string) => {
      setLoading(true);
      try {
        const current = await loginRequest(email, password);
        await rememberUser(current);
        ended.current = false;
        setSuspendedText(null);
        setUser(current);
        return current;
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  const register = useCallback(async (payload: RegisterPayload) => {
    setLoading(true);
    try {
      const current = await registerRequest(payload);
      setUser(current);
      return current;
    } finally {
      setLoading(false);
    }
  }, []);

  const logout = useCallback(async () => {
    await unregisterPush(); // needs the session, so before the tokens go
    await logoutRequest();
    await rememberUser(null);
    setSuspendedText(null);
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({ user, loading, login, register, logout, refresh }),
    [user, loading, login, register, logout, refresh],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
