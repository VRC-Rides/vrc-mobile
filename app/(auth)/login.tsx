import { Link, useLocalSearchParams, useRouter } from "expo-router";
import { useRef, useState } from "react";
import { Text, View } from "react-native";

import { ApiError } from "@/api/client";
import { useAuth } from "@/auth/AuthContext";
import { Button } from "@/components/Button";
import { Screen } from "@/components/Screen";
import { TextField } from "@/components/TextField";
import { ErrorText, Notice } from "@/components/UI";
import { useForm } from "@/hooks/useForm";
import { safeNext } from "@/lib/safeNext";
import { makeStyles, palette } from "@/theme/tokens";

export default function LoginScreen(): React.JSX.Element {
  const styles = useStyles();
  const router = useRouter();
  const { login } = useAuth();
  const { reason, next } = useLocalSearchParams<{ reason?: string; next?: string }>();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const form = useForm();
  const sending = useRef(false);
  const expired = reason === "expired" ? "Your session expired. Please log in again." : null;

  async function handleSubmit(): Promise<void> {
    const missing: Record<string, string> = {};
    if (!email.trim()) missing.email = "Enter your email address.";
    if (!password) missing.password = "Enter your password.";
    if (sending.current || !form.check(missing)) return;
    sending.current = true;
    setSubmitting(true);
    try {
      await login(email.trim(), password);
      router.replace(safeNext(next) ?? "/(tabs)/explore");
    } catch (err) {
      // A wrong password belongs to the password field; anything else is a general message.
      if (err instanceof ApiError && (err.status === 400 || err.status === 401)) form.check({ password: err.message });
      else form.fail(err);
    } finally {
      sending.current = false;
      setSubmitting(false);
    }
  }

  return (
    <Screen scroll>
      <View style={styles.header}>
        <Text style={styles.title}>Welcome back</Text>
        <Text style={styles.subtitle}>Log in to book or manage your rides.</Text>
      </View>

      {reason === "reset" ? <Notice tone="success">Your password was changed. Log in with the new password.</Notice> : null}
      <ErrorText message={form.formError ?? expired} />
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
      <TextField
        form={form}
        name="password"
        label="Password"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoComplete="password"
        textContentType="password"
        placeholder="Your password"
      />

      <Button label="Log in" onPress={handleSubmit} loading={submitting} />

      <Link href="/(auth)/forgot-password" asChild>
        <Button label="Forgot your password?" variant="ghost" />
      </Link>

      <Link href={{ pathname: "/(auth)/signup", params: next ? { next } : {} }} asChild>
        <Button label="Create an account" variant="ghost" />
      </Link>
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  header: { gap: t.spacing.xs, paddingTop: t.spacing.md },
  title: { ...t.typography.h1, color: palette.text },
  subtitle: { ...t.typography.body, color: palette.textMuted },
}));
