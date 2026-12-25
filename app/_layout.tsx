import { StripeProvider } from "@stripe/stripe-react-native";
import Constants from "expo-constants";
import {
  Archivo_400Regular,
  Archivo_500Medium,
  Archivo_600SemiBold,
  Archivo_700Bold,
  useFonts,
} from "@expo-google-fonts/archivo";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { Text, TextInput } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { AuthProvider } from "@/auth/AuthContext";
import { AppEffects } from "@/components/AppEffects";
import { TestBanner } from "@/components/TestBanner";
import { initAnalytics } from "@/lib/analytics";
import { initSentry } from "@/lib/sentry";
import { fonts, palette } from "@/theme/tokens";

SplashScreen.preventAutoHideAsync().catch(() => undefined);

/** Archivo everywhere, including text that sets no style of its own. */
function applyDefaultFont(): void {
  for (const C of [Text, TextInput] as unknown as { defaultProps?: { style?: unknown } }[]) {
    C.defaultProps = { ...(C.defaultProps ?? {}), style: { fontFamily: fonts.regular, color: palette.text } };
  }
}
applyDefaultFont();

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
  const [fontsLoaded, fontError] = useFonts({
    Archivo_400Regular,
    Archivo_500Medium,
    Archivo_600SemiBold,
    Archivo_700Bold,
  });
  const ready = fontsLoaded || !!fontError;

  useEffect(() => {
    void initSentry();
    void initAnalytics();
  }, []);

  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => undefined);
  }, [ready]);

  if (!ready) return <></>;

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
                headerTitleStyle: { fontFamily: fonts.semibold },
                headerShadowVisible: false,
                headerBackTitleStyle: { fontFamily: fonts.regular },
                contentStyle: { backgroundColor: palette.bg },
              }}
            >
              <Stack.Screen name="index" options={{ headerShown: false }} />
              <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
              <Stack.Screen name="(auth)" options={{ headerShown: false, presentation: "modal" }} />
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
