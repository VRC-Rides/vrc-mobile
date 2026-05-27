import { Link, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, Image, ScrollView, StyleSheet, Text, View } from "react-native";

import { ApiError } from "@/api/client";
import { getVehicle } from "@/api/vehicles";
import { Button } from "@/components/Button";
import { ErrorState } from "@/components/ErrorState";
import { Screen } from "@/components/Screen";
import { palette, radius, spacing, typography } from "@/theme/tokens";
import type { Vehicle } from "@/types/api";

export default function VehicleDetailScreen(): JSX.Element {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [vehicle, setVehicle] = useState<Vehicle | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    void (async () => {
      setLoading(true);
      setError(null);
      try {
        const v = await getVehicle(id);
        setVehicle(v);
      } catch (err) {
        setError(err instanceof ApiError ? err.message : "Vehicle not found.");
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  if (loading) {
    return (
      <Screen>
        <View style={styles.center}>
          <ActivityIndicator color={palette.primary} />
        </View>
      </Screen>
    );
  }

  if (error || !vehicle) {
    return (
      <Screen>
        <ErrorState message={error ?? "Vehicle not found."} />
      </Screen>
    );
  }

  const firstImage = vehicle.images?.[0]?.url;
  const subtitle = [vehicle.city, vehicle.state].filter(Boolean).join(", ");

  return (
    <Screen padded={false} scroll>
      {firstImage ? (
        <Image source={{ uri: firstImage }} style={styles.hero} resizeMode="cover" />
      ) : (
        <View style={[styles.hero, styles.heroPlaceholder]}>
          <Text style={styles.placeholderText}>{vehicle.category}</Text>
        </View>
      )}

      <View style={styles.body}>
        <Text style={styles.kicker}>{vehicle.category}</Text>
        <Text style={styles.title}>{vehicle.name}</Text>
        <Text style={styles.subtitle}>{subtitle || "Location coming soon"}</Text>

        <View style={styles.metaRow}>
          <MetaPill label="Capacity" value={`${vehicle.capacity} seats`} />
          <MetaPill label="Status" value={vehicle.is_active ? "Available" : "Inactive"} />
        </View>

        {vehicle.images && vehicle.images.length > 1 ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.gallery}>
            {vehicle.images.map((img) => (
              <Image
                key={img.id}
                source={{ uri: img.url }}
                style={styles.thumb}
                resizeMode="cover"
              />
            ))}
          </ScrollView>
        ) : null}

        <Link
          href={{ pathname: "/booking/request", params: { vehicleId: String(vehicle.id) } }}
          asChild
        >
          <Button label="Request booking" />
        </Link>
      </View>
    </Screen>
  );
}

function MetaPill({ label, value }: { label: string; value: string }): JSX.Element {
  return (
    <View style={styles.pill}>
      <Text style={styles.pillLabel}>{label}</Text>
      <Text style={styles.pillValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  hero: { width: "100%", aspectRatio: 16 / 10 },
  heroPlaceholder: {
    backgroundColor: palette.headerBg,
    alignItems: "center",
    justifyContent: "center",
  },
  placeholderText: { color: palette.accent, ...typography.h2 },
  body: { padding: spacing.md, gap: spacing.md },
  kicker: {
    ...typography.small,
    color: palette.accent,
    fontWeight: "700",
    letterSpacing: 2,
  },
  title: { ...typography.h1, color: palette.text },
  subtitle: { ...typography.body, color: palette.textMuted },
  metaRow: { flexDirection: "row", gap: spacing.sm, flexWrap: "wrap" },
  pill: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    backgroundColor: palette.surface,
    borderWidth: 1,
    borderColor: palette.border,
  },
  pillLabel: { ...typography.small, color: palette.textMuted },
  pillValue: { ...typography.body, color: palette.text, fontWeight: "600" },
  gallery: { marginTop: spacing.sm },
  thumb: { width: 120, height: 80, borderRadius: radius.md, marginRight: spacing.sm },
});
