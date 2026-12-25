import { useRouter } from "expo-router";
import { useState } from "react";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";

import { cars, errorMessage, identity, type OwnerVehicle, type ReviewRecord } from "@/api/vrc";
import { useAuth } from "@/auth/AuthContext";
import { Button } from "@/components/Button";
import { Screen } from "@/components/Screen";
import { VerifyBanner } from "@/components/VerifyBanner";
import { Badge, Card, ErrorText, Line, ui } from "@/components/UI";
import { useLoad } from "@/hooks/useLoad";
import { downloadMyData } from "@/lib/exportData";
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
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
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
      <VerifyBanner />
      <Card>
        <Line label="Name" value={`${user.first_name} ${user.last_name}`.trim() || "Not given"} />
        <Line label="Email" value={user.email} />
        <Line label="Country" value={user.country === "CA" ? "Canada" : "United States"} />
      </Card>

      <Card>
        <Text style={ui.h3}>Identity</Text>
        <View style={styles.between}>
          <Text style={[ui.body, styles.flex]}>Driver&apos;s licence (to rent)</Text>
          <Badge status={statusOf(data?.licence)} label={data?.licence ? undefined : "Not added"} />
        </View>
        <View style={styles.between}>
          <Text style={[ui.body, styles.flex]}>Owner verification (to list)</Text>
          <Badge status={statusOf(data?.owner)} label={data?.owner ? undefined : "Not started"} />
        </View>
        {data?.licence?.rejection_reason || data?.owner?.rejection_reason ? (
          <Text style={ui.muted}>{data?.licence?.rejection_reason || data?.owner?.rejection_reason}</Text>
        ) : null}
        <Button label="Upload licence, ID or insurance" variant="secondary" onPress={() => router.push("/settings/documents")} />
      </Card>

      <Card>
        <Text style={ui.h3}>My cars</Text>
        {data?.myCars.length ? (
          data.myCars.map((c) => (
            <Pressable
              key={c.id}
              accessibilityRole="button"
              accessibilityLabel={`Edit ${c.year} ${c.make} ${c.model}`}
              onPress={() => router.push({ pathname: "/car/[id]", params: { id: String(c.id) } })}
              style={styles.between}
            >
              <Text style={[ui.body, styles.flex]}>
                {c.year} {c.make} {c.model}
                {c.daily_rate ? `, ${money(c.daily_rate, c.currency)} a day` : ""}
              </Text>
              <Badge status={c.is_listed ? "active" : "draft"} label={c.is_listed ? "Listed" : "Not listed"} />
            </Pressable>
          ))
        ) : (
          <Text style={ui.muted}>List your car at your own price. You choose instant book or requests.</Text>
        )}
        <Button label="List my car" onPress={() => router.push("/car/new")} />
      </Card>

      <View style={styles.linkGroup}>
        <NavRow label="Trips" onPress={() => router.push("/(tabs)/trips")} />
        <NavRow label="Buy & sell" onPress={() => router.push("/(tabs)/market")} />
        <NavRow label="Notifications" onPress={() => router.push("/settings/notifications")} />
        <NavRow label="Change password" onPress={() => router.push("/settings/password")} />
        <NavRow label="Payouts (Stripe)" onPress={() => openWeb("/dashboard/payouts")} />
        <NavRow label="Help" onPress={() => openWeb("/help")} />
        <NavRow label="Terms" onPress={() => openWeb("/terms")} />
        <NavRow label="Privacy" onPress={() => openWeb("/privacy")} />
      </View>

      <Card>
        <Text style={ui.h3}>Your data</Text>
        <Button
          label="Download my data"
          variant="secondary"
          loading={exporting}
          onPress={async () => {
            setExporting(true);
            setExportError(null);
            try {
              if ((await downloadMyData()) === "saved") Alert.alert("Saved", "Your data file was saved in the app.");
            } catch (err) {
              setExportError(errorMessage(err));
            } finally {
              setExporting(false);
            }
          }}
        />
        <ErrorText message={exportError} />
        <Button label="Delete my account" variant="ghost" onPress={() => router.push("/settings/delete")} />
      </Card>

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
