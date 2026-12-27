import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, Switch, Text, View } from "react-native";

import { errorMessage } from "@/api/vrc";
import { useAuth } from "@/auth/AuthContext";
import { Button } from "@/components/Button";
import { Screen } from "@/components/Screen";
import { TextField } from "@/components/TextField";
import { ErrorText, Segmented } from "@/components/UI";
import { openWeb } from "@/lib/links";
import { safeNext } from "@/lib/safeNext";
import { makeStyles, palette } from "@/theme/tokens";
import type { Country } from "@/types/api";

/** One signup for everything: renting, listing your car, selling and buying. */
export default function SignupScreen(): JSX.Element {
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
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(): Promise<void> {
    if (!firstName.trim() || !lastName.trim() || !email.trim() || password.length < 8) {
      setError("Enter your name, email and a password of at least 8 characters.");
      return;
    }
    if (!accept) {
      setError("Please accept the Terms and Privacy Policy.");
      return;
    }
    setSubmitting(true);
    setError(null);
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
      setError(errorMessage(err, "Could not create your account."));
    } finally {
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

      <View style={styles.row}>
        <View style={styles.col}>
          <TextField label="First name" value={firstName} onChangeText={setFirstName} autoComplete="given-name" />
        </View>
        <View style={styles.col}>
          <TextField label="Last name" value={lastName} onChangeText={setLastName} autoComplete="family-name" />
        </View>
      </View>
      <TextField
        label="Email"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        keyboardType="email-address"
        autoComplete="email"
        textContentType="emailAddress"
      />
      <TextField
        label="Mobile phone (optional)"
        value={phone}
        onChangeText={setPhone}
        keyboardType="phone-pad"
        autoComplete="tel"
      />
      <TextField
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

      <View style={styles.terms}>
        <Switch value={accept} onValueChange={setAccept} accessibilityLabel="I accept the Terms and Privacy Policy" />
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

      <ErrorText message={error} />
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
