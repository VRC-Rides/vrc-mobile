/**
 * Error-reporting hook points. Sentry is not wired yet (sentry-expo is deprecated;
 * add @sentry/react-native before launch, see GO_LIVE_READINESS.md).
 */
export async function initSentry(): Promise<void> {
  // No-op until @sentry/react-native is added.
}

export async function captureException(err: unknown): Promise<void> {
  console.error(err);
}
