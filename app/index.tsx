import { Link } from "expo-router";
import { StyleSheet, Text, View } from "react-native";

import { Button } from "@/components/Button";
import { Screen } from "@/components/Screen";
import { useAuth } from "@/auth/AuthContext";
import { palette, spacing, typography } from "@/theme/tokens";

export default function LandingScreen(): JSX.Element {
  const { user, loading } = useAuth();

  return (
    <Screen scroll>
      <View style={styles.hero}>
        <Text style={styles.kicker}>VINTAGE · RETRO · CLASSIC</Text>
        <Text style={styles.title}>Drive something with a story.</Text>
        <Text style={styles.subtitle}>
          Book unique vintage, retro and classic rides from verified hosts. Search by city,
          choose your dates, and drive.
        </Text>
      </View>

      <View style={styles.actions}>
        <Link href="/(tabs)/browse" asChild>
          <Button label="Browse vehicles" />
        </Link>
        {!loading && !user ? (
          <>
            <Link href="/(auth)/login" asChild>
              <Button label="Log in" variant="secondary" />
            </Link>
            <Link href="/(auth)/signup" asChild>
              <Button label="Create an account" variant="ghost" />
            </Link>
          </>
        ) : null}
        {!loading && user ? (
          <Link href="/(tabs)/bookings" asChild>
            <Button label="My bookings" variant="secondary" />
          </Link>
        ) : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { gap: spacing.sm, paddingTop: spacing.lg },
  kicker: {
    ...typography.small,
    color: palette.accent,
    fontWeight: "700",
    letterSpacing: 2,
  },
  title: { ...typography.h1, color: palette.text },
  subtitle: { ...typography.body, color: palette.textMuted },
  actions: { gap: spacing.sm, paddingTop: spacing.lg },
});
