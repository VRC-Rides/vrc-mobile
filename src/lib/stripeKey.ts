import Constants from "expo-constants";

/** The Stripe publishable key baked into this build ("" when none was set). */
export function resolveStripeKey(): string {
  const env = process.env.EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY;
  if (env) return env;
  const extra = Constants.expoConfig?.extra as { stripePublishableKey?: string } | undefined;
  return extra?.stripePublishableKey ?? "";
}
