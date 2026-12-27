import { useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { RefreshControl, SectionList, Text, View } from "react-native";

import { bookings, rows, type Booking } from "@/api/vrc";
import { useAuth } from "@/auth/AuthContext";
import { BookingRow } from "@/components/BookingRow";
import { Button } from "@/components/Button";
import { LoginPrompt, PageHeader } from "@/components/Chrome";
import { ErrorState } from "@/components/ErrorState";
import { TodoList, useTodo, visibleTodo } from "@/components/TodoList";
import { Empty, Loading, Notice, Segmented } from "@/components/UI";
import { useLoad, useReloadOnFocus } from "@/hooks/useLoad";
import { tripSections } from "@/lib/tripStages";
import { makeStyles, palette } from "@/theme/tokens";

type Side = "renter" | "owner";

/** Todo kinds about trips; the rest show on the Account and Sell tabs. */
const TRIP_KINDS = [
  "booking_request",
  "payment_due",
  "trip_starting",
  "trip_ending",
  "check_in_needed",
  "check_out_needed",
  "claim_to_answer",
  "review_to_write",
  "license_needed",
];

const useStyles = makeStyles((t) => ({
  root: { flex: 1, backgroundColor: palette.bg },
  list: { backgroundColor: palette.bg },
  content: { paddingHorizontal: t.gutter, paddingBottom: t.spacing.xl, width: "100%", maxWidth: t.px(46), alignSelf: "center" },
  header: { gap: t.spacing.md, marginBottom: t.spacing.sm },
  sectionHead: { ...t.typography.h3, color: palette.text, backgroundColor: palette.bg, paddingTop: t.spacing.md, paddingBottom: t.spacing.xs },
}));

/** Trips I'm taking, and bookings of my own cars (requests to accept, upcoming trips). */
export default function TripsScreen(): React.JSX.Element {
  const styles = useStyles();
  const { user } = useAuth();
  if (!user) {
    return (
      <View style={styles.root}>
        <PageHeader title="Trips" />
        <LoginPrompt text="Log in to see your trips and the bookings of your cars." next="/(tabs)/trips" />
      </View>
    );
  }
  return <TripsList />;
}

function TripsList(): React.JSX.Element {
  const styles = useStyles();
  const router = useRouter();
  const [side, setSide] = useState<Side>("renter");
  const { data, loading, error, reload } = useLoad<Booking[]>(async () => {
    return rows(await bookings.list({ as: side }));
  }, [side]);
  // Needs action first (an owner's requests lead), then upcoming, then past.
  const sections = tripSections(data ?? []);
  // Requests on my cars that wait for my answer, shown also on the Renting side so they are not missed.
  const waiting = useLoad<number>(
    async () => rows(await bookings.list({ as: "owner" })).filter((b) => b.status === "requested").length,
    [],
  );
  const reloadWaiting = waiting.reload;
  const reloadAll = useCallback(async () => {
    await Promise.all([reload(), reloadWaiting()]);
  }, [reload, reloadWaiting]);
  useReloadOnFocus(reloadAll);
  const todo = useTodo();
  const hasTodo = visibleTodo(todo.items, TRIP_KINDS).length > 0;
  const requests = side === "owner" ? (data ?? []).filter((b) => b.status === "requested").length : waiting.data ?? 0;

  return (
    <View style={styles.root}>
      <PageHeader title="Trips" />
      {error && !data ? (
        <ErrorState message={error} onRetry={reload} />
      ) : (
        <SectionList
          style={styles.list}
          contentContainerStyle={styles.content}
          sections={sections}
          stickySectionHeadersEnabled={false}
          renderSectionHeader={({ section }) => (
            <Text style={styles.sectionHead} accessibilityRole="header">
              {section.title}
            </Text>
          )}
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
              <TodoList items={todo.items} kinds={TRIP_KINDS} />
              {requests && !hasTodo ? (
                <Notice tone="warning">
                  {requests} request{requests === 1 ? "" : "s"} waiting for your answer{side === "renter" ? " on your cars" : ""}. Requests
                  expire after 24 hours.
                </Notice>
              ) : null}
              {requests && !hasTodo && side === "renter" ? (
                <Button label={requests === 1 ? "See the request" : "See the requests"} variant="secondary" onPress={() => setSide("owner")} />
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
                body="List your car at your own price."
                action={<Button label="List it for rent" onPress={() => router.push("/car/new")} />}
              />
            )
          }
          renderItem={({ item }) => (
            <BookingRow b={item} onPress={() => router.push({ pathname: "/booking/[id]", params: { id: String(item.id) } })} />
          )}
        />
      )}
    </View>
  );
}
