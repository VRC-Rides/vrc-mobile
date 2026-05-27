import { useRouter } from "expo-router";
import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { ApiError } from "@/api/client";
import { useAuth } from "@/auth/AuthContext";
import { Button } from "@/components/Button";
import { Screen } from "@/components/Screen";
import { TextField } from "@/components/TextField";
import { palette, spacing, typography } from "@/theme/tokens";

export default function SignupScreen(): JSX.Element {
  const router = useRouter();
  const { register } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [country, setCountry] = useState("US");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(): Promise<void> {
    if (!email || !password) {
      setError("Email and password are required.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await register({
        email: email.trim(),
        password,
        role: "customer",
        country: country.trim().toUpperCase() || "US",
        first_name: firstName.trim() || undefined,
        last_name: lastName.trim() || undefined,
      });
      router.replace("/(tabs)/browse");
    } catch (err) {
      const message =
        err instanceof ApiError ? err.message : "Could not create your account.";
      setError(message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Screen scroll>
      <View style={styles.header}>
        <Text style={styles.title}>Create your account</Text>
        <Text style={styles.subtitle}>It takes about a minute.</Text>
      </View>

      <View style={styles.row}>
        <View style={styles.col}>
          <TextField label="First name" value={firstName} onChangeText={setFirstName} />
        </View>
        <View style={styles.col}>
          <TextField label="Last name" value={lastName} onChangeText={setLastName} />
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
        label="Password"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        textContentType="newPassword"
        helper="At least 8 characters."
      />
      <TextField
        label="Country code"
        value={country}
        onChangeText={setCountry}
        autoCapitalize="characters"
        maxLength={2}
        helper="ISO 2-letter, e.g. US or IN."
        error={error}
      />

      <Button label="Create account" onPress={handleSubmit} loading={submitting} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { gap: spacing.xs, paddingTop: spacing.md },
  title: { ...typography.h1, color: palette.text },
  subtitle: { ...typography.body, color: palette.textMuted },
  row: { flexDirection: "row", gap: spacing.sm },
  col: { flex: 1 },
});
