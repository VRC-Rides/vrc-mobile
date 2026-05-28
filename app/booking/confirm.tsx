import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { createBooking, getQuote, type BookingQuote } from "@/api/bookings";
import { ApiError } from "@/api/client";
import { Button } from "@/components/Button";
import { Screen } from "@/components/Screen";
import { palette, radius, spacing, typography } from "@/theme/tokens";

/**
 * Step 2 of the booking flow: review and create the Booking server-side. The
 * Booking is created in CREATED status (server-authoritative price + atomic
 * conflict check). On success we route to the Payment step with the new id.
 */
export default function ConfirmBookingScreen(): JSX.Element {
  const router = useRouter();
  const params = useLocalSearchParams<{
    vehicleId?: string;
    packageId?: string;
    start?: string;
    end?: string;
  }>();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [quote, setQuote] = useState<BookingQuote | null>(null);

  const vehicleId = Number(params.vehicleId);
  const packageId = Number(params.packageId);
  const start = params.start ?? "";
  const end = params.end ?? "";

  useEffect(() => {
    if (!packageId || !start || !end) return;
    void (async () => {
      try {
        setQuote(
          await getQuote({
            packageId,
            startAt: `${start}T00:00:00Z`,
            endAt: `${end}T23:59:59Z`,
          }),
        );
      } catch {
        setQuote(null);
      }
    })();
  }, [packageId, start, end]);

  async function handleConfirm(): Promise<void> {
    if (!vehicleId || !packageId || !start || !end) {
      setError("Booking details are incomplete.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const booking = await createBooking({
        vehicle: vehicleId,
        package: packageId,
        // Backend expects datetime — append time-of-day so dates work.
        start_at: `${start}T00:00:00Z`,
        end_at: `${end}T23:59:59Z`,
      });
      router.replace({
        pathname: "/booking/payment",
        params: { bookingId: String(booking.id) },
      });
    } catch (err) {
      const message =
        err instanceof ApiError ? err.message : "Could not create your booking.";
      setError(message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Screen scroll>
      <Text style={styles.title}>Review your booking</Text>

      <View style={styles.card}>
        <Row label="Start" value={start} />
        <Row label="End" value={end} />
        <Row label="Package" value={`#${packageId}`} />
        <Row label="Vehicle" value={`#${vehicleId}`} />
      </View>

      {quote ? (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Price</Text>
          <Row
            label={`${quote.currency} ${quote.base_price} × ${quote.days} day${quote.days === 1 ? "" : "s"}`}
            value={`${quote.currency} ${quote.subtotal}`}
          />
          {Number(quote.service_fee) > 0 ? (
            <Row label="Service fee" value={`${quote.currency} ${quote.service_fee}`} />
          ) : null}
          {Number(quote.deposit) > 0 ? (
            <Row label="Refundable deposit" value={`${quote.currency} ${quote.deposit}`} />
          ) : null}
          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>Total</Text>
            <Text style={styles.totalValue}>
              {quote.currency} {quote.total}
            </Text>
          </View>
        </View>
      ) : (
        <Text style={styles.note}>
          Final total is calculated by our system at checkout. The next step is payment.
        </Text>
      )}

      {error ? <Text style={styles.error}>{error}</Text> : null}

      <Button label="Confirm and continue to payment" onPress={handleConfirm} loading={submitting} />
    </Screen>
  );
}

function Row({ label, value }: { label: string; value: string }): JSX.Element {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value || "—"}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  title: { ...typography.h1, color: palette.text },
  card: {
    backgroundColor: palette.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: palette.border,
    padding: spacing.md,
    gap: spacing.sm,
  },
  row: { flexDirection: "row", justifyContent: "space-between" },
  rowLabel: { ...typography.body, color: palette.textMuted },
  rowValue: { ...typography.body, color: palette.text, fontWeight: "600" },
  cardTitle: { ...typography.h3, color: palette.text },
  totalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: palette.border,
    paddingTop: spacing.sm,
  },
  totalLabel: { ...typography.body, color: palette.text, fontWeight: "700" },
  totalValue: { ...typography.body, color: palette.text, fontWeight: "700" },
  note: { ...typography.small, color: palette.textMuted },
  error: { ...typography.body, color: palette.danger },
});
