import Constants from "expo-constants";
import { Linking } from "react-native";

/** The web app, for flows that live there (guided listing, payouts setup, legal pages). */
function resolveWebBaseUrl(): string {
  const env = process.env.EXPO_PUBLIC_WEB_BASE_URL;
  if (env) return env;
  const extra = Constants.expoConfig?.extra as { webBaseUrl?: string } | undefined;
  return extra?.webBaseUrl ?? "http://127.0.0.1:3000";
}

export const WEB_BASE_URL = resolveWebBaseUrl();

export function openWeb(path: string): void {
  void Linking.openURL(`${WEB_BASE_URL}${path}`);
}
