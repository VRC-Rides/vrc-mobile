import { useRouter } from "expo-router";
import { useState } from "react";
import { Text } from "react-native";

import { changePassword } from "@/api/account";
import { Button } from "@/components/Button";
import { Screen } from "@/components/Screen";
import { TextField } from "@/components/TextField";
import { ErrorText, Notice, useUi } from "@/components/UI";
import { useForm } from "@/hooks/useForm";
import { useAction } from "@/hooks/useLoad";

export default function ChangePasswordScreen(): React.JSX.Element {
  const ui = useUi();
  const router = useRouter();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const [done, setDone] = useState(false);
  const form = useForm();
  const action = useAction(form);

  async function submit(): Promise<void> {
    const e: Record<string, string> = {};
    if (!current) e.current_password = "Enter your current password.";
    if (!next) e.new_password = "Enter a new password.";
    else if (next.length < 8) e.new_password = "Use at least 8 characters.";
    if (!again) e.again = "Type the new password again.";
    else if (next && again !== next) e.again = "The new passwords do not match.";
    if (!form.check(e)) return;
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
      <TextField form={form} name="current_password" label="Current password" value={current} onChangeText={setCurrent} secureTextEntry autoComplete="current-password" />
      <TextField form={form} name="new_password" label="New password" value={next} onChangeText={setNext} secureTextEntry autoComplete="new-password" />
      <TextField form={form} name="again" label="New password again" value={again} onChangeText={setAgain} secureTextEntry autoComplete="new-password" />
      <ErrorText message={form.formError ?? action.error} />
      <Button label="Change password" onPress={submit} loading={action.busy} />
      <Button label="Back" variant="ghost" onPress={() => router.back()} />
    </Screen>
  );
}
