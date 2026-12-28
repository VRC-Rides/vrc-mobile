import { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";

import { cars, type BusyRange } from "@/api/vrc";
import { RangeCalendar } from "@/components/RangeCalendar";
import { boxDay } from "@/lib/filters";
import { makeStyles, palette } from "@/theme/tokens";

interface Props {
  start: string;
  end: string;
  onChange: (start: string, end: string) => void;
  /** The car whose booked days are shown in the calendar. */
  carId?: number;
  startLabel?: string;
  endLabel?: string;
  /** Days with no pickup or return possible, from the car's availability. When given, they replace the older booked-days list. */
  busyDays?: BusyRange[];
}

/** Two bordered fields side by side, Pickup and Return; both open the same calendar sheet. */
export function DateRangeFields({ start, end, onChange, carId, startLabel = "Pickup date", endLabel = "Return date", busyDays }: Props): React.JSX.Element {
  const styles = useStyles();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<BusyRange[]>([]);

  useEffect(() => {
    if (carId == null || busyDays) return;
    let alive = true;
    Promise.resolve()
      .then(() => cars.calendar(carId))
      .then((r) => alive && setBusy(Array.isArray(r) ? r : []))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [carId, busyDays]);

  const field = (label: string, value: string): React.JSX.Element => (
    <View style={styles.cell}>
      <Text style={styles.label}>{label}</Text>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${value ? boxDay(value) : "not chosen"}`}
        style={({ pressed }) => [styles.box, pressed ? styles.pressed : null]}
      >
        <Text style={[styles.value, value ? null : styles.placeholder]}>
          {value ? boxDay(value) : "Add date"}
        </Text>
      </Pressable>
    </View>
  );

  return (
    <>
      <View style={styles.row}>
        {field(startLabel, start)}
        {field(endLabel, end)}
      </View>
      <RangeCalendar
        visible={open}
        start={start}
        end={end}
        busy={busyDays ?? busy}
        onClose={() => setOpen(false)}
        onDone={(s, e) => {
          setOpen(false);
          onChange(s, e);
        }}
      />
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
  placeholder: { color: palette.textMuted },
}));
