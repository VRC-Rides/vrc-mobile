import { apiGet, apiPost } from "@/api/client";
import { clearTokens, setTokens } from "@/auth/storage";
import type { Country, UserMe } from "@/types/api";

interface TokenPair {
  access: string;
  refresh: string;
}

/**
 * Mobile uses the SimpleJWT header-token endpoints (`/api/token/`) instead of the
 * web's cookies; tokens live in the Keychain / EncryptedSharedPreferences.
 */
export async function login(email: string, password: string): Promise<UserMe> {
  const tokens = await apiPost<TokenPair>("/api/token/", { email, password }, { noAuth: true });
  await setTokens(tokens.access, tokens.refresh);
  return apiGet<UserMe>("/api/auth/me/");
}

/** One account for renting, listing, selling and buying. */
export interface RegisterPayload {
  email: string;
  password: string;
  /** Optional: the server uses US. Asked later, when a booking or listing needs it. */
  country?: Country;
  first_name: string;
  last_name: string;
  phone_number?: string;
  accept_terms: boolean;
}

export async function register(payload: RegisterPayload): Promise<UserMe> {
  await apiPost("/api/auth/register/", payload, { noAuth: true });
  return login(payload.email, payload.password);
}

export async function me(): Promise<UserMe> {
  return apiGet<UserMe>("/api/auth/me/");
}

export async function logout(): Promise<void> {
  await clearTokens();
}
