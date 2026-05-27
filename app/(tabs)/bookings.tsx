import { Link, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";

import { listBookings } from "@/api/bookings";
import { ApiError } from "@/api/client";
import { ErrorState } from "@/components/ErrorState";
import { Screen } from "@/components/Screen";
import { palette, radius, spacing, typography } from "@/theme/tokens";
import type { Booking } from "@/types/api";

export default function BookingsTab(): JSX.Element {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchBookings = useCallback(async () => {
    setError(null);
    try {
      const data = await listBookings();
      setBookings(data);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not load bookings.");
    }
  }, []);

  // Refresh whenever the tab is focused so newly created bookings show up.
  useFocusEffect(
    useCallback(() => {
      let active = true;
      void (async () => {
        setLoading(true);
        await fetchBookings();
        if (active) setLoading(false);
      })();
      return () => {
        active = false;
      };
    }, [fetchBookings]),
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchBookings();
    setRefreshing(false);
  }, [fetchBookings]);

  if (loading) {
    return (
      <Screen>
        <View style={styles.center}>
          <ActivityIndicator color={palette.primary} />
        </View>
      </Screen>
    );
  }

  if (error) {
    return (
      <Screen>
        <ErrorState message={error} onRetry={onRefresh} />
      </Screen>
    );
  }

  if (bookings.length === 0) {
    return (
      <Screen>
        <View style={styles.center}>
          <Text style={styles.emptyTitle}>No bookings yet</Text>
          <Text style={styles.emptyBody}>Find a vehicle in Browse and request your first ride.</Text>
        </View>
      </Screen>
    );
  }

  return (
    <Screen padded={false}>
      <FlatList
        data={bookings}
        keyExtractor={(b) => String(b.id)}
        contentContainerStyle={styles.list}
        ItemSeparatorComponent={() => <View style={{ height: spacing.sm }} />}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        renderItem={({ item }) => <BookingRow booking={item} />}
      />
    </Screen>
  );
}

function BookingRow({ booking }: { booking: Booking }): JSX.Element {
  return (
    <Link
      href={{ pathname: "/booking/[id]", params: { id: String(booking.id) } }}
      asChild
    >
      <Pressable
        accessibilityRole="link"
        style={({ pressed }) => [styles.card, pressed && styles.pressed]}
      >
        <View style={styles.cardHead}>
          <Text style={styles.cardTitle}>Booking #{booking.id}</Text>
          <StatusBadge status={booking.status} />
        </View>
        <Text style={styles.cardBody}>
          {booking.start_at.slice(0, 10)} → {booking.end_at.slice(0, 10)}
        </Text>
        <Text style={styles.cardMeta}>Total ${booking.total_amount}</Text>
      </Pressable>
    </Link>
  );
}

function StatusBadge({ status }: { status: Booking["status"] }): JSX.Element {
  const colors: Record<Booking["status"], { bg: string; fg: string }> = {
    created: { bg: palette.accent, fg: palette.headerBg },
    confirmed: { bg: palette.success, fg: palette.primaryFg },
    cancelled: { bg: palette.danger, fg: palette.primaryFg },
    completed: { bg: palette.border, fg: palette.text },
  };
  const c = colors[status];
  return (
    <View style={[styles.badge, { backgroundColor: c.bg }]}>
      <Text style={[styles.badgeText, { color: c.fg }]}>{status}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  list: { padding: spacing.md },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: spacing.lg },
  emptyTitle: { ...typography.h2, color: palette.text },
  emptyBody: { ...typography.body, color: palette.textMuted, textAlign: "center" },
  card: {
    backgroundColor: palette.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: palette.border,
    padding: spacing.md,
    gap: spacing.xs,
  },
  pressed: { opacity: 0.85 },
  cardHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  cardTitle: { ...typography.h3, color: palette.text },
  cardBody: { ...typography.body, color: palette.text },
  cardMeta: { ...typography.small, color: palette.textMuted },
  badge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.pill,
  },
  badgeText: { ...typography.small, fontWeight: "700", textTransform: "uppercase" },
});
