import * as Notifications from "expo-notifications";
import { useRouter, type Href } from "expo-router";
import { useEffect } from "react";
import { Alert } from "react-native";

import { resendVerification } from "@/api/account";
import { setEmailNotVerifiedHandler } from "@/api/client";
import { errorMessage } from "@/api/vrc";
import { useAuth } from "@/auth/AuthContext";
import { registerForPush, safeNotificationPath } from "@/lib/push";

/** App-wide side effects that need the auth and router context. Renders nothing. */
export function AppEffects(): null {
  const { user, refresh } = useAuth();
  const router = useRouter();
  const lastResponse = Notifications.useLastNotificationResponse();

  // 403 email_not_verified anywhere: say so, and offer to resend the link.
  useEffect(() => {
    setEmailNotVerifiedHandler((message) => {
      Alert.alert("Verify your email", `${message}\n\nWe sent you a link when you signed up.`, [
        { text: "Not now", style: "cancel" },
        {
          text: "Resend email",
          onPress: () => {
            resendVerification()
              .then((r) => Alert.alert("Verification email", r.detail || "Check your inbox."))
              .catch((err) => Alert.alert("Could not send", errorMessage(err)));
          },
        },
        { text: "I verified", onPress: () => void refresh() },
      ]);
    });
    return () => setEmailNotVerifiedHandler(null);
  }, [refresh]);

  // Ask for push permission after sign-in, not at launch.
  const userId = user?.id;
  useEffect(() => {
    if (userId) void registerForPush();
  }, [userId]);

  // Tapping a notification opens data.url.
  useEffect(() => {
    if (!user || !lastResponse) return;
    const path = safeNotificationPath(lastResponse.notification.request.content.data);
    if (path) router.push(path as Href);
  }, [lastResponse, user, router]);

  return null;
}
