import { Link, useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { Text, View } from "react-native";

import { ApiError } from "@/api/client";
import { useAuth } from "@/auth/AuthContext";
import { Button } from "@/components/Button";
import { Screen } from "@/components/Screen";
import { TextField } from "@/components/TextField";
import { safeNext } from "@/lib/safeNext";
import { makeStyles, palette } from "@/theme/tokens";

export default function LoginScreen(): JSX.Element {
  const styles = useStyles();
  const router = useRouter();
  const { login } = useAuth();
  const { reason, next } = useLocalSearchParams<{ reason?: string; next?: string }>();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(
    reason === "expired" ? "Your session expired. Please log in again." : null,
  );

  async function handleSubmit(): Promise<void> {
    if (!email || !password) {
      setError("Email and password are required.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await login(email.trim(), password);
      router.replace(safeNext(next) ?? "/(tabs)/explore");
    } catch (err) {
      const message =
        err instanceof ApiError ? err.message : "Could not log you in. Try again.";
      setError(message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Screen scroll>
      <View style={styles.header}>
        <Text style={styles.title}>Welcome back</Text>
        <Text style={styles.subtitle}>Log in to book or manage your rides.</Text>
      </View>

      <TextField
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
        label="Password"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoComplete="password"
        textContentType="password"
        placeholder="Your password"
        error={error}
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
