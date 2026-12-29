import { useState } from "react";
import { Modal, Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import type { PickupHours } from "@/api/vrc";
import { busyKeys, DEFAULT_HOURS, momentTaken, notPast, nowIn, pickupChoices, returnChoices, timeLabel, timeSlots, tripTaken } from "@/lib/times";
import type { Availability } from "@/api/vrc";
import { makeStyles, palette } from "@/theme/tokens";

interface Props {
  startDay: string;
  endDay: string;
  startTime: string;
  endTime: string;
  hours?: PickupHours;
  busy?: Availability["busy"];
  /** The car's time zone: today's list drops the times that have passed there. */
  timezone?: string;
  onChange: (startTime: string, endTime: string) => void;
}

/** Pickup time and return time: two boxes that open a list of times inside the owner's hours. Taken times are shown but cannot be chosen. */
export function TimeFields({ startDay, endDay, startTime, endTime, hours = DEFAULT_HOURS, busy = [], timezone, onChange }: Props): React.JSX.Element {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState<"start" | "end" | null>(null);
  const keys = busyKeys(busy);
  const free = (kind: "start" | "end"): Set<string> =>
    new Set(kind === "start" ? pickupChoices(startDay, hours, keys) : returnChoices(startDay, startTime, endDay, hours, keys));
  const now = nowIn(timezone);
  const choices = open ? free(open) : new Set<string>();
  const day = open === "start" ? startDay : endDay;

  const field = (kind: "start" | "end", label: string, value: string): React.JSX.Element => (
    <View style={styles.cell}>
      <Text style={styles.label}>{label}</Text>
      <Pressable
        onPress={() => setOpen(kind)}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${timeLabel(value)}`}
        style={({ pressed }) => [styles.box, pressed ? styles.pressed : null]}
      >
        <Text style={styles.value}>{timeLabel(value)}</Text>
      </Pressable>
    </View>
  );

  function pick(time: string): void {
    if (open === "start") {
      // A new pickup that would run into another trip, or land after the return, moves the return to the first free time after it.
      const ok = endDay > startDay || endTime > time;
      const clash = tripTaken(startDay, time, endDay, endTime, keys);
      if (ok && !clash) onChange(time, endTime);
      else {
        const next = returnChoices(startDay, time, endDay, hours, keys);
        onChange(time, next[0] ?? endTime);
      }
    } else onChange(startTime, time);
    setOpen(null);
  }

  return (
    <>
      <View style={styles.row}>
        {field("start", "Pickup time", startTime)}
        {field("end", "Return time", endTime)}
      </View>
      <Modal visible={open !== null} transparent animationType="slide" onRequestClose={() => setOpen(null)} statusBarTranslucent>
        <Pressable style={styles.scrim} onPress={() => setOpen(null)} accessibilityLabel="Close" />
        <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 0) + 8 }]}>
          <Text style={styles.sheetTitle} accessibilityRole="header">
            {open === "start" ? "Pickup time" : "Return time"}
          </Text>
          <ScrollView>
            {notPast(timeSlots(hours), day, now).map((time) => {
              const ok = choices.has(time) && !momentTaken(day, time, keys);
              const on = time === (open === "start" ? startTime : endTime);
              return (
                <Pressable
                  key={time}
                  disabled={!ok}
                  onPress={() => pick(time)}
                  accessibilityRole="button"
                  accessibilityLabel={ok ? timeLabel(time) : `${timeLabel(time)}, not available`}
                  accessibilityState={{ disabled: !ok, selected: on }}
                  style={styles.slot}
                >
                  <Text style={[styles.slotText, on ? styles.slotOn : null, ok ? null : styles.slotOff]}>{timeLabel(time)}</Text>
                  {ok ? null : <Text style={styles.slotNote}>Taken</Text>}
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      </Modal>
    </>
  );
}

const useStyles = makeStyles((t) => ({
  row: { flexDirection: "row", gap: t.spacing.sm },
  cell: { flex: 1, gap: t.spacing.xs },
  label: { ...t.typography.smallStrong, color: palette.text },
  box: {
    height: t.controlTall,
    borderWidth: 1,
    borderColor: palette.borderStrong,
    borderRadius: t.radius.md,
    paddingHorizontal: t.spacing.md,
    justifyContent: "center",
    backgroundColor: palette.surface,
  },
  pressed: { backgroundColor: palette.surfaceAlt },
  value: { ...t.typography.body, color: palette.text },
  scrim: { flex: 1, backgroundColor: "rgba(27,23,21,0.4)" },
  sheet: {
    maxHeight: "70%",
    backgroundColor: palette.bg,
    borderTopWidth: 1,
    borderTopColor: palette.border,
    paddingHorizontal: t.gutter,
    paddingTop: t.spacing.md,
  },
  sheetTitle: { ...t.typography.h3, color: palette.text, paddingBottom: t.spacing.sm },
  slot: {
    minHeight: t.control,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderTopWidth: 1,
    borderTopColor: palette.border,
  },
  slotText: { ...t.typography.body, color: palette.text },
  slotOn: { fontFamily: t.typography.bodyStrong.fontFamily, textDecorationLine: "underline" },
  slotOff: { color: palette.textMuted },
  slotNote: { ...t.typography.small, color: palette.textMuted },
}));
