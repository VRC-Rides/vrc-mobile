/**
 * Lightweight analytics wrapper for the mobile app. Loads posthog-react-native
 * only when EXPO_PUBLIC_POSTHOG_KEY is set; otherwise every call is a no-op.
 * Dynamic import keeps the project type-checking before the dep is installed.
 *
 * To enable: `npx expo install posthog-react-native` + set EXPO_PUBLIC_POSTHOG_KEY.
 */
import Constants from "expo-constants";

interface PostHogClient {
  capture: (event: string, props?: Record<string, unknown>) => void;
  identify: (id: string, props?: Record<string, unknown>) => void;
  reset: () => void;
}

let client: PostHogClient | null = null;
let initialized = false;

function resolveKey(): string {
  const env = process.env.EXPO_PUBLIC_POSTHOG_KEY;
  if (env) return env;
  const extra = Constants.expoConfig?.extra as { posthogKey?: string } | undefined;
  return extra?.posthogKey ?? "";
}

export async function initAnalytics(): Promise<void> {
  if (initialized) return;
  const key = resolveKey();
  if (!key) return;
  try {
    const mod = (await import(/* webpackIgnore: true */ "posthog-react-native" as string)) as {
      PostHog: new (key: string, opts: Record<string, unknown>) => PostHogClient;
    };
    client = new mod.PostHog(key, {
      host: process.env.EXPO_PUBLIC_POSTHOG_HOST ?? "https://us.i.posthog.com",
    });
    initialized = true;
  } catch {
    client = null;
  }
}

export function track(event: string, props?: Record<string, unknown>): void {
  client?.capture(event, props);
}

export function identify(id: string, props?: Record<string, unknown>): void {
  client?.identify(id, props);
}

export function resetAnalytics(): void {
  client?.reset();
}
