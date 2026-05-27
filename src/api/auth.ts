import { apiPost, apiGet } from "@/api/client";
import { clearTokens, setTokens } from "@/auth/storage";
import type { UserMe } from "@/types/api";

interface TokenPair {
  access: string;
  refresh: string;
}

/**
 * Mobile uses the legacy SimpleJWT header-token endpoints (`/api/token/`,
 * `/api/token/refresh/`) rather than the cookie-based `/api/auth/login/`,
 * because cookies are awkward to thread through native HTTP clients and
 * mobile apps already have secure local storage (Keychain / EncryptedSharedPreferences).
 */
export async function login(email: string, password: string): Promise<UserMe> {
  const tokens = await apiPost<TokenPair>(
    "/api/token/",
    { email, password },
    { noAuth: true },
  );
  await setTokens(tokens.access, tokens.refresh);
  return apiGet<UserMe>("/api/auth/me/");
}

export interface RegisterPayload {
  email: string;
  password: string;
  role: "customer" | "host_staff";
  country: string;
  first_name?: string;
  last_name?: string;
  organization_name?: string;
}

export async function register(payload: RegisterPayload): Promise<UserMe> {
  // The cookie register endpoint also accepts JSON; we ignore the cookies it
  // sets and immediately obtain header tokens via /api/token/.
  await apiPost("/api/auth/register/", payload, { noAuth: true });
  return login(payload.email, payload.password);
}

export async function me(): Promise<UserMe> {
  return apiGet<UserMe>("/api/auth/me/");
}

export async function logout(): Promise<void> {
  await clearTokens();
}
