import { useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { cars, identity, type OwnerVehicle, type ReviewRecord } from "@/api/vrc";
import { useAuth } from "@/auth/AuthContext";
import { Button } from "@/components/Button";
import { Screen } from "@/components/Screen";
import { Badge, Card, Line, Title, ui } from "@/components/UI";
import { useLoad } from "@/hooks/useLoad";
import { money } from "@/lib/format";
import { openWeb } from "@/lib/links";
import { palette, radius, spacing, typography } from "@/theme/tokens";

function NavRow({ label, onPress }: { label: string; onPress: () => void }): JSX.Element {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="link"
      style={({ pressed }) => [styles.navRow, pressed ? styles.navRowPressed : null]}
    >
      <Text style={styles.navRowText}>{label}</Text>
      <Text style={styles.navRowChevron}>›</Text>
    </Pressable>
  );
}

function statusOf(r: ReviewRecord | null | undefined): string {
  return r ? r.status : "not_started";
}

/** Profile, identity status, my cars, and links to the web for longer forms. */
export default function AccountTab(): JSX.Element {
  const { user, logout } = useAuth();
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);
  const { data } = useLoad<{ licence: ReviewRecord | null; owner: ReviewRecord | null; myCars: OwnerVehicle[] }>(
    async () => {
      const [licence, owner, myCars] = await Promise.all([
        identity.myLicence(),
        identity.myVerification(),
        cars.mine().catch(() => [] as OwnerVehicle[]),
      ]);
      return { licence, owner, myCars };
    },
    [user?.id],
  );

  if (!user) return <Screen><Text style={ui.muted}>You&rsquo;re browsing as a guest.</Text></Screen>;

  return (
    <Screen scroll>
      <Title>Account</Title>
      <Card>
        <Line label="Name" value={`${user.first_name} ${user.last_name}`.trim() || "—"} />
        <Line label="Email" value={user.email} />
        <Line label="Country" value={user.country === "CA" ? "Canada" : "United States"} />
      </Card>

      <Card>
        <Text style={ui.h3}>Identity</Text>
        <View style={styles.between}>
          <Text style={ui.body}>Driver&apos;s licence (to rent)</Text>
          <Badge status={statusOf(data?.licence)} label={data?.licence ? undefined : "Not added"} />
        </View>
        <View style={styles.between}>
          <Text style={ui.body}>Owner verification (to list)</Text>
          <Badge status={statusOf(data?.owner)} label={data?.owner ? undefined : "Not started"} />
        </View>
        {data?.licence?.rejection_reason || data?.owner?.rejection_reason ? (
          <Text style={ui.muted}>{data?.licence?.rejection_reason || data?.owner?.rejection_reason}</Text>
        ) : null}
        <Button label="Upload documents on the web" variant="secondary" onPress={() => openWeb("/dashboard/identity")} />
      </Card>

      <Card>
        <Text style={ui.h3}>My cars</Text>
        {data?.myCars.length ? (
          data.myCars.map((c) => (
            <View key={c.id} style={styles.between}>
              <Text style={[ui.body, styles.flex]}>
                {c.year} {c.make} {c.model}
                {c.daily_rate ? ` · ${money(c.daily_rate, c.currency)}/day` : ""}
              </Text>
              <Badge status={c.is_listed ? "active" : "draft"} label={c.is_listed ? "Listed" : "Not listed"} />
            </View>
          ))
        ) : (
          <Text style={ui.muted}>List your car at your own price. You choose instant book or requests.</Text>
        )}
        <Button label="List my car" onPress={() => openWeb("/dashboard/my-cars/new")} />
      </Card>

      <View style={styles.linkGroup}>
        <NavRow label="Trips" onPress={() => router.push("/(tabs)/trips")} />
        <NavRow label="Buy & sell" onPress={() => router.push("/(tabs)/market")} />
        <NavRow label="Payouts (Stripe)" onPress={() => openWeb("/dashboard/payouts")} />
        <NavRow label="Help" onPress={() => openWeb("/help")} />
        <NavRow label="Terms" onPress={() => openWeb("/terms")} />
        <NavRow label="Privacy" onPress={() => openWeb("/privacy")} />
      </View>

      <Button
        label="Sign out"
        variant="secondary"
        loading={signingOut}
        onPress={async () => {
          setSigningOut(true);
          await logout();
          router.replace("/");
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  between: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: spacing.sm },
  flex: { flex: 1 },
  linkGroup: {
    backgroundColor: palette.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: palette.border,
    overflow: "hidden",
  },
  navRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.md,
    minHeight: 52,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: palette.border,
  },
  navRowPressed: { backgroundColor: palette.bg },
  navRowText: { ...typography.body, color: palette.text },
  navRowChevron: { ...typography.h3, color: palette.textMuted },
});
