import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, Text, View } from "react-native";

import { listVehicles } from "@/api/vehicles";
import { ApiError } from "@/api/client";
import { ErrorState } from "@/components/ErrorState";
import { Screen } from "@/components/Screen";
import { TextField } from "@/components/TextField";
import { VehicleCard } from "@/components/VehicleCard";
import { palette, spacing, typography } from "@/theme/tokens";
import type { Vehicle } from "@/types/api";

export default function BrowseScreen(): JSX.Element {
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [city, setCity] = useState("");

  const fetchVehicles = useCallback(async (filterCity: string): Promise<void> => {
    setError(null);
    try {
      const data = await listVehicles(filterCity ? { city: filterCity } : undefined);
      setVehicles(data);
    } catch (err) {
      const message =
        err instanceof ApiError ? err.message : "Could not load vehicles.";
      setError(message);
    }
  }, []);

  useEffect(() => {
    void (async () => {
      setLoading(true);
      await fetchVehicles("");
      setLoading(false);
    })();
  }, [fetchVehicles]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchVehicles(city);
    setRefreshing(false);
  }, [city, fetchVehicles]);

  const onSubmitCity = useCallback(() => {
    void (async () => {
      setLoading(true);
      await fetchVehicles(city.trim());
      setLoading(false);
    })();
  }, [city, fetchVehicles]);

  return (
    <Screen padded={false}>
      <View style={styles.searchBar}>
        <TextField
          label="Search by city"
          value={city}
          onChangeText={setCity}
          placeholder="Austin, Hyderabad…"
          returnKeyType="search"
          onSubmitEditing={onSubmitCity}
          autoCapitalize="words"
        />
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={palette.primary} />
        </View>
      ) : error ? (
        <ErrorState message={error} onRetry={onSubmitCity} />
      ) : vehicles.length === 0 ? (
        <View style={styles.center}>
          <Text style={styles.empty}>No vehicles match these filters yet.</Text>
        </View>
      ) : (
        <FlatList
          data={vehicles}
          keyExtractor={(v) => String(v.id)}
          renderItem={({ item }) => <VehicleCard vehicle={item} />}
          contentContainerStyle={styles.list}
          ItemSeparatorComponent={() => <View style={{ height: spacing.md }} />}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  searchBar: { padding: spacing.md, gap: spacing.sm, backgroundColor: palette.bg },
  list: { padding: spacing.md, paddingTop: 0 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: spacing.lg },
  empty: { ...typography.body, color: palette.textMuted, textAlign: "center" },
});
