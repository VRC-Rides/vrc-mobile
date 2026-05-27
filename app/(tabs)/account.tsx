import { useRouter } from "expo-router";
import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { useAuth } from "@/auth/AuthContext";
import { Button } from "@/components/Button";
import { Screen } from "@/components/Screen";
import { palette, radius, spacing, typography } from "@/theme/tokens";

export default function AccountTab(): JSX.Element {
  const { user, logout } = useAuth();
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);

  async function handleSignOut(): Promise<void> {
    setSigningOut(true);
    await logout();
    router.replace("/");
  }

  return (
    <Screen scroll>
      <Text style={styles.title}>Account</Text>

      {user ? (
        <View style={styles.card}>
          <Row label="Email" value={user.email} />
          <Row label="Role" value={user.role} />
          <Row label="Country" value={user.country} />
          {user.organizations.length > 0 ? (
            <Row
              label="Organizations"
              value={user.organizations.map((o) => o.organization_name).join(", ")}
            />
          ) : null}
        </View>
      ) : (
        <Text style={styles.muted}>You&rsquo;re browsing as a guest.</Text>
      )}

      {user ? (
        <Button
          label="Sign out"
          onPress={handleSignOut}
          variant="danger"
          loading={signingOut}
        />
      ) : (
        <Button label="Sign in" onPress={() => router.push("/(auth)/login")} />
      )}
    </Screen>
  );
}

function Row({ label, value }: { label: string; value: string }): JSX.Element {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  title: { ...typography.h1, color: palette.text },
  card: {
    backgroundColor: palette.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: palette.border,
    padding: spacing.md,
    gap: spacing.sm,
  },
  row: { flexDirection: "row", justifyContent: "space-between" },
  rowLabel: { ...typography.body, color: palette.textMuted },
  rowValue: { ...typography.body, color: palette.text, fontWeight: "600" },
  muted: { ...typography.body, color: palette.textMuted },
});
