import { useRouter } from "expo-router";
import { useState } from "react";
import { Alert, Switch, Text, View } from "react-native";

import { rows, saved, type SavedSearch } from "@/api/vrc";
import { Button } from "@/components/Button";
import { ErrorState } from "@/components/ErrorState";
import { Screen } from "@/components/Screen";
import { Card, Empty, ErrorText, Loading, useUi } from "@/components/UI";
import { useAction, useLoad } from "@/hooks/useLoad";
import { filtersFromSaved, savedSummary } from "@/lib/savedSearch";
import { makeStyles, palette } from "@/theme/tokens";

/** The searches this person saved, each with its alerts switch. Alerts themselves are sent by the server. */
export default function SavedSearchesScreen(): React.JSX.Element {
  const ui = useUi();
  const styles = useStyles();
  const router = useRouter();
  const { data, loading, error, reload } = useLoad<SavedSearch[]>(async () => rows(await saved.searches()), []);
  const [items, setItems] = useState<SavedSearch[] | null>(null);
  const [seen, setSeen] = useState<SavedSearch[] | null>(null);
  if (data !== seen) {
    setSeen(data);
    setItems(data);
  }
  const action = useAction();

  if (loading && !data) return <Screen><Loading /></Screen>;
  if (error && !data) return <ErrorState message={error} onRetry={reload} />;
  const list = items ?? [];

  async function setAlerts(s: SavedSearch, on: boolean): Promise<void> {
    const before = list;
    setItems(list.map((x) => (x.id === s.id ? { ...x, alerts_enabled: on } : x)));
    const ok = await action.run(() => saved.setSearchAlerts(s.id, on));
    if (!ok) setItems(before);
  }
  function open(s: SavedSearch): void {
    router.dismissTo({ pathname: "/(tabs)/explore", params: { f: JSON.stringify(filtersFromSaved(s)) } });
  }
  function confirmDelete(s: SavedSearch): void {
    Alert.alert("Delete this saved search?", `${s.name || savedSummary(s)} will stop sending alerts.`, [
      { text: "Keep it", style: "cancel" },
      {
        text: "Delete search",
        style: "destructive",
        onPress: async () => {
          const ok = await action.run(async () => {
            await saved.removeSearch(s.id);
            return true;
          });
          if (ok) setItems((cur) => (cur ?? []).filter((x) => x.id !== s.id));
        },
      },
    ]);
  }

  return (
    <Screen scroll>
      <ErrorText message={action.error} />
      {list.length === 0 ? (
        <Empty
          title="You have no saved searches."
          body="Search for cars, then choose Save this search under the results. We will tell you when new cars match."
          action={<Button label="Find a car" variant="secondary" onPress={() => router.dismissTo("/(tabs)/explore")} />}
        />
      ) : (
        list.map((s) => (
          <Card key={s.id}>
            <Text style={ui.h3}>{s.name || "Saved search"}</Text>
            <Text style={ui.muted}>{savedSummary(s)}</Text>
            <View style={styles.alerts}>
              <Text style={[ui.body, styles.alertsText]}>{s.alerts_enabled ? "Alerts on" : "Alerts off"}</Text>
              <View style={styles.switchBox}>
                <Switch
                  value={s.alerts_enabled}
                  onValueChange={(on) => void setAlerts(s, on)}
                  accessibilityLabel={`Alerts for ${s.name || "saved search"}`}
                  accessibilityRole="switch"
                  trackColor={{ true: palette.primary, false: palette.borderStrong }}
                  thumbColor={palette.surface}
                />
              </View>
            </View>
            <View style={styles.buttons}>
              <View style={styles.flex}>
                <Button label="Open" accessibilityLabel={`Open ${s.name || "saved search"}`} onPress={() => open(s)} />
              </View>
              <View style={styles.flex}>
                <Button
                  label="Delete"
                  variant="danger"
                  accessibilityLabel={`Delete ${s.name || "saved search"}`}
                  onPress={() => confirmDelete(s)}
                />
              </View>
            </View>
          </Card>
        ))
      )}
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  alerts: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: t.spacing.md },
  alertsText: { flex: 1 },
  switchBox: { minWidth: 56, minHeight: 48, alignItems: "center", justifyContent: "center" },
  buttons: { flexDirection: "row", gap: t.spacing.sm },
  flex: { flex: 1 },
}));
