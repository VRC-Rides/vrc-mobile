import { useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";

import { getBooking } from "@/api/bookings";
import { ApiError } from "@/api/client";
import { ErrorState } from "@/components/ErrorState";
import { Screen } from "@/components/Screen";
import { palette, radius, spacing, typography } from "@/theme/tokens";
import type { Booking } from "@/types/api";

export default function BookingDetailScreen(): JSX.Element {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [booking, setBooking] = useState<Booking | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchBooking = useCallback(async () => {
    if (!id) return;
    setError(null);
    try {
      const b = await getBooking(id);
      setBooking(b);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Booking not found.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void fetchBooking();
  }, [fetchBooking]);

  if (loading) {
    return (
      <Screen>
        <View style={styles.center}>
          <ActivityIndicator color={palette.primary} />
        </View>
      </Screen>
    );
  }

  if (error || !booking) {
    return (
      <Screen>
        <ErrorState message={error ?? "Booking not found."} onRetry={fetchBooking} />
      </Screen>
    );
  }

  return (
    <Screen scroll>
      <Text style={styles.title}>Booking #{booking.id}</Text>
      <Text style={styles.status}>Status: {booking.status}</Text>

      <View style={styles.card}>
        <Row label="Vehicle" value={`#${booking.vehicle}`} />
        <Row label="Package" value={`#${booking.package}`} />
        <Row label="Start" value={booking.start_at.replace("T", " ").slice(0, 16)} />
        <Row label="End" value={booking.end_at.replace("T", " ").slice(0, 16)} />
        <Row label="City" value={booking.city ?? "—"} />
        <Row label="Total" value={`$${booking.total_amount}`} />
      </View>

      <Text style={styles.note}>
        If you just paid, status may take a few seconds to update — payments are confirmed via
        gateway webhooks. Pull to refresh, or check again shortly.
      </Text>
    </Screen>
  );
}

function Row({ label, value }: { label: string; value: string }): JSX.Element {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  title: { ...typography.h1, color: palette.text },
  status: { ...typography.body, color: palette.accent, fontWeight: "700" },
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
  note: { ...typography.small, color: palette.textMuted },
});
