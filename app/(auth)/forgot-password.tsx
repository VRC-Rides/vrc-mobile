import { useState } from "react";
import { Text, View } from "react-native";

import { forgotPassword } from "@/api/account";
import { Button } from "@/components/Button";
import { Screen } from "@/components/Screen";
import { QA_NO_EMAIL_RESET, TestSiteNote } from "@/components/TestSiteNote";
import { TextField } from "@/components/TextField";
import { Notice } from "@/components/UI";
import { useForm } from "@/hooks/useForm";
import { useAction } from "@/hooks/useLoad";
import { makeStyles, palette } from "@/theme/tokens";

/** Always the same neutral answer: it never says whether an email has an account. */
export default function ForgotPasswordScreen(): React.JSX.Element {
  const styles = useStyles();
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const form = useForm();
  const action = useAction(form);

  async function submit(): Promise<void> {
    if (!form.check(email.trim() ? {} : { email: "Enter your email address." })) return;
    const ok = await action.run(() => forgotPassword(email.trim()));
    if (ok) setSent(true);
  }

  return (
    <Screen scroll>
      <View style={styles.header}>
        <Text style={styles.title}>Reset your password</Text>
        <Text style={styles.subtitle}>
          Enter your email and we will send a link that works once and expires in an hour.
        </Text>
      </View>
      <TestSiteNote>{QA_NO_EMAIL_RESET}</TestSiteNote>
      {sent ? (
        <Notice tone="success">
          If an account exists for that email, a reset link is on its way. Open it on this phone or on
          the website to choose a new password.
        </Notice>
      ) : null}
      <TextField
        form={form}
        name="email"
        label="Email"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        keyboardType="email-address"
        autoComplete="email"
        textContentType="emailAddress"
        placeholder="you@example.com"
      />
      <Button label={sent ? "Send again" : "Send reset link"} onPress={submit} loading={action.busy} />
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  header: { gap: t.spacing.xs, paddingTop: t.spacing.md },
  title: { ...t.typography.h1, color: palette.text },
  subtitle: { ...t.typography.body, color: palette.textMuted },
}));
