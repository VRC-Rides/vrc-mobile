import { StripeProvider } from "@stripe/stripe-react-native";
import Constants from "expo-constants";
import {
  Archivo_400Regular,
  Archivo_500Medium,
  Archivo_600SemiBold,
  Archivo_700Bold,
  useFonts,
} from "@expo-google-fonts/archivo";
import { Besley_500Medium } from "@expo-google-fonts/besley";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { AuthProvider } from "@/auth/AuthContext";
import { AppEffects } from "@/components/AppEffects";
import { StackHeader } from "@/components/Chrome";
import { TestBanner } from "@/components/TestBanner";
import { initAnalytics } from "@/lib/analytics";
import { initSentry } from "@/lib/sentry";
import { resolveStripeKey } from "@/lib/stripeKey";
import { applyDefaultFont } from "@/theme/defaultFont";
import { palette } from "@/theme/tokens";

SplashScreen.preventAutoHideAsync().catch(() => undefined);

applyDefaultFont();

function resolveMerchantId(): string {
  const env = process.env.EXPO_PUBLIC_STRIPE_MERCHANT_IDENTIFIER;
  if (env) return env;
  const extra = Constants.expoConfig?.extra as
    | { stripeMerchantIdentifier?: string }
    | undefined;
  return extra?.stripeMerchantIdentifier ?? "merchant.com.vrcrides.app";
}

export default function RootLayout(): React.JSX.Element {
  const stripeKey = resolveStripeKey();
  const [fontsLoaded, fontError] = useFonts({
    Archivo_400Regular,
    Archivo_500Medium,
    Archivo_600SemiBold,
    Archivo_700Bold,
    Besley_500Medium,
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
                header: ({ options, back }) => (
                  <StackHeader title={typeof options.title === "string" ? options.title : undefined} canGoBack={!!back} />
                ),
                contentStyle: { backgroundColor: palette.bg },
              }}
            >
              <Stack.Screen name="index" options={{ headerShown: false }} />
              <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
              <Stack.Screen name="(auth)" options={{ headerShown: false, presentation: "modal" }} />
              <Stack.Screen name="search" options={{ headerShown: false }} />
              <Stack.Screen name="vehicle/[id]" options={{ headerShown: false }} />
              <Stack.Screen name="listing/[id]" options={{ headerShown: false }} />
              <Stack.Screen name="booking/new" options={{ title: "Choose dates" }} />
              <Stack.Screen name="offer/new" options={{ title: "Make an offer" }} />
              <Stack.Screen name="offers" options={{ title: "Offers I made" }} />
              <Stack.Screen name="offers-received" options={{ title: "Offers" }} />
              <Stack.Screen name="settings/index" options={{ title: "Settings" }} />
              <Stack.Screen name="settings/password" options={{ title: "Change password" }} />
              <Stack.Screen name="settings/notifications" options={{ title: "Notifications" }} />
              <Stack.Screen name="settings/delete" options={{ title: "Delete account" }} />
              <Stack.Screen name="settings/documents" options={{ title: "Identity and insurance" }} />
              <Stack.Screen name="saved-searches" options={{ title: "Saved searches" }} />
              <Stack.Screen name="calendar" options={{ title: "Calendar" }} />
              <Stack.Screen name="earnings" options={{ title: "Earnings" }} />
              <Stack.Screen name="car/new" options={{ title: "List my car" }} />
              <Stack.Screen name="car/[id]" options={{ title: "Edit car" }} />
              <Stack.Screen name="sell/new" options={{ title: "Sell a car" }} />
              <Stack.Screen name="sell/[id]" options={{ title: "Edit sale listing" }} />
              <Stack.Screen name="booking/checkout" options={{ title: "Checkout" }} />
              <Stack.Screen name="booking/payment" options={{ title: "Checkout" }} />
              <Stack.Screen name="trip/[token]" options={{ title: "Your trip" }} />
              <Stack.Screen name="booking/[id]" options={{ title: "Trip" }} />
              <Stack.Screen name="messages/[id]" options={{ title: "Messages" }} />
            </Stack>
          </AuthProvider>
        </StripeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
