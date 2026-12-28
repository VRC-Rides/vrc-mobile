import { useLocalSearchParams, useRouter } from "expo-router";
import { useMemo, useRef, useState } from "react";
import { Text, View } from "react-native";

import { ApiError } from "@/api/client";
import { useAuth } from "@/auth/AuthContext";
import { Button } from "@/components/Button";
import { StepShell } from "@/components/StepShell";
import { TextField } from "@/components/TextField";
import { ErrorText, Notice } from "@/components/UI";
import { useForm } from "@/hooks/useForm";
import { useStepper } from "@/hooks/useStepper";
import type { StepGroup } from "@/lib/steps";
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
  const groups: StepGroup[] = useMemo(
    () => [
      {
        id: "login",
        title: "Log in",
        blocks: [
          { id: "intro", kind: "note", chars: 120 },
          ...(reason === "reset" ? [{ id: "reset", kind: "note" as const, chars: 70 }] : []),
          { id: "email", kind: "text", fields: ["email"] },
          { id: "password", kind: "text", fields: ["password"] },
          { id: "forgot", kind: "choice" },
          { id: "signup", kind: "choice" },
        ],
      },
    ],
    [reason],
  );
  const stepper = useStepper(groups);
  const show = (id: string): boolean => !!stepper.page?.blocks.some((b) => b.id === id);
  const expired = reason === "expired" ? "Your session ended. Please log in again." : null;

  async function handleSubmit(): Promise<void> {
    const missing: Record<string, string> = {};
    if (!email.trim()) missing.email = "Enter your email address.";
    if (!password) missing.password = "Enter your password.";
    if (!stepper.isLast) {
      const mine = new Set((stepper.page?.blocks ?? []).flatMap((b) => b.fields ?? []));
      if (form.check(Object.fromEntries(Object.entries(missing).filter(([k]) => mine.has(k))))) stepper.go(stepper.index + 1);
      return;
    }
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
    <StepShell
      step={stepper.index + 1}
      steps={stepper.pages.length}
      action={{ label: stepper.isLast ? "Log in" : "Continue", onPress: () => void handleSubmit(), loading: submitting }}
    >
      {stepper.index === 0 ? (
        <View style={styles.header}>
          <Text style={styles.title}>Welcome back</Text>
          <Text style={styles.subtitle}>Log in to book or manage your rides.</Text>
        </View>
      ) : null}
      {show("reset") ? <Notice tone="success">Your password was changed. Log in with the new password.</Notice> : null}
      <ErrorText message={form.formError ?? expired} />
      {show("email") ? (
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
      ) : null}
      {show("password") ? (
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
      ) : null}
      {show("forgot") ? <Button label="Forgot your password?" variant="ghost" onPress={() => router.push("/(auth)/forgot-password")} /> : null}
      {show("signup") ? (
        <Button label="Create an account" variant="ghost" onPress={() => router.push({ pathname: "/(auth)/signup", params: next ? { next } : {} })} />
      ) : null}
    </StepShell>
  );
}

const useStyles = makeStyles((t) => ({
  header: { gap: t.px(0.1) },
  title: { ...t.typography.h1, color: palette.text },
  subtitle: { ...t.typography.body, color: palette.textMuted },
}));
