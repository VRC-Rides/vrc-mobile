import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Switch, Text, View } from "react-native";

import { ApiError } from "@/api/client";
import { listMyOrganizations, type Organization } from "@/api/organizations";
import { createVehicle } from "@/api/vehicles";
import { Button } from "@/components/Button";
import { Screen } from "@/components/Screen";
import { TextField } from "@/components/TextField";
import { palette, radius, spacing, typography } from "@/theme/tokens";

const CATEGORIES = ["vintage", "classic", "retro"] as const;

export default function HostVehicleNewScreen(): JSX.Element {
  const router = useRouter();
  const [orgs, setOrgs] = useState<Organization[]>([]);
  const [orgId, setOrgId] = useState<number | null>(null);
  const [name, setName] = useState("");
  const [category, setCategory] = useState<string>(CATEGORIES[0]);
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [registration, setRegistration] = useState("");
  const [capacity, setCapacity] = useState("4");
  const [isActive, setIsActive] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      try {
        const list = await listMyOrganizations();
        setOrgs(list);
        if (list[0]) setOrgId(list[0].id);
      } catch (err) {
        setError(err instanceof ApiError ? err.message : "Failed to load organizations.");
      }
    })();
  }, []);

  async function handleSubmit(): Promise<void> {
    if (orgId == null) {
      setError("You need an organization first.");
      return;
    }
    if (!name.trim() || !registration.trim()) {
      setError("Name and registration number are required.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await createVehicle({
        organization: orgId,
        name: name.trim(),
        category,
        city: city.trim(),
        state: state.trim(),
        registration_number: registration.trim(),
        capacity: Math.max(1, Number(capacity) || 1),
        is_active: isActive,
      });
      router.replace("/host/vehicles");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not create vehicle.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Screen scroll>
      <Text style={styles.title}>Add vehicle</Text>

      {orgs.length > 1 ? (
        <View>
          <Text style={styles.label}>Organization</Text>
          <View style={styles.choices}>
            {orgs.map((o) => {
              const active = o.id === orgId;
              return (
                <Pressable
                  key={o.id}
                  onPress={() => setOrgId(o.id)}
                  style={[styles.choice, active && styles.choiceActive]}
                >
                  <Text style={[styles.choiceText, active && styles.choiceTextActive]}>{o.name}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : null}

      <TextField label="Name" value={name} onChangeText={setName} placeholder="1967 Mustang Fastback" />

      <Text style={styles.label}>Category</Text>
      <View style={styles.choices}>
        {CATEGORIES.map((c) => {
          const active = c === category;
          return (
            <Pressable
              key={c}
              onPress={() => setCategory(c)}
              style={[styles.choice, active && styles.choiceActive]}
            >
              <Text style={[styles.choiceText, active && styles.choiceTextActive]}>{c}</Text>
            </Pressable>
          );
        })}
      </View>

      <TextField label="City" value={city} onChangeText={setCity} autoCapitalize="words" />
      <TextField label="State" value={state} onChangeText={setState} autoCapitalize="words" />
      <TextField
        label="Registration number"
        value={registration}
        onChangeText={setRegistration}
        autoCapitalize="characters"
      />
      <TextField
        label="Capacity"
        value={capacity}
        onChangeText={setCapacity}
        keyboardType="number-pad"
      />

      <View style={styles.switchRow}>
        <Text style={styles.label}>Active (visible to customers)</Text>
        <Switch value={isActive} onValueChange={setIsActive} />
      </View>

      {error ? <Text style={styles.error}>{error}</Text> : null}

      <Button label="Create vehicle" onPress={handleSubmit} loading={submitting} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { ...typography.h1, color: palette.text },
  label: { ...typography.small, color: palette.text, fontWeight: "600", marginBottom: spacing.xs },
  error: { ...typography.body, color: palette.danger },
  choices: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  choice: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: palette.surface,
  },
  choiceActive: { borderColor: palette.primary, backgroundColor: palette.primary },
  choiceText: { ...typography.small, color: palette.text, textTransform: "capitalize" },
  choiceTextActive: { color: palette.primaryFg, fontWeight: "700" },
  switchRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
});
