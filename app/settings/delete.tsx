import { useRouter } from "expo-router";
import { useState } from "react";
import { Alert, Text } from "react-native";

import { deleteAccount, deletionCheck } from "@/api/account";
import { ApiError } from "@/api/client";
import { useAuth } from "@/auth/AuthContext";
import { Button } from "@/components/Button";
import { ErrorState } from "@/components/ErrorState";
import { Screen } from "@/components/Screen";
import { TextField } from "@/components/TextField";
import { Card, ErrorText, Loading, Notice, useUi } from "@/components/UI";
import { useForm } from "@/hooks/useForm";
import { useAction, useLoad } from "@/hooks/useLoad";

/** Blocked while trips, payouts, claims or disputes are open. Needs password + typing DELETE. */
export default function DeleteAccountScreen(): React.JSX.Element {
  const ui = useUi();
  const router = useRouter();
  const { logout } = useAuth();
  const { data, loading, error, reload } = useLoad(() => deletionCheck(), []);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [blockers, setBlockers] = useState<{ code: string; message: string }[] | null>(null);
  const form = useForm();
  const action = useAction(form);

  if (loading && !data) return <Screen><Loading /></Screen>;
  if (error || !data) return <ErrorState message={error ?? undefined} onRetry={reload} />;

  const shown = blockers ?? data.blockers;
  const canDelete = blockers ? false : data.can_delete;

  async function submit(): Promise<void> {
    const e: Record<string, string> = {};
    if (!password) e.password = "Enter your password.";
    if (confirm.trim() !== "DELETE") e.confirm = "Type DELETE in capitals to confirm.";
    if (!form.check(e)) return;
    Alert.alert(
      "Delete your account?",
      "This cannot be undone. Your personal data and documents are removed. Booking and payment records we must keep are anonymised.",
      [
        { text: "Keep my account", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            const ok = await action.run(async () => {
              try {
                await deleteAccount(password);
              } catch (err) {
                const list = (err as ApiError).details as { blockers?: { code: string; message: string }[] } | undefined;
                if (err instanceof ApiError && err.status === 409 && list?.blockers) setBlockers(list.blockers);
                throw err;
              }
              return true;
            });
            if (ok) {
              await logout().catch(() => undefined); // the API already ended the account; this clears the device
              router.replace("/");
            }
          },
        },
      ],
    );
  }

  return (
    <Screen scroll>
      <Text style={ui.muted}>
        Deleting removes your profile, documents and photos. We keep only the booking and payment records the law and our
        payment provider require, without your personal details.
      </Text>
      {shown.length ? (
        <Card>
          <Text style={ui.h3}>Finish these first</Text>
          {shown.map((b) => (
            <Notice key={b.code} tone="warning">{b.message}</Notice>
          ))}
        </Card>
      ) : null}
      {canDelete ? (
        <>
          <TextField form={form} name="password" label="Password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="current-password" />
          <TextField form={form} name="confirm" label='Type "DELETE" to confirm' value={confirm} onChangeText={setConfirm} autoCapitalize="characters" />
          <ErrorText message={action.error} />
          <Button label="Delete my account" variant="danger" onPress={submit} loading={action.busy} />
        </>
      ) : (
        <>
          <ErrorText message={action.error} />
          <Button label="Check again" variant="secondary" onPress={reload} />
        </>
      )}
      <Button label="Cancel" variant="ghost" onPress={() => router.back()} />
    </Screen>
  );
}
