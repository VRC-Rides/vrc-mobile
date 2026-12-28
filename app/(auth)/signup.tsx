import { useLocalSearchParams, useRouter } from "expo-router";
import { useRef, useState } from "react";
import { Pressable, Switch, Text, View } from "react-native";

import { useAuth } from "@/auth/AuthContext";
import { Button } from "@/components/Button";
import { Field } from "@/components/Field";
import { Screen } from "@/components/Screen";
import { QA_NO_EMAIL_SIGNUP, TestSiteNote } from "@/components/TestSiteNote";
import { TextField } from "@/components/TextField";
import { ErrorText, Segmented } from "@/components/UI";
import { useForm, type FieldErrors } from "@/hooks/useForm";
import { openWeb } from "@/lib/links";
import { safeNext } from "@/lib/safeNext";
import { makeStyles, palette } from "@/theme/tokens";
import type { Country } from "@/types/api";

/** One signup for everything: renting, listing your car, selling and buying. */
export default function SignupScreen(): React.JSX.Element {
  const styles = useStyles();
  const router = useRouter();
  const { next } = useLocalSearchParams<{ next?: string }>();
  const { register } = useAuth();
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [country, setCountry] = useState<Country>("US");
  const [accept, setAccept] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const form = useForm();
  const sending = useRef(false);

  async function handleSubmit(): Promise<void> {
    const e: FieldErrors = {};
    if (!firstName.trim()) e.first_name = "Enter your first name.";
    if (!lastName.trim()) e.last_name = "Enter your last name.";
    if (!email.trim()) e.email = "Enter your email address.";
    if (!password) e.password = "Choose a password.";
    else if (password.length < 8) e.password = "Use at least 8 characters.";
    if (!accept) e.accept_terms = "Please accept the Terms and Privacy Policy.";
    if (sending.current || !form.check(e)) return;
    sending.current = true;
    setSubmitting(true);
    try {
      await register({
        email: email.trim(),
        password,
        country,
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        phone_number: phone.trim() || undefined,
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

  return (
    <Screen scroll>
      <View style={styles.header}>
        <Text style={styles.title} accessibilityRole="header">
          Create your account
        </Text>
        <Text style={styles.subtitle}>One account to rent, list your car, sell and buy.</Text>
      </View>
      <TestSiteNote>{QA_NO_EMAIL_SIGNUP}</TestSiteNote>

      <View style={styles.row}>
        <View style={styles.col}>
          <TextField form={form} name="first_name" label="First name" value={firstName} onChangeText={setFirstName} autoComplete="given-name" />
        </View>
        <View style={styles.col}>
          <TextField form={form} name="last_name" label="Last name" value={lastName} onChangeText={setLastName} autoComplete="family-name" />
        </View>
      </View>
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
      <TextField
        form={form}
        name="phone_number"
        label="Mobile phone (optional)"
        value={phone}
        onChangeText={setPhone}
        keyboardType="phone-pad"
        autoComplete="tel"
      />
      <TextField
        form={form}
        name="password"
        label="Password"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        textContentType="newPassword"
        helper="At least 8 characters."
      />
      <Text style={styles.label}>Country</Text>
      <Segmented<Country>
        options={[
          { value: "US", label: "United States" },
          { value: "CA", label: "Canada" },
        ]}
        value={country}
        onChange={setCountry}
      />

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

      <ErrorText message={form.formError} />
      <Button label="Create account" onPress={handleSubmit} loading={submitting} />
      <Pressable onPress={() => router.replace({ pathname: "/(auth)/login", params: next ? { next } : {} })} accessibilityRole="link">
        <Text style={[styles.small, styles.center]}>Already have an account? Log in</Text>
      </Pressable>
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  header: { gap: t.spacing.xs, paddingTop: t.spacing.md },
  title: { ...t.typography.h1, color: palette.text },
  subtitle: { ...t.typography.body, color: palette.textMuted },
  row: { flexDirection: "row", gap: t.spacing.sm },
  col: { flex: 1 },
  label: { ...t.typography.smallStrong, color: palette.text },
  terms: { flexDirection: "row", alignItems: "center", gap: t.spacing.sm },
  small: { ...t.typography.small, color: palette.text, flexShrink: 1 },
  link: { color: palette.primary, textDecorationLine: "underline" },
  center: { textAlign: "center", padding: t.spacing.sm },
}));
