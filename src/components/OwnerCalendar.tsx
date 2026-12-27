import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";

import { cars, type CalendarEntry } from "@/api/vrc";
import { Button } from "@/components/Button";
import { DateField } from "@/components/DateField";
import { TextField } from "@/components/TextField";
import { Card, Chip, Empty, ErrorText, Loading, useUi } from "@/components/UI";
import { useAction, useLoad } from "@/hooks/useLoad";
import { addDays, dayLabel, isoDay } from "@/lib/format";
import { dayMap, ENTRY_STATUS, kindsPresent, monthGrid } from "@/lib/ownerCalendar";
import { fonts, makeStyles, palette, useTokens } from "@/theme/tokens";

const WEEK = ["S", "M", "T", "W", "T", "F", "S"];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

const useStyles = makeStyles((t) => ({
  wrap: { gap: t.spacing.md },
  nav: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  navBtn: { minHeight: t.control, minWidth: t.control, justifyContent: "center", alignItems: "center" },
  month: { ...t.typography.h3, color: palette.text },
  grid: { flexDirection: "row", flexWrap: "wrap" },
  cell: { width: `${100 / 7}%`, minHeight: t.control, alignItems: "center", justifyContent: "center" },
  head: { ...t.typography.small, color: palette.textMuted },
  dayBox: { width: "88%", minHeight: t.control * 0.85, alignItems: "center", justifyContent: "center", borderRadius: t.radius.sm },
  booked: { backgroundColor: palette.primary },
  blocked: { backgroundColor: palette.surfaceAlt, borderWidth: 1, borderColor: palette.borderStrong },
  dayText: { ...t.typography.body, color: palette.text },
  pastText: { color: "#B9B2AD" },
  bookedText: { color: palette.primaryFg, fontFamily: fonts.semibold },
  key: { flexDirection: "row", gap: t.spacing.lg, flexWrap: "wrap" },
  keyItem: { flexDirection: "row", gap: t.spacing.sm, alignItems: "center" },
  swatch: { width: t.px(1), height: t.px(1), borderRadius: t.radius.sm },
  entry: { gap: t.spacing.xs },
}));

function when(e: CalendarEntry): string {
  return e.start_date === e.end_date ? dayLabel(e.start_date) : `${dayLabel(e.start_date)} to ${dayLabel(e.end_date)}`;
}

