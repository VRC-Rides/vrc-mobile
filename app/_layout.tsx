import { StripeProvider } from "@stripe/stripe-react-native";
import Constants from "expo-constants";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { AuthProvider } from "@/auth/AuthContext";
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
    // Fire-and-forget; both no-op when their respective DSN/key is unset.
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
              <Stack.Screen name="vehicle/[id]" options={{ title: "Vehicle" }} />
              <Stack.Screen name="booking/request" options={{ title: "Request booking" }} />
              <Stack.Screen name="booking/confirm" options={{ title: "Confirm booking" }} />
              <Stack.Screen name="booking/payment" options={{ title: "Payment" }} />
              <Stack.Screen name="booking/[id]" options={{ title: "Booking" }} />
              <Stack.Screen name="host/kyc" options={{ title: "Identity verification" }} />
              <Stack.Screen name="host/payouts" options={{ title: "Payouts" }} />
              <Stack.Screen name="host/vehicles" options={{ title: "My vehicles" }} />
              <Stack.Screen name="host/vehicle-new" options={{ title: "Add vehicle" }} />
              <Stack.Screen name="admin/kyc" options={{ title: "Host approvals" }} />
            </Stack>
          </AuthProvider>
        </StripeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
