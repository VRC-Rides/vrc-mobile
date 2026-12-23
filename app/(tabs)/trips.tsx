import { useRouter } from "expo-router";
import { useState } from "react";
import { FlatList, RefreshControl, StyleSheet, View } from "react-native";

import { bookings, rows, type Booking } from "@/api/vrc";
import { BookingRow } from "@/components/BookingRow";
import { Button } from "@/components/Button";
import { ErrorState } from "@/components/ErrorState";
import { Empty, Loading, Notice, Segmented } from "@/components/UI";
import { useLoad } from "@/hooks/useLoad";
import { openWeb } from "@/lib/links";
import { palette, spacing } from "@/theme/tokens";

type Side = "renter" | "owner";

/** Trips I'm taking, and bookings of my own cars (requests to accept, upcoming trips). */
export default function TripsScreen(): JSX.Element {
  const router = useRouter();
  const [side, setSide] = useState<Side>("renter");
  const { data, loading, error, reload } = useLoad<Booking[]>(
    async () => rows(await bookings.list({ as: side })),
    [side],
  );
  const requests = side === "owner" ? (data ?? []).filter((b) => b.status === "requested").length : 0;

  if (error && !data) return <ErrorState message={error} onRetry={reload} />;

  return (
    <FlatList
      style={styles.list}
      contentContainerStyle={styles.content}
      data={data ?? []}
      keyExtractor={(b) => String(b.id)}
      refreshControl={<RefreshControl refreshing={loading && !!data} onRefresh={reload} />}
      ListHeaderComponent={
        <View style={styles.header}>
          <Segmented<Side>
            options={[
              { value: "renter", label: "Renting" },
              { value: "owner", label: "My cars" },
            ]}
            value={side}
            onChange={setSide}
          />
          {requests ? (
            <Notice tone="warning">
              {requests} request{requests === 1 ? "" : "s"} waiting for your answer. Requests expire after 24 hours.
            </Notice>
          ) : null}
        </View>
      }
      ListEmptyComponent={
        loading ? (
          <Loading />
        ) : side === "renter" ? (
          <Empty
            title="No trips yet"
            body="Find a classic to drive this weekend."
            action={<Button label="Explore cars" onPress={() => router.push("/(tabs)/explore")} />}
          />
        ) : (
          <Empty
            title="No bookings of your cars yet"
            body="List your car with your own price. The guided listing opens on the web."
            action={<Button label="List my car" onPress={() => openWeb("/dashboard/my-cars/new")} />}
          />
        )
      }
      renderItem={({ item }) => (
        <BookingRow b={item} onPress={() => router.push({ pathname: "/booking/[id]", params: { id: String(item.id) } })} />
      )}
      ItemSeparatorComponent={() => <View style={{ height: spacing.sm }} />}
    />
  );
}

const styles = StyleSheet.create({
  list: { backgroundColor: palette.bg },
  content: { padding: spacing.md },
  header: { gap: spacing.md, marginBottom: spacing.md },
});
