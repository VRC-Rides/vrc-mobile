import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from "react-native";

import { listPackages } from "@/api/bookings";
import { ApiError } from "@/api/client";
import { getAvailableSlots, getVehicle } from "@/api/vehicles";
import { Button } from "@/components/Button";
import { ErrorState } from "@/components/ErrorState";
import { Screen } from "@/components/Screen";
import { TextField } from "@/components/TextField";
import { palette, radius, spacing, typography } from "@/theme/tokens";
import type { AvailableSlot, Package, Vehicle } from "@/types/api";

/**
 * Step 1 of the booking flow: pick package + dates. We fetch suggested
 * available slots from the backend so the user doesn't pick conflicting dates;
 * server-side conflict check is the authoritative guard on submit.
 */
export default function RequestBookingScreen(): JSX.Element {
  const router = useRouter();
  const { vehicleId } = useLocalSearchParams<{ vehicleId: string }>();

  const [vehicle, setVehicle] = useState<Vehicle | null>(null);
  const [packages, setPackages] = useState<Package[]>([]);
  const [slots, setSlots] = useState<AvailableSlot[]>([]);
  const [packageId, setPackageId] = useState<number | null>(null);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!vehicleId) return;
    void (async () => {
      setLoading(true);
      setError(null);
      try {
        const [v, pkgs, suggested] = await Promise.all([
          getVehicle(vehicleId),
          listPackages(),
          getAvailableSlots(vehicleId, { limit: 5, slot_days: 3 }),
        ]);
        setVehicle(v);
        const activePackages = pkgs.filter((p) => p.is_active);
        setPackages(activePackages);
        if (activePackages.length > 0) setPackageId(activePackages[0]!.id);
        setSlots(suggested);
        const first = suggested[0];
        if (first) {
          setStartDate(first.start_date);
          setEndDate(first.end_date);
        }
      } catch (err) {
        setError(err instanceof ApiError ? err.message : "Could not load booking details.");
      } finally {
        setLoading(false);
      }
    })();
  }, [vehicleId]);

  const dateError = useMemo(() => {
    if (!startDate || !endDate) return null;
    return startDate > endDate ? "End date must be on or after the start date." : null;
  }, [startDate, endDate]);

  function handleContinue(): void {
    if (!vehicle || packageId == null || !startDate || !endDate || dateError) return;
    router.push({
      pathname: "/booking/confirm",
      params: {
        vehicleId: String(vehicle.id),
        packageId: String(packageId),
        start: startDate,
        end: endDate,
      },
    });
  }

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

  return (
    <Screen scroll>
      <Text style={styles.title}>Request booking</Text>
      <Text style={styles.subtitle}>{vehicle.name}</Text>

      <Text style={styles.sectionLabel}>Package</Text>
      <FlatList
        data={packages}
        horizontal
        keyExtractor={(p) => String(p.id)}
        showsHorizontalScrollIndicator={false}
        ItemSeparatorComponent={() => <View style={{ width: spacing.sm }} />}
        renderItem={({ item }) => {
          const active = item.id === packageId;
          return (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              onPress={() => setPackageId(item.id)}
              style={[styles.packageCard, active && styles.packageCardActive]}
            >
              <Text style={[styles.packageName, active && styles.packageNameActive]}>
                {item.name}
              </Text>
              <Text style={[styles.packageMeta, active && styles.packageMetaActive]}>
                ${item.base_price} · {item.duration_minutes} min
              </Text>
            </Pressable>
          );
        }}
        ListEmptyComponent={
          <Text style={styles.empty}>No packages available right now.</Text>
        }
      />

      <Text style={styles.sectionLabel}>Dates</Text>
      <TextField
        label="Start (YYYY-MM-DD)"
        value={startDate}
        onChangeText={setStartDate}
        placeholder="2026-06-01"
        autoCapitalize="none"
      />
      <TextField
        label="End (YYYY-MM-DD)"
        value={endDate}
        onChangeText={setEndDate}
        placeholder="2026-06-04"
        autoCapitalize="none"
        error={dateError}
      />

      {slots.length > 0 ? (
        <View style={styles.suggestedWrap}>
          <Text style={styles.sectionLabel}>Suggested available slots</Text>
          {slots.map((slot, idx) => (
            <Pressable
              key={`${slot.start_date}-${slot.end_date}-${idx}`}
              onPress={() => {
                setStartDate(slot.start_date);
                setEndDate(slot.end_date);
              }}
              style={styles.slot}
            >
              <Text style={styles.slotText}>
                {slot.start_date} → {slot.end_date}
              </Text>
            </Pressable>
          ))}
        </View>
      ) : null}

      <Button
        label="Continue to confirm"
        onPress={handleContinue}
        disabled={!packageId || !startDate || !endDate || !!dateError}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  title: { ...typography.h1, color: palette.text },
  subtitle: { ...typography.body, color: palette.textMuted },
  sectionLabel: {
    ...typography.small,
    color: palette.text,
    fontWeight: "700",
    letterSpacing: 1,
    textTransform: "uppercase",
    marginTop: spacing.sm,
  },
  packageCard: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: palette.surface,
    minWidth: 140,
  },
  packageCardActive: { borderColor: palette.primary, backgroundColor: palette.primary },
  packageName: { ...typography.body, color: palette.text, fontWeight: "600" },
  packageNameActive: { color: palette.primaryFg },
  packageMeta: { ...typography.small, color: palette.textMuted },
  packageMetaActive: { color: palette.primaryFg, opacity: 0.85 },
  empty: { ...typography.body, color: palette.textMuted },
  suggestedWrap: { gap: spacing.xs },
  slot: {
    padding: spacing.sm + 2,
    backgroundColor: palette.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: palette.border,
  },
  slotText: { ...typography.body, color: palette.text },
});
