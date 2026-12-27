import { Image, Pressable, Text, View } from "react-native";

import type { Booking } from "@/api/vrc";
import { Badge } from "@/components/UI";
import { bookingBadgeLabel, localDate, money } from "@/lib/format";
import { makeStyles, palette } from "@/theme/tokens";

const useStyles = makeStyles((t) => ({
  row: {
    flexDirection: "row",
    // On a small phone or at large text the status and amount drop below the name instead of squeezing it.
    flexWrap: "wrap",
    gap: t.spacing.md,
    paddingVertical: t.px(1),
    borderBottomWidth: 1,
    borderBottomColor: palette.border,
  },
  photo: { width: t.px(6), height: t.px(4.5), borderRadius: t.radius.md, backgroundColor: palette.border },
  flex: { flex: 1, minWidth: t.px(8), gap: t.px(0.1) },
  // The same place on every row: under the car's details, the status first and the amount after it.
  status: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: t.spacing.sm, marginTop: t.spacing.xs },
  title: { ...t.typography.h3, color: palette.text },
  meta: { ...t.typography.small, color: palette.textMuted },
  amount: { ...t.typography.bodyStrong, color: palette.text },
}));

export function BookingRow({ b, onPress }: { b: Booking; onPress: () => void }): React.JSX.Element {
  const styles = useStyles();
  const dates = `${localDate(b.start_at, b.timezone)} to ${localDate(b.end_at, b.timezone)}`;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${b.vehicle_name}, ${dates}`} style={styles.row}>
      {b.vehicle_image ? (
        <Image source={{ uri: b.vehicle_image }} style={styles.photo} testID="trip-photo" accessibilityIgnoresInvertColors />
      ) : (
        <View style={styles.photo} testID="trip-photo-empty" />
      )}
      <View style={styles.flex}>
        <Text style={styles.title}>{b.vehicle_name}</Text>
        <Text style={styles.meta}>{dates}</Text>
        {b.viewer_role === "owner" ? <Text style={styles.meta}>Renter: {b.renter_name}</Text> : null}
        <View style={styles.status}>
          <Badge status={b.status} label={bookingBadgeLabel(b)} />
          <Text style={styles.amount}>{money(b.total_amount, b.currency)}</Text>
        </View>
      </View>
    </Pressable>
  );
}