/** Bookings and blocked days of the owner's cars in one month view. Pass carId to fix the car; otherwise pick one. */
export function OwnerCalendar({ carId }: { carId?: number }): React.JSX.Element {
  const ui = useUi();
  const styles = useStyles();
  const t = useTokens();
  const router = useRouter();
  const now = new Date();
  const today = isoDay(now);
  const [ym, setYm] = useState({ y: now.getFullYear(), m: now.getMonth() });
  const [picked, setPicked] = useState<number | null>(carId ?? null);
  const grid = monthGrid(ym.y, ym.m);
  const { data, loading, error, reload } = useLoad(() => cars.ownerCalendar(grid.first, grid.last), [grid.first]);
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [reason, setReason] = useState("");
  const action = useAction();

  const list = data?.cars ?? [];
  const current = carId ?? picked ?? list[0]?.id ?? null;
  const entries = (data?.entries ?? []).filter((e) => e.vehicle_id === current);
  // An empty month: look up to 180 days ahead for the next booking, so the owner can jump to it.
  const emptyMonth = !!data && current != null && entries.length === 0;
  const ahead = useLoad(
    async () => (emptyMonth ? cars.ownerCalendar(addDays(grid.last, 1), addDays(grid.last, 180)) : null),
    [grid.last, emptyMonth, current],
  );
  const nextBooking = emptyMonth
    ? (ahead.data?.entries ?? [])
        .filter((e) => e.vehicle_id === current && e.kind === "booking")
        .sort((a, b) => a.start_date.localeCompare(b.start_date))[0]
    : undefined;
  const days = current != null ? dayMap(data?.entries ?? [], current) : {};
  const kinds = current != null ? kindsPresent(data?.entries ?? [], current) : [];

  const step = (by: number): void => {
    const d = new Date(ym.y, ym.m + by, 1);
    setYm({ y: d.getFullYear(), m: d.getMonth() });
  };

  async function block(): Promise<void> {
    if (current == null) return;
    if (!start || !end) return action.setError("Choose the first and last day.");
    if (end < start) return action.setError("The last day cannot be before the first day.");
    const ok = await action.run(() => cars.addBlockedDate(current, { start_date: start, end_date: end, reason }));
    if (ok !== undefined) {
      setStart("");
      setEnd("");
      setReason("");
      await reload();
    }
  }

  return (
    <View style={styles.wrap}>
      {!carId && list.length > 1 ? (
        <View style={ui.row}>
          {list.map((c) => (
            <Chip key={c.id} label={c.name} selected={c.id === current} onPress={() => setPicked(c.id)} />
          ))}
        </View>
      ) : null}
      {error && !data ? (
        <>
          <ErrorText message="The calendar could not be loaded." />
          <Button label="Try again" variant="secondary" onPress={reload} />
        </>
      ) : null}
      {loading && !data ? <Loading /> : null}
      {data && !list.length ? <Empty title="No cars yet" body="Bookings and blocked days show here once you list a car." /> : null}
      {data && list.length ? (
        <>
          <View style={styles.nav}>
            <Pressable accessibilityRole="button" accessibilityLabel="Previous month" onPress={() => step(-1)} style={styles.navBtn}>
              <Ionicons name="chevron-back-outline" size={t.icon} color={palette.text} />
            </Pressable>
            <Text style={styles.month} accessibilityRole="header">
              {MONTHS[ym.m]} {ym.y}
            </Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Next month" onPress={() => step(1)} style={styles.navBtn}>
              <Ionicons name="chevron-forward-outline" size={t.icon} color={palette.text} />
            </Pressable>
          </View>
          <View style={styles.grid}>
            {WEEK.map((w, i) => (
              <View key={i} style={styles.cell}>
                <Text style={styles.head}>{w}</Text>
              </View>
            ))}
            {grid.cells.map((day, i) => {
              const e = day ? days[day] : undefined;
              const past = !!day && !e && day < today;
              return (
                <View key={i} style={styles.cell}>
                  {day ? (
                    <View
                      style={[styles.dayBox, e?.kind === "booking" ? styles.booked : null, e?.kind === "blocked" ? styles.blocked : null]}
                      accessible
                      accessibilityLabel={`${day}${e ? (e.kind === "booking" ? ", booked" : ", blocked") : past ? ", past" : ""}`}
                    >
                      <Text style={[styles.dayText, past ? styles.pastText : null, e?.kind === "booking" ? styles.bookedText : null]}>{Number(day.slice(8))}</Text>
                    </View>
                  ) : null}
                </View>
              );
            })}
          </View>
          {kinds.length ? (
            <View style={styles.key}>
              {kinds.includes("booking") ? (
                <View style={styles.keyItem}>
                  <View style={[styles.swatch, styles.booked]} />
                  <Text style={ui.muted}>Booked</Text>
                </View>
              ) : null}
              {kinds.includes("blocked") ? (
                <View style={styles.keyItem}>
                  <View style={[styles.swatch, styles.blocked]} />
                  <Text style={ui.muted}>Blocked by you</Text>
                </View>
              ) : null}
            </View>
          ) : (
            <View>
              <Text style={ui.muted}>
                Nothing booked or blocked this month.
                {nextBooking
                  ? ` Next booking: ${new Date(`${nextBooking.start_date}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" })}.`
                  : ""}
              </Text>
              {nextBooking ? (
                <Button
                  label="Go to that month"
                  variant="ghost"
                  onPress={() => setYm({ y: Number(nextBooking.start_date.slice(0, 4)), m: Number(nextBooking.start_date.slice(5, 7)) - 1 })}
                />
              ) : null}
            </View>
          )}
          {entries.map((e) => (
            <Card key={`${e.kind}-${e.booking_id ?? e.block_id}-${e.start_date}`}>
              <View style={styles.entry}>
                <Text style={ui.body}>
                  {e.kind === "booking"
                    ? `${e.renter_first_name ?? "Renter"}: ${when(e)} (${ENTRY_STATUS[e.status ?? ""] ?? e.status})`
                    : `Blocked: ${when(e)}`}
                </Text>
                {e.kind === "booking" && e.booking_id ? (
                  <Button label="See trip" variant="ghost" onPress={() => router.push({ pathname: "/booking/[id]", params: { id: String(e.booking_id) } })} />
                ) : null}
                {e.kind === "blocked" && e.block_id && current != null ? (
                  <Button
                    label="Unblock"
                    variant="ghost"
                    onPress={async () => {
                      if ((await action.run(() => cars.removeBlockedDate(current, e.block_id as number))) !== undefined) await reload();
                    }}
                  />
                ) : null}
              </View>
            </Card>
          ))}
          <Card>
            <Text style={ui.h3}>Block days</Text>
            <Text style={ui.muted}>Renters cannot book blocked days.</Text>
            <DateField label="First day" value={start} onChange={setStart} minimumDate={now} />
            <DateField label="Last day" value={end} onChange={setEnd} minimumDate={start ? new Date(start + "T00:00:00") : now} />
            <TextField label="Reason (optional, private)" value={reason} onChangeText={setReason} />
            <ErrorText message={action.error} />
            <Button label="Block these days" onPress={block} loading={action.busy} />
          </Card>
          <Text style={ui.muted}>Today is {isoDay(now)}.</Text>
        </>
      ) : null}
    </View>
  );
}
