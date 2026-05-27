import { useStripe } from "@stripe/stripe-react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";

import { ApiError } from "@/api/client";
import { createPaymentForBooking } from "@/api/payments";
import { Button } from "@/components/Button";
import { ErrorState } from "@/components/ErrorState";
import { Screen } from "@/components/Screen";
import { palette, radius, spacing, typography } from "@/theme/tokens";
import type { Payment, PaymentProviderData } from "@/types/api";

/**
 * Step 3 of the booking flow: present the Stripe Payment Sheet (or, for
 * Razorpay regions, surface a fallback note). Card data is collected by Stripe
 * itself — never touches our backend. The booking is confirmed only after the
 * payment_intent.succeeded webhook fires server-side.
 */
function buildIdempotencyKey(bookingId: string): string {
  // Stable per-booking key for the lifetime of this screen mount, so retries
  // dedup correctly on the backend (which scopes by booking + customer).
  return `pay-${bookingId}`;
}

export default function PaymentScreen(): JSX.Element {
  const router = useRouter();
  const { bookingId } = useLocalSearchParams<{ bookingId?: string }>();
  const { initPaymentSheet, presentPaymentSheet } = useStripe();

  const [payment, setPayment] = useState<Payment | null>(null);
  const [sheetReady, setSheetReady] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const idempotencyKey = useMemo(
    () => (bookingId ? buildIdempotencyKey(bookingId) : ""),
    [bookingId],
  );

  useEffect(() => {
    if (!bookingId || !idempotencyKey) {
      setError("Missing booking id.");
      setLoading(false);
      return;
    }
    void (async () => {
      try {
        const p = await createPaymentForBooking(Number(bookingId), idempotencyKey);
        setPayment(p);
        if (p.provider_data?.gateway === "stripe") {
          await setupStripeSheet(p.provider_data);
        }
      } catch (err) {
        setError(err instanceof ApiError ? err.message : "Could not start payment.");
      } finally {
        setLoading(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bookingId, idempotencyKey]);

  async function setupStripeSheet(data: PaymentProviderData): Promise<void> {
    if (!data.client_secret) {
      throw new Error("Stripe client_secret missing from server response.");
    }
    const { error: initError } = await initPaymentSheet({
      merchantDisplayName: "VRC Rides",
      paymentIntentClientSecret: data.client_secret,
      // applePay/googlePay are auto-included when configured via the Expo plugin.
      allowsDelayedPaymentMethods: false,
    });
    if (initError) {
      setError(initError.message);
      return;
    }
    setSheetReady(true);
  }

  async function handlePay(): Promise<void> {
    if (!sheetReady) return;
    setSubmitting(true);
    setError(null);
    const { error: sheetError } = await presentPaymentSheet();
    setSubmitting(false);
    if (sheetError) {
      if (sheetError.code === "Canceled") {
        setError("Payment was cancelled. You can retry whenever you're ready.");
      } else {
        setError(sheetError.message);
      }
      return;
    }
    // Stripe reports success on the client; the booking is moved to CONFIRMED
    // server-side only after payment_intent.succeeded webhook delivery.
    router.replace({ pathname: "/booking/[id]", params: { id: String(bookingId) } });
  }

  if (loading) {
    return (
      <Screen>
        <View style={styles.center}>
          <ActivityIndicator color={palette.primary} />
          <Text style={styles.loadingLabel}>Preparing secure payment…</Text>
        </View>
      </Screen>
    );
  }

  if (error && !payment) {
    return (
      <Screen>
        <ErrorState message={error} onRetry={() => router.back()} />
      </Screen>
    );
  }

  return (
    <Screen scroll>
      <Text style={styles.title}>Payment</Text>
      <View style={styles.card}>
        <Text style={styles.rowLabel}>Booking</Text>
        <Text style={styles.rowValue}>#{bookingId}</Text>
        <Text style={styles.rowLabel}>Amount</Text>
        <Text style={styles.rowValue}>
          {payment?.currency ?? "USD"} {payment?.amount ?? "—"}
        </Text>
        <Text style={styles.rowLabel}>Provider</Text>
        <Text style={styles.rowValue}>
          {payment?.provider_data?.gateway?.toUpperCase() ?? payment?.gateway?.toUpperCase() ?? "—"}
        </Text>
      </View>

      {payment?.provider_data?.gateway === "razorpay" ? (
        <View style={styles.fallback}>
          <Text style={styles.fallbackTitle}>Razorpay payment</Text>
          <Text style={styles.fallbackBody}>
            Razorpay Checkout is best served via the official native SDK in a bare workflow.
            For now, complete this booking from the web app at the matching URL — the same
            account works on both surfaces.
          </Text>
        </View>
      ) : (
        <Button
          label="Pay now"
          onPress={handlePay}
          disabled={!sheetReady}
          loading={submitting}
        />
      )}

      {error ? <Text style={styles.error}>{error}</Text> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: spacing.sm },
  loadingLabel: { ...typography.body, color: palette.textMuted },
  title: { ...typography.h1, color: palette.text },
  card: {
    backgroundColor: palette.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: palette.border,
    padding: spacing.md,
    gap: spacing.xs,
  },
  rowLabel: { ...typography.small, color: palette.textMuted, marginTop: spacing.xs },
  rowValue: { ...typography.body, color: palette.text, fontWeight: "600" },
  fallback: {
    backgroundColor: palette.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: palette.border,
    padding: spacing.md,
    gap: spacing.xs,
  },
  fallbackTitle: { ...typography.h3, color: palette.text },
  fallbackBody: { ...typography.body, color: palette.textMuted },
  error: { ...typography.body, color: palette.danger },
});
