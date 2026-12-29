import { Image, Pressable, Text, View } from "react-native";

import type { FreeWindow, Vehicle } from "@/api/vrc";
import { Button } from "@/components/Button";
import { Notice, useUi } from "@/components/UI";
import { dayLabel, localityText, money } from "@/lib/format";
import { sizedPhotos } from "@/lib/photos";
import { timeLabel } from "@/lib/times";
import { makeStyles, palette, useTokens } from "@/theme/tokens";

/** "Jan 1, 2027, 9:00 AM to Jan 3, 2027, 9:00 AM": the same way every other date in the app is written. */
export function windowLabel(w: FreeWindow): string {
  return `${dayLabel(w.start_date)}, ${timeLabel(w.start_time)} to ${dayLabel(w.end_date)}, ${timeLabel(w.end_time)}`;
}

/** When the chosen time is taken: the closest free dates for this car, and other cars free at exactly those times. One tap each. */
export function UnavailableOptions({
  message,
  nearest = [],
  alternatives = [],
  taken = true,
  onWindow,
  onCar,
}: {
  message?: string;
  nearest?: FreeWindow[];
  alternatives?: Vehicle[];
  /** False when the reason is not a taken time (for example a pickup time already past). */
  taken?: boolean;
  onWindow: (w: FreeWindow) => void;
  onCar: (car: Vehicle) => void;
}): React.JSX.Element {
  const ui = useUi();
  const styles = useStyles();
  const t = useTokens();
  return (
    <View style={styles.wrap}>
      <Notice tone="danger">{message || "This car is taken at that time."}</Notice>
      {nearest.length ? (
        <View style={styles.group}>
          <Text style={ui.h3}>Closest free dates for this car</Text>
          {nearest.map((w) => (
            <Button
              key={`${w.start_date}${w.start_time}`}
              variant="secondary"
              label={windowLabel(w)}
              onPress={() => onWindow(w)}
            />
          ))}
        </View>
      ) : null}
      {taken && !alternatives.length ? <Text style={ui.muted}>No other cars are free at these times close by.</Text> : null}
      {alternatives.length ? (
        <View style={styles.group}>
          <Text style={ui.h3}>Other cars free at these times</Text>
          {[...alternatives].sort((a, b) => (a.distance_km ?? Infinity) - (b.distance_km ?? Infinity)).map((c) => {
            const name = `${c.year} ${c.make} ${c.model}`.trim() || c.name;
            const photo = sizedPhotos(c.images, t.px(6))[0];
            const where = [c.distance_text, localityText(c)].filter(Boolean).join(", ");
            return (
              <Pressable key={c.id} onPress={() => onCar(c)} accessibilityRole="button" accessibilityLabel={`${name}, ${where}`} style={styles.car}>
                {photo ? <Image source={{ uri: photo }} style={styles.photo} accessibilityLabel={name} /> : <View style={styles.photo} />}
                <View style={styles.carText}>
                  <Text style={styles.carName}>{name}</Text>
                  <Text style={styles.meta}>{where}</Text>
                  <Text style={styles.price}>{c.daily_rate ? `${money(c.daily_rate, c.currency)} a day` : "On request"}</Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      ) : null}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  wrap: { gap: t.spacing.md },
  group: { gap: t.spacing.sm },
  car: { flexDirection: "row", gap: t.spacing.md, alignItems: "center", minHeight: t.controlTall, paddingVertical: t.spacing.xs },
  photo: { width: t.px(6), height: t.px(4.5), borderRadius: t.radius.sm, backgroundColor: palette.surfaceAlt },
  carText: { flex: 1, gap: t.px(0.05) },
  carName: { ...t.typography.bodyStrong, color: palette.text },
  meta: { ...t.typography.small, color: palette.textMuted },
  price: { ...t.typography.price, color: palette.text },
}));
