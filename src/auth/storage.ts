import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

/**
 * Persistent secure storage for JWT tokens.
 *
 * SecureStore uses iOS Keychain / Android EncryptedSharedPreferences. It is
 * unavailable on web — for `expo start --web` we fall back to in-memory storage,
 * which is fine for dev but means the session won't survive a page reload.
 */
const ACCESS_KEY = "vrc.access_token";
const REFRESH_KEY = "vrc.refresh_token";

const memoryStore: Record<string, string> = {};

async function setItem(key: string, value: string | null): Promise<void> {
  if (Platform.OS === "web") {
    if (value == null) delete memoryStore[key];
    else memoryStore[key] = value;
    return;
  }
  if (value == null) {
    await SecureStore.deleteItemAsync(key);
  } else {
    await SecureStore.setItemAsync(key, value);
  }
}

async function getItem(key: string): Promise<string | null> {
  if (Platform.OS === "web") return memoryStore[key] ?? null;
  return SecureStore.getItemAsync(key);
}

export { getItem, setItem };

export async function setTokens(access: string, refresh: string): Promise<void> {
  await Promise.all([setItem(ACCESS_KEY, access), setItem(REFRESH_KEY, refresh)]);
}

export async function clearTokens(): Promise<void> {
  await Promise.all([setItem(ACCESS_KEY, null), setItem(REFRESH_KEY, null)]);
}

export async function getAccessToken(): Promise<string | null> {
  return getItem(ACCESS_KEY);
}

export async function getRefreshToken(): Promise<string | null> {
  return getItem(REFRESH_KEY);
}
