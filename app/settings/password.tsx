import { useRouter } from "expo-router";
import { useState } from "react";
import { Text } from "react-native";

import { changePassword } from "@/api/account";
import { Button } from "@/components/Button";
import { Screen } from "@/components/Screen";
import { TextField } from "@/components/TextField";
import { ErrorText, Notice, useUi } from "@/components/UI";
import { useAction } from "@/hooks/useLoad";

export default function ChangePasswordScreen(): JSX.Element {
  const ui = useUi();
  const router = useRouter();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const [done, setDone] = useState(false);
  const action = useAction();

  async function submit(): Promise<void> {
    if (!current || !next) return action.setError("Fill in both passwords.");
    if (next !== again) return action.setError("The new passwords do not match.");
    if (await action.run(() => changePassword(current, next))) {
      setDone(true);
      setCurrent("");
      setNext("");
      setAgain("");
    }
  }

  return (
    <Screen scroll>
      <Text style={ui.muted}>
        Changing your password signs you out on every other device. This one stays logged in.
      </Text>
      {done ? <Notice tone="success">Password changed.</Notice> : null}
      <TextField label="Current password" value={current} onChangeText={setCurrent} secureTextEntry autoComplete="current-password" />
      <TextField label="New password" value={next} onChangeText={setNext} secureTextEntry autoComplete="new-password" />
      <TextField label="New password again" value={again} onChangeText={setAgain} secureTextEntry autoComplete="new-password" />
      <ErrorText message={action.error} />
      <Button label="Change password" onPress={submit} loading={action.busy} />
      <Button label="Back" variant="ghost" onPress={() => router.back()} />
    </Screen>
  );
}
