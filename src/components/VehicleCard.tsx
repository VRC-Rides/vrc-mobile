import { Link } from "expo-router";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";

import { palette, radius, spacing, typography } from "@/theme/tokens";
import type { Vehicle } from "@/types/api";

interface VehicleCardProps {
  vehicle: Vehicle;
}

export function VehicleCard({ vehicle }: VehicleCardProps): JSX.Element {
  const firstImage = vehicle.images?.[0]?.url;
  const subtitle = [vehicle.city, vehicle.state].filter(Boolean).join(", ");
  return (
    <Link href={`/vehicle/${vehicle.id}`} asChild>
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={`${vehicle.name} in ${subtitle || "unknown city"}`}
        style={({ pressed }) => [styles.card, pressed && styles.pressed]}
      >
        {firstImage ? (
          <Image source={{ uri: firstImage }} style={styles.image} resizeMode="cover" />
        ) : (
          <View style={[styles.image, styles.imagePlaceholder]}>
            <Text style={styles.placeholderText}>{vehicle.category || "Vehicle"}</Text>
          </View>
        )}
        <View style={styles.body}>
          <Text style={styles.title} numberOfLines={1}>
            {vehicle.name}
          </Text>
          <Text style={styles.subtitle} numberOfLines={1}>
            {subtitle || "Location coming soon"}
          </Text>
          <Text style={styles.category}>{vehicle.category}</Text>
        </View>
      </Pressable>
    </Link>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: palette.surface,
    borderRadius: radius.lg,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: palette.border,
  },
  pressed: { opacity: 0.85 },
  image: { width: "100%", aspectRatio: 16 / 10 },
  imagePlaceholder: {
    backgroundColor: palette.bg,
    alignItems: "center",
    justifyContent: "center",
  },
  placeholderText: { color: palette.textMuted, ...typography.small },
  body: { padding: spacing.md, gap: spacing.xs },
  title: { ...typography.h3, color: palette.text },
  subtitle: { ...typography.body, color: palette.textMuted },
  category: { ...typography.small, color: palette.accent, fontWeight: "600" },
});
