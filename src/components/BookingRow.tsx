import { Pressable, StyleSheet, Text, View } from "react-native";

import type { Booking } from "@/api/vrc";
import { Badge } from "@/components/UI";
import { localDate, money } from "@/lib/format";
import { palette, radius, spacing, typography } from "@/theme/tokens";

export function BookingRow({ b, onPress }: { b: Booking; onPress: () => void }): JSX.Element {
  const dates = `${localDate(b.start_at, b.timezone)} – ${localDate(b.end_at, b.timezone)}`;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${b.vehicle_name}, ${dates}`}
      style={styles.row}
    >
      <View style={styles.flex}>
        <Text style={styles.title}>{b.vehicle_name}</Text>
        <Text style={styles.meta}>{dates}</Text>
        {b.viewer_role === "owner" ? <Text style={styles.meta}>Renter: {b.renter_name}</Text> : null}
      </View>
      <View style={styles.right}>
        <Badge status={b.status} />
        <Text style={styles.amount}>{money(b.total_amount, b.currency)}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    gap: spacing.sm,
    backgroundColor: palette.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: palette.border,
    padding: spacing.md,
  },
  flex: { flex: 1, gap: 2 },
  right: { alignItems: "flex-end", gap: spacing.xs },
  title: { ...typography.h3, color: palette.text },
  meta: { ...typography.small, color: palette.textMuted },
  amount: { ...typography.body, color: palette.text, fontWeight: "600" },
});
