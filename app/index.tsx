import { useRouter } from "expo-router";
import { StyleSheet, Text, View } from "react-native";

import { useAuth } from "@/auth/AuthContext";
import { Button } from "@/components/Button";
import { Screen } from "@/components/Screen";
import { palette, spacing, typography } from "@/theme/tokens";

export default function LandingScreen(): JSX.Element {
  const router = useRouter();
  const { user, loading } = useAuth();

  return (
    <Screen scroll top>
      <View style={styles.hero}>
        <Text style={styles.kicker}>VINTAGE · CLASSIC · RETRO</Text>
        <Text style={styles.title} accessibilityRole="header">
          Rent, buy or sell a car with a story.
        </Text>
        <Text style={styles.subtitle}>
          Collector cars from owners across the USA and Canada. One account to rent, list your own
          car, sell it or make an offer.
        </Text>
      </View>

      <View style={styles.actions}>
        <Button
          label="Rent a car"
          onPress={() => router.push({ pathname: "/(tabs)/explore", params: { mode: "rent" } })}
        />
        <Button
          label="Buy a car"
          variant="secondary"
          onPress={() => router.push({ pathname: "/(tabs)/explore", params: { mode: "buy" } })}
        />
        {!loading && !user ? (
          <>
            <Button label="Log in" variant="ghost" onPress={() => router.push("/(auth)/login")} />
            <Button label="Create an account" variant="ghost" onPress={() => router.push("/(auth)/signup")} />
          </>
        ) : null}
        {!loading && user ? (
          <Button label="My trips" variant="ghost" onPress={() => router.push("/(tabs)/trips")} />
        ) : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { gap: spacing.sm, paddingTop: spacing.lg },
  kicker: { ...typography.smallStrong, color: palette.textMuted, letterSpacing: 1.5 },
  kickerRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: palette.accent },
  title: { ...typography.h1, color: palette.text },
  subtitle: { ...typography.body, color: palette.textMuted },
  actions: { gap: spacing.sm, paddingTop: spacing.lg },
});
