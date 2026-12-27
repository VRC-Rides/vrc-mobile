import { useRouter } from "expo-router";
import { useState } from "react";
import { Alert } from "react-native";

import { errorMessage } from "@/api/vrc";
import { Screen } from "@/components/Screen";
import { ErrorText, ListRow } from "@/components/UI";
import { downloadMyData } from "@/lib/exportData";

/** Notifications, password, a copy of your data, and deleting the account. */
export default function SettingsScreen(): React.JSX.Element {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function download(): Promise<void> {
    setBusy(true);
    setError(null);
    try {
      if ((await downloadMyData()) === "saved") Alert.alert("Saved", "Your data file was saved in the app.");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen scroll>
      <ListRow title="Notifications" onPress={() => router.push("/settings/notifications")} />
      <ListRow title="Change password" onPress={() => router.push("/settings/password")} />
      <ListRow title="Download my data" subtitle={busy ? "Preparing the file" : undefined} onPress={busy ? undefined : download} />
      <ErrorText message={error} />
      <ListRow title="Delete account" onPress={() => router.push("/settings/delete")} />
    </Screen>
  );
}
