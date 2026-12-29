/**
 * Push notifications (Expo). Permission is requested after sign-in, never at launch.
 * Without an EAS project id there is no Expo push token, so registration is skipped.
 */
import Constants from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { AndroidImportance } from "expo-notifications";
import { Platform } from "react-native";

import { pushDevices } from "@/api/account";
import { getItem, setItem } from "@/auth/storage";

const TOKEN_KEY = "vrc.push_token";

try {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
} catch (err) {
  // A missing native module (some test and web builds) must never stop the app from starting.
  console.log("[push] notification handler not set", String(err));
}

export function resolveProjectId(): string | null {
  const env = process.env.EXPO_PUBLIC_EAS_PROJECT_ID;
  if (env) return env;
  const extra = Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined;
  return extra?.eas?.projectId || null;
}

/** Only an app path ("/booking/12") is followed; anything else is ignored. */
export function safeNotificationPath(data: unknown): string | null {
  // New cars for a saved search: the server's link is a web page, the app has its own list.
  if ((data as { type?: unknown } | null | undefined)?.type === "saved_search_match") return "/saved-searches";
  const url = (data as { url?: unknown } | null | undefined)?.url;
  if (typeof url !== "string" || !url.startsWith("/") || url.startsWith("//")) return null;
  return url;
}

/** Ask permission (once logged in), get the Expo token and send it to the API. */
export async function registerForPush(): Promise<string | null> {
  try {
    if (Platform.OS === "web") return null;
    if (Platform.OS === "android") {
      await Notifications.setNotificationChannelAsync("default", {
        name: "VRC Rides",
        importance: AndroidImportance.DEFAULT,
        lightColor: "#7D1A20",
      });
    }
    if (!Device.isDevice) {
      console.log("[push] simulator or emulator without Google Play: push registration skipped.");
      return null;
    }
    const projectId = resolveProjectId();
    if (!projectId) {
      console.log("[push] no EAS project id (EXPO_PUBLIC_EAS_PROJECT_ID): push registration skipped.");
      return null;
    }
    const existing = await Notifications.getPermissionsAsync();
    let status = existing.status;
    if (status !== "granted") status = (await Notifications.requestPermissionsAsync()).status;
    if (status !== "granted") return null;
    const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
    await pushDevices.register(token, Platform.OS === "ios" ? "ios" : "android");
    await setItem(TOKEN_KEY, token);
    return token;
  } catch (err) {
    console.log("[push] registration failed", err);
    return null;
  }
}

/** Call on sign-out while the session is still valid. */
export async function unregisterPush(): Promise<void> {
  try {
    const token = await getItem(TOKEN_KEY);
    if (!token) return;
    await pushDevices.remove(token);
    await setItem(TOKEN_KEY, null);
  } catch (err) {
    console.log("[push] could not remove device", err);
  }
}
