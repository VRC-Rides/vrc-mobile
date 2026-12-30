import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { RefreshControl, SectionList, Text, View } from "react-native";

import { bookings, cars, rows, type Booking, type TodoItem } from "@/api/vrc";
import { useAuth } from "@/auth/AuthContext";
import { BookingRow } from "@/components/BookingRow";
import { Button } from "@/components/Button";
import { LoginPrompt, PageHeader } from "@/components/Chrome";
import { ErrorState } from "@/components/ErrorState";
import { TodoList, useTodo, visibleTodo } from "@/components/TodoList";
import { Empty, Loading, Notice, Segmented } from "@/components/UI";
import { useLoad, useReloadOnFocus } from "@/hooks/useLoad";
import { tripSections } from "@/lib/tripStages";
import { savedTrips, tripTokenFor, type SavedTrip } from "@/lib/tripToken";
import { makeStyles, palette } from "@/theme/tokens";

type Side = "renter" | "owner";
let lastSide: Side = "renter";

/** Todo kinds about trips; the rest show on the Account and Sell tabs. Each side shows only its own work. */
const BOTH_KINDS = [
  "trip_starting",
  "trip_ending",
  "check_in_needed",
  "check_out_needed",
  "difference_to_accept",
  "claim_to_answer",
  "review_to_write",
];
const KINDS: Record<Side, string[]> = {
  renter: [
    "payment_due",
    "license_needed",
    "deposit_card_needed",
    ...BOTH_KINDS,
  ],
  owner: ["booking_request", ...BOTH_KINDS],
};

/** The owner side when only owner work is waiting; null when both or neither side has work. */
function sideNeedingAction(items: TodoItem[]): Side | null {
  const mine = (side: Side): boolean =>
    visibleTodo(
      items,
      KINDS[side].filter((k) => !BOTH_KINDS.includes(k)),
    ).length > 0;
  return mine("owner") && !mine("renter") ? "owner" : null;
}

const useStyles = makeStyles((t) => ({
  root: { flex: 1, backgroundColor: palette.bg },
  list: { backgroundColor: palette.bg },
  content: {
    paddingHorizontal: t.gutter,
    paddingBottom: t.spacing.xl,
    width: "100%",
    maxWidth: t.px(46),
    alignSelf: "center",
  },
  header: { gap: t.spacing.md, marginBottom: t.spacing.sm },
  sectionHead: {
    ...t.typography.h3,
    color: palette.text,
    backgroundColor: palette.bg,
    paddingTop: t.spacing.md,
    paddingBottom: t.spacing.xs,
  },
}));

/** Trips I'm taking, and bookings of my own cars (requests to accept, upcoming trips). */
export default function TripsScreen(): React.JSX.Element {
  const styles = useStyles();
  const { user } = useAuth();
  if (!user) {
    return (
      <View style={styles.root}>
        <PageHeader title="Trips" />
        <GuestTrips />
        <LoginPrompt
          text="Log in to see your trips and the bookings of your cars."
          next="/(tabs)/trips"
        />
      </View>
    );
  }
  return <TripsList />;
}

/** Trips booked as a guest on this phone, each opened with its private link. */
function GuestTrips(): React.JSX.Element | null {
  const styles = useStyles();
  const router = useRouter();
  const [list, setList] = useState<SavedTrip[]>([]);
  useEffect(() => {
    void savedTrips().then(setList);
  }, []);
  if (!list.length) return null;
  return (
    <View style={styles.content}>
      <Text style={styles.sectionHead} accessibilityRole="header">
        Your guest trips
      </Text>
      {list.map((t) => (
        <Button
          key={t.bookingId}
          label={t.title || `Trip ${t.bookingId}`}
          variant="secondary"
          onPress={async () => {
            const token = await tripTokenFor(t.bookingId);
            if (token) router.push(`/trip/${token}` as never);
          }}
        />
      ))}
    </View>
  );
}

function TripsList(): React.JSX.Element {
  const styles = useStyles();
  const router = useRouter();
  const todo = useTodo();
  // Opens on the side that needs action; otherwise on the side used last (Renting at first).
  const { as } = useLocalSearchParams<{ as?: string }>();
  const [chosen, setChosen] = useState<Side | null>(
    as === "owner" ? "owner" : null,
  );
  // "Requests and bookings" in the menu opens the owner side, even when this tab is already open.
  useEffect(() => {
    if (as === "owner") setChosen("owner");
  }, [as]);
  // An owner who has never rented sees hosting only: no renting switch, no renter wording.
  const { data: ever } = useLoad<{ cars: number; trips: number }>(
    async () => ({
      cars: (await cars.mine().catch(() => [])).length,
      trips: rows(await bookings.list({ as: "renter" }).catch(() => [])).length,
    }),
    [],
  );
  const hostOnly = !!ever && ever.cars > 0 && ever.trips === 0;
  const side: Side = hostOnly
    ? "owner"
    : (chosen ??
      (todo.loaded ? (sideNeedingAction(todo.items) ?? lastSide) : lastSide));
  const setSide = (s: Side): void => {
    lastSide = s;
    setChosen(s);
  };
  const { data, loading, error, reload } = useLoad<Booking[]>(async () => {
    return rows(await bookings.list({ as: side }));
  }, [side]);
  // Needs action first (an owner's requests lead), then upcoming, then past.
  const sections = tripSections(data ?? []);
  useReloadOnFocus(reload);
  const { data: mine } = useLoad<number>(
    async () => (await cars.mine().catch(() => [])).length,
    [],
  );
  const requests =
    side === "owner"
      ? (data ?? []).filter(
          (b) =>
            b.status === "requested" || (b.status === "held" && b.can_accept),
        ).length
      : 0;
  const hasTodo = visibleTodo(todo.items, KINDS[side]).length > 0;

  return (
    <View style={styles.root}>
      <PageHeader title={hostOnly ? "Requests and bookings" : "Trips"} />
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
          refreshControl={
            <RefreshControl refreshing={loading && !!data} onRefresh={reload} />
          }
          ListHeaderComponent={
            <View style={styles.header}>
              {hostOnly ? null : (
                <Segmented<Side>
                  options={[
                    { value: "renter", label: "Renting" },
                    { value: "owner", label: "Bookings of my cars" },
                  ]}
                  value={side}
                  onChange={setSide}
                />
              )}
              <TodoList items={todo.items} kinds={KINDS[side]} />
              {requests && !hasTodo ? (
                <Notice tone="warning">
                  {requests} request{requests === 1 ? "" : "s"} waiting for your
                  answer. Requests expire after 24 hours.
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
                action={
                  <Button
                    label="Explore cars"
                    onPress={() => router.push("/(tabs)/explore")}
                  />
                }
              />
            ) : mine ? (
              <Empty title="No bookings of your cars yet." />
            ) : (
              <Empty
                title="No bookings of your cars yet"
                body="List your car at your own price."
                action={
                  <Button
                    label="List it for rent"
                    onPress={() => router.push("/car/new")}
                  />
                }
              />
            )
          }
          renderItem={({ item }) => (
            <BookingRow
              b={item}
              onPress={() =>
                router.push({
                  pathname: "/booking/[id]",
                  params: { id: String(item.id) },
                })
              }
            />
          )}
        />
      )}
    </View>
  );
}
