import { useEffect, useMemo, useState } from "react";
import { Modal, Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import type { BusyRange } from "@/api/vrc";
import { Button } from "@/components/Button";
import { shortRange } from "@/lib/filters";
import { addDays, isoDay } from "@/lib/format";
import { makeStyles, palette, useTokens } from "@/theme/tokens";

const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
const MONTHS_SHOWN = 12;

interface Props {
  visible: boolean;
  start: string;
  end: string;
  /** Called with the chosen pickup and return day when Done is pressed. */
  onDone: (start: string, end: string) => void;
  onClose: () => void;
  /** Days the car is booked or blocked. They cannot be chosen. */
  busy?: BusyRange[];
  /** Today as YYYY-MM-DD. Days before it are not available. */
  today?: string;
  /** Which date the sheet is about, for its title. */
  title?: string;
}

function dayList(year: number, month: number): (string | null)[] {
  const first = new Date(Date.UTC(year, month, 1)).getUTCDay();
  const days = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const cells: (string | null)[] = Array(first).fill(null);
  for (let d = 1; d <= days; d++) cells.push(`${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`);
  return cells;
}

function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000);
}

/** Pickup then return, on scrolling months in a full-width sheet with a fixed bottom row. */
export function RangeCalendar({ visible, start, end, onDone, onClose, busy = [], today: todayProp, title = "Choose dates" }: Props): React.JSX.Element {
  const styles = useStyles();
  const t = useTokens();
  const insets = useSafeAreaInsets();
  const today = todayProp ?? isoDay(new Date());
  const [from, setFrom] = useState(start);
  const [to, setTo] = useState(end);

  useEffect(() => {
    if (visible) {
      setFrom(start);
      setTo(end);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const blocked = useMemo(() => {
    const set = new Set<string>();
    for (const b of busy) for (let d = b.start_date; d <= b.end_date && set.size < 4000; d = addDays(d, 1)) set.add(d);
    return set;
  }, [busy]);

  function crossesBusy(a: string, b: string): boolean {
    for (let d = addDays(a, 1); d < b; d = addDays(d, 1)) if (blocked.has(d)) return true;
    return false;
  }

  function pick(day: string): void {
    if (day < today || blocked.has(day)) return;
    if (!from || to || day <= from || crossesBusy(from, day)) {
      // The first tap, or a new start after a full choice, or a day before pickup: this day is the pickup.
      setFrom(day);
      setTo("");
    } else {
      setTo(day);
    }
  }

  const [ty = 2026, tm = 1] = today.split("-").map(Number);
  const months = Array.from({ length: MONTHS_SHOWN }, (_, i) => {
    const d = new Date(Date.UTC(ty, tm - 1 + i, 1));
    return { year: d.getUTCFullYear(), month: d.getUTCMonth() };
  });
  // The key only appears when a shown day is booked.
  const anyBooked = months.some((m) => dayList(m.year, m.month).some((day) => day !== null && blocked.has(day)));
  const cell = Math.floor((t.width - 2 * t.gutter) / 7);
  const days = from && to ? daysBetween(from, to) : 0;

  function done(): void {
    if (!from) return onClose();
    onDone(from, to || addDays(from, 1));
  }

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View style={[styles.root, { paddingTop: insets.top }]}>
        <View style={styles.head}>
          <Text style={styles.title} accessibilityRole="header">
            {title}
          </Text>
          <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close calendar" style={styles.closeBtn}>
            <Text style={styles.closeText}>Cancel</Text>
          </Pressable>
        </View>
        <Text style={styles.hint}>{!from || to ? "Choose the pickup day." : "Now choose the return day."}</Text>
        {anyBooked ? (
          <View style={styles.key}>
            <View style={[styles.swatch, { backgroundColor: palette.dangerBg }]} />
            <Text style={styles.keyText}>Booked</Text>
          </View>
        ) : null}
        <View style={[styles.weekRow, { paddingHorizontal: t.gutter }]}>
          {WEEKDAYS.map((d) => (
            <Text key={d} style={[styles.weekday, { width: cell }]}>
              {d}
            </Text>
          ))}
        </View>
        <ScrollView style={styles.scroll} contentContainerStyle={{ paddingHorizontal: t.gutter, paddingBottom: t.spacing.lg }}>
          {months.map((m) => (
            <View key={`${m.year}-${m.month}`} style={styles.month}>
              <Text style={styles.monthName} accessibilityRole="header">
                {MONTH_NAMES[m.month]} {m.year}
              </Text>
              <View style={styles.grid}>
                {dayList(m.year, m.month).map((day, i) => {
                  if (!day) return <View key={`e${i}`} style={{ width: cell, height: cell }} />;
                  const past = day < today;
                  const booked = blocked.has(day);
                  const isStart = day === from;
                  const isEnd = day === to;
                  const inside = !!from && !!to && day > from && day < to;
                  const off = past || booked;
                  const n = Number(day.slice(8));
                  return (
                    <View key={day} style={[{ width: cell, height: cell }, inside ? styles.band : null, isStart && to ? styles.bandStart : null, isEnd ? styles.bandEnd : null]}>
                      <Pressable
                        onPress={() => pick(day)}
                        disabled={off}
                        accessibilityRole="button"
                        accessibilityLabel={`${MONTH_NAMES[m.month]} ${n}, ${m.year}${booked ? ", booked" : past ? ", past" : ""}${isStart ? ", pickup" : ""}${isEnd ? ", return" : ""}`}
                        accessibilityState={{ disabled: off, selected: isStart || isEnd }}
                        style={[styles.day, booked ? styles.booked : null, isStart || isEnd ? styles.picked : null]}
                      >
                        <Text style={[styles.dayText, past ? styles.past : null, booked ? styles.bookedText : null, isStart || isEnd ? styles.pickedText : null]}>{n}</Text>
                      </Pressable>
                    </View>
                  );
                })}
              </View>
            </View>
          ))}
        </ScrollView>
        <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, t.spacing.md) }]}>
          <View style={styles.barText}>
            <Text style={styles.dates}>{from ? shortRange(from, to) || shortRange(from, "") : "No dates yet"}</Text>
            <Text style={styles.count}>{days ? `${days} ${days === 1 ? "day" : "days"}` : " "}</Text>
          </View>
          <Pressable
            onPress={() => {
              setFrom("");
              setTo("");
            }}
            accessibilityRole="button"
            accessibilityLabel="Clear dates"
            style={styles.clearBtn}
          >
            <Text style={styles.clear}>Clear</Text>
          </Pressable>
          <View style={styles.done}>
            <Button label="Done" onPress={done} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const useStyles = makeStyles((t) => ({
  root: { flex: 1, backgroundColor: palette.bg },
  head: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: t.gutter, minHeight: t.controlTall },
  title: { ...t.typography.h1, color: palette.text, flex: 1 },
  closeBtn: { minHeight: t.control, justifyContent: "center", paddingLeft: t.spacing.md },
  closeText: { ...t.typography.body, color: palette.text, textDecorationLine: "underline" },
  hint: { ...t.typography.body, color: palette.textMuted, paddingHorizontal: t.gutter },
  key: { flexDirection: "row", alignItems: "center", gap: t.spacing.sm, paddingHorizontal: t.gutter, paddingVertical: t.spacing.sm },
  swatch: { width: t.px(1), height: t.px(1), borderRadius: t.radius.sm, borderWidth: 1, borderColor: palette.border },
  keyText: { ...t.typography.small, color: palette.textMuted },
  weekRow: { flexDirection: "row", borderBottomWidth: 1, borderBottomColor: palette.border, paddingBottom: t.spacing.xs },
  weekday: { ...t.typography.small, color: palette.textMuted, textAlign: "center" },
  scroll: { flex: 1 },
  month: { paddingTop: t.spacing.md },
  monthName: { ...t.typography.h3, color: palette.text, paddingBottom: t.spacing.sm },
  grid: { flexDirection: "row", flexWrap: "wrap" },
  band: { backgroundColor: palette.panelMuted },
  bandStart: { backgroundColor: palette.panelMuted, borderTopLeftRadius: t.px(3), borderBottomLeftRadius: t.px(3) },
  bandEnd: { backgroundColor: palette.panelMuted, borderTopRightRadius: t.px(3), borderBottomRightRadius: t.px(3) },
  day: { flex: 1, margin: 1, alignItems: "center", justifyContent: "center", borderRadius: t.radius.md },
  dayText: { ...t.typography.body, color: palette.text },
  past: { color: "#B9B2AD" },
  booked: { backgroundColor: palette.dangerBg },
  bookedText: { color: palette.textMuted },
  picked: { backgroundColor: palette.primary },
  pickedText: { color: palette.primaryFg, fontFamily: t.typography.bodyStrong.fontFamily },
  bar: {
    flexDirection: "row",
    alignItems: "center",
    gap: t.spacing.md,
    borderTopWidth: 1,
    borderTopColor: palette.border,
    paddingHorizontal: t.gutter,
    paddingTop: t.spacing.md,
    backgroundColor: palette.bg,
  },
  barText: { flex: 1 },
  dates: { ...t.typography.bodyStrong, color: palette.text },
  count: { ...t.typography.small, color: palette.textMuted },
  clearBtn: { minHeight: t.control, justifyContent: "center" },
  clear: { ...t.typography.body, color: palette.text, textDecorationLine: "underline" },
  done: { minWidth: t.px(7) },
}));
