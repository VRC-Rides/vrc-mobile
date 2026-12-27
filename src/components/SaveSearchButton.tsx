import { useRouter } from "expo-router";
import { useState } from "react";
import { View } from "react-native";

import { errorMessage, saved } from "@/api/vrc";
import { useAuth } from "@/auth/AuthContext";
import { Button } from "@/components/Button";
import { ErrorText, Notice } from "@/components/UI";
import type { Filters } from "@/lib/filters";
import { newSavedSearch } from "@/lib/savedSearch";
import { makeStyles } from "@/theme/tokens";

/** "Save this search" under the results. Signed out, it goes to login and comes back to the same results. */
export function SaveSearchButton({ filters }: { filters: Filters }): React.JSX.Element {
  const styles = useStyles();
  const router = useRouter();
  const { user } = useAuth();
  const [state, setState] = useState<"idle" | "busy" | "saved">("idle");
  const [error, setError] = useState<string | null>(null);

  async function save(): Promise<void> {
    if (!user) {
      const next = `/(tabs)/explore?f=${encodeURIComponent(JSON.stringify(filters))}`;
      router.push({ pathname: "/(auth)/login", params: { next } });
      return;
    }
    if (state === "busy") return;
    setState("busy");
    setError(null);
    try {
      await saved.addSearch(newSavedSearch(filters));
      setState("saved");
    } catch (err) {
      setError(errorMessage(err));
      setState("idle");
    }
  }

  if (state === "saved") {
    return (
      <View style={styles.wrap}>
        <Notice tone="success">Saved. We will tell you when new cars match.</Notice>
        <Button label="See saved searches" variant="ghost" onPress={() => router.push("/saved-searches" as never)} />
      </View>
    );
  }
  return (
    <View style={styles.wrap}>
      <ErrorText message={error} />
      <Button label="Save this search" variant="secondary" loading={state === "busy"} onPress={save} />
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  wrap: { gap: t.spacing.sm, paddingHorizontal: t.gutter, marginTop: t.spacing.sm },
}));
