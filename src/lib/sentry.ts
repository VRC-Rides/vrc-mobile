/**
 * Error reporting with @sentry/react-native. Off unless EXPO_PUBLIC_SENTRY_DSN is set.
 * Every event and breadcrumb goes through sentry-scrub (no licence, insurance,
 * identity or payment data, no headers, bodies or query strings; user id only).
 */
import * as Sentry from "@sentry/react-native";

import { scrubBreadcrumb, scrubEvent } from "@/lib/sentry-scrub";

const dsn = process.env.EXPO_PUBLIC_SENTRY_DSN ?? "";
let started = false;

export function sentryEnabled(): boolean {
  return Boolean(dsn);
}

export async function initSentry(): Promise<void> {
  if (!dsn || started) return;
  started = true;
  Sentry.init({
    dsn,
    environment: process.env.EXPO_PUBLIC_SENTRY_ENVIRONMENT ?? "development",
    sendDefaultPii: false,
    tracesSampleRate: 0,
    attachScreenshot: false,
    attachViewHierarchy: false,
    beforeSend: (event) => scrubEvent(event as never) as typeof event | null,
    beforeBreadcrumb: (crumb) =>
      scrubBreadcrumb(crumb as never) as typeof crumb | null,
  });
}

export async function captureException(err: unknown): Promise<void> {
  if (!started) {
    console.error(err);
    return;
  }
  Sentry.captureException(err);
}
