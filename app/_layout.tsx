import { StripeProvider } from "@stripe/stripe-react-native";
import Constants from "expo-constants";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { AuthProvider } from "@/auth/AuthContext";
import { AppEffects } from "@/components/AppEffects";
import { TestBanner } from "@/components/TestBanner";
import { initAnalytics } from "@/lib/analytics";
import { initSentry } from "@/lib/sentry";
import { palette } from "@/theme/tokens";

SplashScreen.preventAutoHideAsync().catch(() => undefined);

function resolveStripeKey(): string {
  const env = process.env.EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY;
  if (env) return env;
  const extra = Constants.expoConfig?.extra as
    | { stripePublishableKey?: string }
    | undefined;
  return extra?.stripePublishableKey ?? "";
}

function resolveMerchantId(): string {
  const env = process.env.EXPO_PUBLIC_STRIPE_MERCHANT_IDENTIFIER;
  if (env) return env;
  const extra = Constants.expoConfig?.extra as
    | { stripeMerchantIdentifier?: string }
    | undefined;
  return extra?.stripeMerchantIdentifier ?? "merchant.com.vrcrides.app";
}

export default function RootLayout(): JSX.Element {
  const stripeKey = resolveStripeKey();

  useEffect(() => {
    void initSentry();
    void initAnalytics();
    SplashScreen.hideAsync().catch(() => undefined);
  }, []);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <StripeProvider
          publishableKey={stripeKey}
          merchantIdentifier={resolveMerchantId()}
          urlScheme="vrcrides"
        >
          <AuthProvider>
            <StatusBar style="auto" />
            <AppEffects />
            <TestBanner />
            <Stack
              screenOptions={{
                headerStyle: { backgroundColor: palette.headerBg },
                headerTintColor: palette.headerFg,
                contentStyle: { backgroundColor: palette.bg },
              }}
            >
              <Stack.Screen name="index" options={{ headerShown: false }} />
              <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
              <Stack.Screen
                name="(auth)/login"
                options={{ title: "Log in", presentation: "modal" }}
              />
              <Stack.Screen
                name="(auth)/signup"
                options={{ title: "Sign up", presentation: "modal" }}
              />
              <Stack.Screen
                name="(auth)/forgot-password"
                options={{ title: "Reset password", presentation: "modal" }}
              />
              <Stack.Screen name="settings/password" options={{ title: "Change password" }} />
              <Stack.Screen name="settings/notifications" options={{ title: "Notifications" }} />
              <Stack.Screen name="settings/delete" options={{ title: "Delete account" }} />
              <Stack.Screen name="settings/documents" options={{ title: "Licence & insurance" }} />
              <Stack.Screen name="car/new" options={{ title: "List my car" }} />
              <Stack.Screen name="car/[id]" options={{ title: "Edit car" }} />
              <Stack.Screen name="sell/new" options={{ title: "Sell a car" }} />
              <Stack.Screen name="sell/[id]" options={{ title: "Edit sale listing" }} />
              <Stack.Screen name="vehicle/[id]" options={{ title: "Car" }} />
              <Stack.Screen name="listing/[id]" options={{ title: "For sale" }} />
              <Stack.Screen name="booking/payment" options={{ title: "Checkout" }} />
              <Stack.Screen name="booking/[id]" options={{ title: "Trip" }} />
              <Stack.Screen name="messages/[id]" options={{ title: "Messages" }} />
            </Stack>
          </AuthProvider>
        </StripeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
