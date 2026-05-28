import { Link, useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { ActivityIndicator, FlatList, StyleSheet, Text, View } from "react-native";

import { ApiError } from "@/api/client";
import { listVehicles } from "@/api/vehicles";
import { Button } from "@/components/Button";
import { ErrorState } from "@/components/ErrorState";
import { Screen } from "@/components/Screen";
import { palette, radius, spacing, typography } from "@/theme/tokens";
import type { Vehicle } from "@/types/api";

export default function HostVehiclesScreen(): JSX.Element {
  const router = useRouter();
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchVehicles = useCallback(async () => {
    setError(null);
    try {
      // Authenticated host gets their org vehicles back from this endpoint.
      setVehicles(await listVehicles());
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not load vehicles.");
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      void (async () => {
        setLoading(true);
        await fetchVehicles();
        if (active) setLoading(false);
      })();
      return () => {
        active = false;
      };
    }, [fetchVehicles]),
  );

  return (
    <Screen padded={false}>
      <View style={styles.header}>
        <Text style={styles.title}>My vehicles</Text>
        <Button label="Add vehicle" onPress={() => router.push("/host/vehicle-new")} />
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={palette.primary} />
        </View>
      ) : error ? (
        <ErrorState message={error} onRetry={() => void fetchVehicles()} />
      ) : vehicles.length === 0 ? (
        <View style={styles.center}>
          <Text style={styles.muted}>No vehicles yet. Add your first one.</Text>
        </View>
      ) : (
        <FlatList
          data={vehicles}
          keyExtractor={(v) => String(v.id)}
          contentContainerStyle={styles.list}
          ItemSeparatorComponent={() => <View style={{ height: spacing.sm }} />}
          renderItem={({ item }) => (
            <Link href={`/vehicle/${item.id}`} asChild>
              <View style={styles.card}>
                <Text style={styles.cardTitle}>{item.name}</Text>
                <Text style={styles.muted}>
                  {[item.city, item.state].filter(Boolean).join(", ") || "—"} · {item.category}
                </Text>
                <Text style={[styles.status, { color: item.is_active ? palette.success : palette.textMuted }]}>
                  {item.is_active ? "Active" : "Inactive"}
                </Text>
              </View>
            </Link>
          )}
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: spacing.md,
    gap: spacing.sm,
  },
  title: { ...typography.h1, color: palette.text },
  list: { padding: spacing.md, paddingTop: 0 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: spacing.lg },
  muted: { ...typography.body, color: palette.textMuted },
  card: {
    backgroundColor: palette.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: palette.border,
    padding: spacing.md,
    gap: spacing.xs,
  },
  cardTitle: { ...typography.h3, color: palette.text },
  status: { ...typography.small, fontWeight: "700" },
});
