import { useCallback, useState } from "react";
import { useFocusEffect } from "expo-router";
import { ActivityIndicator, FlatList, StyleSheet, Text, View } from "react-native";

import { ApiError } from "@/api/client";
import { approveKyc, denyKyc, listKyc, type KYCProfile } from "@/api/kyc";
import { Button } from "@/components/Button";
import { ErrorState } from "@/components/ErrorState";
import { Screen } from "@/components/Screen";
import { palette, radius, spacing, typography } from "@/theme/tokens";

export default function AdminKycScreen(): JSX.Element {
  const [profiles, setProfiles] = useState<KYCProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const fetchProfiles = useCallback(async () => {
    setError(null);
    try {
      setProfiles(await listKyc());
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not load KYC profiles.");
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      void (async () => {
        setLoading(true);
        await fetchProfiles();
        if (active) setLoading(false);
      })();
      return () => {
        active = false;
      };
    }, [fetchProfiles]),
  );

  async function act(id: number, action: "approve" | "deny"): Promise<void> {
    setBusyId(id);
    setError(null);
    try {
      const updated = action === "approve" ? await approveKyc(id) : await denyKyc(id);
      setProfiles((prev) => prev.map((p) => (p.id === id ? updated : p)));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Action failed.");
    } finally {
      setBusyId(null);
    }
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

  if (error && profiles.length === 0) {
    return (
      <Screen>
        <ErrorState message={error} onRetry={() => void fetchProfiles()} />
      </Screen>
    );
  }

  return (
    <Screen padded={false}>
      <FlatList
        data={profiles}
        keyExtractor={(p) => String(p.id)}
        contentContainerStyle={styles.list}
        ItemSeparatorComponent={() => <View style={{ height: spacing.sm }} />}
        ListHeaderComponent={
          error ? <Text style={styles.error}>{error}</Text> : null
        }
        ListEmptyComponent={
          <View style={styles.center}>
            <Text style={styles.muted}>No KYC submissions.</Text>
          </View>
        }
        renderItem={({ item }) => (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>{item.user_email ?? `User ${item.user}`}</Text>
            <Text style={styles.muted}>
              {item.document_type}: {item.document_number}
            </Text>
            <Text style={styles.status}>Status: {item.status}</Text>
            {item.status === "pending" ? (
              <View style={styles.actions}>
                <Button
                  label="Approve"
                  onPress={() => act(item.id, "approve")}
                  loading={busyId === item.id}
                  style={styles.flex}
                />
                <Button
                  label="Deny"
                  variant="danger"
                  onPress={() => act(item.id, "deny")}
                  loading={busyId === item.id}
                  style={styles.flex}
                />
              </View>
            ) : null}
          </View>
        )}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { padding: spacing.md },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: spacing.lg },
  muted: { ...typography.body, color: palette.textMuted },
  error: { ...typography.body, color: palette.danger, marginBottom: spacing.sm },
  card: {
    backgroundColor: palette.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: palette.border,
    padding: spacing.md,
    gap: spacing.xs,
  },
  cardTitle: { ...typography.h3, color: palette.text },
  status: { ...typography.small, color: palette.accent, fontWeight: "700" },
  actions: { flexDirection: "row", gap: spacing.sm, marginTop: spacing.xs },
  flex: { flex: 1 },
});
