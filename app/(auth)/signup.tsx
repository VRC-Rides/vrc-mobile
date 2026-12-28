import { useLocalSearchParams, useRouter } from "expo-router";
import { useMemo, useRef, useState } from "react";
import { Pressable, Switch, Text, View } from "react-native";

import { useAuth } from "@/auth/AuthContext";
import { Field } from "@/components/Field";
import { StepShell } from "@/components/StepShell";
import { QA_NO_EMAIL_SIGNUP, TestSiteNote, isQaBuild } from "@/components/TestSiteNote";
import { TextField } from "@/components/TextField";
import { useForm, type FieldErrors } from "@/hooks/useForm";
import { useStepper } from "@/hooks/useStepper";
import type { StepGroup } from "@/lib/steps";
import { openWeb } from "@/lib/links";
import { safeNext } from "@/lib/safeNext";
import { makeStyles, palette } from "@/theme/tokens";

/** One short signup for everything: renting, listing your car, selling and buying. Phone and country are asked later, when a booking or listing needs them. */
export default function SignupScreen(): React.JSX.Element {
  const styles = useStyles();
  const router = useRouter();
  const { next } = useLocalSearchParams<{ next?: string }>();
  const { register } = useAuth();
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [accept, setAccept] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const form = useForm();
  const sending = useRef(false);
  const qa = isQaBuild();
  const groups: StepGroup[] = useMemo(
    () => [
      {
        id: "signup",
        title: "Create your account",
        blocks: [
          { id: "intro", kind: "note", chars: 160 },
          ...(qa ? [{ id: "qa", kind: "note" as const, chars: QA_NO_EMAIL_SIGNUP.length }] : []),
          { id: "name", kind: "row", fields: ["first_name", "last_name"] },
          { id: "email", kind: "text", fields: ["email"] },
          { id: "password", kind: "text", fields: ["password"] },
          { id: "terms", kind: "switch", fields: ["accept_terms"] },
          { id: "login", kind: "choice" },
        ],
      },
    ],
    [qa],
  );
  const stepper = useStepper(groups);

  function problems(): FieldErrors {
    const e: FieldErrors = {};
    if (!firstName.trim()) e.first_name = "Enter your first name.";
    if (!lastName.trim()) e.last_name = "Enter your last name.";
    if (!email.trim()) e.email = "Enter your email address.";
    if (!password) e.password = "Choose a password.";
    else if (password.length < 8) e.password = "Use at least 8 characters.";
    if (!accept) e.accept_terms = "Please accept the Terms and Privacy Policy.";
    return e;
  }

  async function handleSubmit(): Promise<void> {
    const all = problems();
    const mine = new Set((stepper.page?.blocks ?? []).flatMap((b) => b.fields ?? []));
    if (!stepper.isLast) {
      if (form.check(Object.fromEntries(Object.entries(all).filter(([k]) => mine.has(k))))) stepper.go(stepper.index + 1);
      return;
    }
    const early = stepper.pages.findIndex((p) => p.blocks.some((b) => b.fields?.some((f) => f in all)));
    if (early >= 0 && early < stepper.index) {
      form.check(all);
      stepper.go(early);
      return;
    }
    if (sending.current || !form.check(all)) return;
    sending.current = true;
    setSubmitting(true);
    try {
      await register({
        email: email.trim(),
        password,
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        accept_terms: true,
      });
      router.replace(safeNext(next) ?? "/(tabs)/explore");
    } catch (err) {
      form.fail(err);
    } finally {
      sending.current = false;
      setSubmitting(false);
    }
  }

  const show = (id: string): boolean => !!stepper.page?.blocks.some((b) => b.id === id);
  return (
    <StepShell
      step={stepper.index + 1}
      steps={stepper.pages.length}
      error={form.formError}
      action={{ label: stepper.isLast ? "Create account" : "Continue", onPress: () => void handleSubmit(), loading: submitting }}
    >
      {stepper.index === 0 ? (
        <View style={styles.header}>
          <Text style={styles.title} accessibilityRole="header">
            Create your account
          </Text>
          <Text style={styles.subtitle}>One account to rent, list, sell and buy.</Text>
        </View>
      ) : null}
      {show("qa") ? <TestSiteNote>{QA_NO_EMAIL_SIGNUP}</TestSiteNote> : null}
      {show("name") ? (
        <View style={styles.row}>
          <View style={styles.col}>
            <TextField form={form} name="first_name" label="First name" value={firstName} onChangeText={setFirstName} autoComplete="given-name" />
          </View>
          <View style={styles.col}>
            <TextField form={form} name="last_name" label="Last name" value={lastName} onChangeText={setLastName} autoComplete="family-name" />
          </View>
        </View>
      ) : null}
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
        />
      ) : null}
      {show("password") ? (
        <TextField
          form={form}
          name="password"
          label="Password"
          placeholder="At least 8 characters"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          textContentType="newPassword"
        />
      ) : null}
      {show("terms") ? (
        <Field form={form} name="accept_terms">
          <View style={styles.terms}>
            <Switch
              value={accept}
              onValueChange={(v) => {
                setAccept(v);
                form.clear("accept_terms");
              }}
              accessibilityLabel="I accept the Terms and Privacy Policy"
            />
            <Text style={styles.small}>
              I accept the{" "}
              <Text style={styles.link} onPress={() => openWeb("/terms")} accessibilityRole="link">
                Terms
              </Text>{" "}
              and{" "}
              <Text style={styles.link} onPress={() => openWeb("/privacy")} accessibilityRole="link">
                Privacy Policy
              </Text>
              .
            </Text>
          </View>
        </Field>
      ) : null}
      {show("login") ? (
        <Pressable onPress={() => router.replace({ pathname: "/(auth)/login", params: next ? { next } : {} })} accessibilityRole="link">
          <Text style={[styles.small, styles.center]}>Already have an account? Log in</Text>
        </Pressable>
      ) : null}
    </StepShell>
  );
}

const useStyles = makeStyles((t) => ({
  header: { gap: t.px(0.1) },
  title: { ...t.typography.h1, color: palette.text },
  subtitle: { ...t.typography.body, color: palette.textMuted },
  row: { flexDirection: "row", gap: t.spacing.sm },
  col: { flex: 1 },
  terms: { flexDirection: "row", alignItems: "center", gap: t.spacing.sm },
  small: { ...t.typography.small, color: palette.text, flexShrink: 1 },
  link: { color: palette.primary, textDecorationLine: "underline" },
  center: { textAlign: "center", paddingVertical: t.spacing.xs },
}));
