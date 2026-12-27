import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { Text, View } from "react-native";

import { resetPassword } from "@/api/account";
import { ApiError } from "@/api/client";
import { Button } from "@/components/Button";
import { Screen } from "@/components/Screen";
import { TextField } from "@/components/TextField";
import { ErrorText, Notice } from "@/components/UI";
import { useForm } from "@/hooks/useForm";
import { makeStyles, palette } from "@/theme/tokens";

/** Opened from the emailed link (vrcrides://reset-password?uid=..&token=..): choose a new password. */
export default function ResetPasswordScreen(): JSX.Element {
  const styles = useStyles();
  const router = useRouter();
  const { uid, token } = useLocalSearchParams<{ uid?: string; token?: string }>();
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");
  const [busy, setBusy] = useState(false);
  const [invalid, setInvalid] = useState(!uid || !token);
  const form = useForm();

  async function submit(): Promise<void> {
    if (busy) return;
    const missing: Record<string, string> = {};
    if (!password) missing.new_password = "Enter a new password.";
    else if (password.length < 8) missing.new_password = "Use at least 8 characters.";
    if (!again) missing.again = "Type the new password again.";
    else if (password && again !== password) missing.again = "The two passwords do not match.";
    if (!form.check(missing)) return;
    setBusy(true);
    try {
      await resetPassword(uid ?? "", token ?? "", password);
      router.replace({ pathname: "/(auth)/login", params: { reason: "reset" } });
    } catch (err) {
      if (err instanceof ApiError && err.code === "invalid_link") setInvalid(true);
      else form.fail(err);
    } finally {
      setBusy(false);
    }
  }

  if (invalid) {
    return (
      <Screen scroll>
        <View style={styles.header}>
          <Text style={styles.title}>This link no longer works</Text>
          <Text style={styles.subtitle}>
            This reset link is invalid, has expired or was already used. Reset links work once and last 1 hour.
          </Text>
        </View>
        <Button label="Send a new link" onPress={() => router.replace("/(auth)/forgot-password")} />
      </Screen>
    );
  }

  return (
    <Screen scroll>
      <View style={styles.header}>
        <Text style={styles.title}>Choose a new password</Text>
        <Text style={styles.subtitle}>You will be logged out on your other devices.</Text>
      </View>
      <TextField
        form={form}
        name="new_password"
        label="New password"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoComplete="new-password"
        textContentType="newPassword"
      />
      <TextField
        form={form}
        name="again"
        label="New password again"
        value={again}
        onChangeText={setAgain}
        secureTextEntry
        autoComplete="new-password"
        textContentType="newPassword"
      />
      <ErrorText message={form.formError} />
      <Button label="Change password" onPress={submit} loading={busy} />
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  header: { gap: t.spacing.xs, paddingTop: t.spacing.md },
  title: { ...t.typography.h1, color: palette.text },
  subtitle: { ...t.typography.body, color: palette.textMuted },
}));
