/**
 * Thin wrapper around sentry-expo. Loaded dynamically so the project
 * type-checks before `npm install` adds the dep, and so Sentry is a true
 * no-op when EXPO_PUBLIC_SENTRY_DSN is unset (typical for local dev).
 */
import Constants from "expo-constants";

interface SentryLike {
  init: (config: Record<string, unknown>) => void;
  Native: {
    captureException: (err: unknown) => void;
  };
}

let sentry: SentryLike | null = null;
let initialized = false;

function resolveDsn(): string {
  const env = process.env.EXPO_PUBLIC_SENTRY_DSN;
  if (env) return env;
  const extra = Constants.expoConfig?.extra as { sentryDsn?: string } | undefined;
  return extra?.sentryDsn ?? "";
}

async function load(): Promise<SentryLike | null> {
  if (sentry) return sentry;
  try {
    const mod = (await import(
      /* webpackIgnore: true */ "sentry-expo" as string
    )) as SentryLike;
    sentry = mod;
    return mod;
  } catch {
    return null;
  }
}

export async function initSentry(): Promise<void> {
  if (initialized) return;
  const dsn = resolveDsn();
  if (!dsn) return;
  const mod = await load();
  if (!mod) return;
  mod.init({
    dsn,
    environment: process.env.EXPO_PUBLIC_SENTRY_ENVIRONMENT ?? "production",
    release: process.env.EXPO_PUBLIC_SENTRY_RELEASE,
    enableInExpoDevelopment: false,
    debug: false,
    tracesSampleRate: Number(process.env.EXPO_PUBLIC_SENTRY_TRACES_SAMPLE_RATE ?? 0.1),
  });
  initialized = true;
}

export async function captureException(err: unknown): Promise<void> {
  const mod = await load();
  mod?.Native.captureException(err);
}
