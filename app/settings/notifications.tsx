import { useState } from "react";
import { Switch, Text, View } from "react-native";

import { notificationSettings, type NotificationSettings } from "@/api/account";
import { errorMessage } from "@/api/vrc";
import { ErrorState } from "@/components/ErrorState";
import { Screen } from "@/components/Screen";
import { Card, ErrorText, Loading, useUi } from "@/components/UI";
import { useLoad } from "@/hooks/useLoad";
import { makeStyles, palette } from "@/theme/tokens";

const ROWS: { key: keyof NotificationSettings; label: string; hint: string }[] = [
  { key: "push_booking_requests", label: "Booking requests", hint: "Someone asks to book your car." },
  { key: "push_booking_updates", label: "Booking approvals and updates", hint: "Approved, declined, canceled, confirmed." },
  { key: "push_messages", label: "Messages", hint: "A new message in your inbox." },
  { key: "push_offers", label: "Offers", hint: "Offers and counter-offers on cars for sale." },
  { key: "push_trip_reminders", label: "Trip reminders", hint: "Pickup and return reminders." },
];

export default function NotificationSettingsScreen(): React.JSX.Element {
  const ui = useUi();
  const styles = useStyles();
  const { data, loading, error, reload } = useLoad(() => notificationSettings.get(), []);
  const [overrides, setOverrides] = useState<Partial<NotificationSettings>>({});
  const [saveError, setSaveError] = useState<string | null>(null);

  if (loading && !data) return <Screen><Loading /></Screen>;
  if (error || !data) return <ErrorState message={error ?? undefined} onRetry={reload} />;

  const current = { ...data, ...overrides };

  async function toggle(key: keyof NotificationSettings, value: boolean): Promise<void> {
    setSaveError(null);
    setOverrides((o) => ({ ...o, [key]: value }));
    try {
      const saved = await notificationSettings.update({ [key]: value });
      setOverrides((o) => ({ ...o, ...saved }));
    } catch (err) {
      setOverrides((o) => ({ ...o, [key]: !value }));
      setSaveError(errorMessage(err));
    }
  }

  return (
    <Screen scroll>
      <Text style={ui.muted}>Choose which push notifications this account sends to your phone.</Text>
      <Card>
        {ROWS.map((r) => (
          <View key={r.key} style={styles.row}>
            <View style={styles.flex}>
              <Text style={ui.h3}>{r.label}</Text>
              <Text style={ui.muted}>{r.hint}</Text>
            </View>
            <Switch
              accessibilityLabel={r.label}
              value={current[r.key]}
              onValueChange={(v) => void toggle(r.key, v)}
              trackColor={{ true: palette.primary, false: palette.border }}
            />
          </View>
        ))}
      </Card>
      <ErrorText message={saveError} />
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  row: { flexDirection: "row", alignItems: "center", gap: t.spacing.sm, paddingVertical: t.spacing.xs },
  flex: { flex: 1 },
}));
