import { useRouter } from "expo-router";
import { Image, ScrollView, StyleSheet, Text, View, useWindowDimensions } from "react-native";

import { useAuth } from "@/auth/AuthContext";
import { BrandHeader } from "@/components/BrandHeader";
import { Button } from "@/components/Button";
import { palette, spacing, typography } from "@/theme/tokens";

export default function LandingScreen(): JSX.Element {
  const router = useRouter();
  const { user, loading } = useAuth();
  const { width } = useWindowDimensions();

  /** Signed-out people log in first, then land on the form they asked for. */
  function goTo(path: "/sell/new" | "/car/new"): void {
    if (user) router.push(path);
    else router.push({ pathname: "/(auth)/login", params: { next: path } });
  }

  return (
    <View style={styles.root}>
      <BrandHeader />
      <ScrollView contentContainerStyle={styles.scroll}>
        <Image
          source={require("../assets/hero-car.webp")}
          style={[styles.photo, { height: Math.round((width * 546) / 1200) }]}
          resizeMode="cover"
          accessibilityLabel="A cream 1966 Chevy II Nova SS parked on a road"
        />
        <View style={styles.panel}>
          <Text style={styles.title} accessibilityRole="header">
            Drive the cars they don&apos;t make anymore.
          </Text>
          <Text style={styles.subtitle}>
            Rent a classic for the weekend, buy one from its owner, or sell yours to someone who
            will love it.
          </Text>
          <View style={styles.actions}>
            <Button
              label="Rent a classic"
              variant="light"
              onPress={() => router.push({ pathname: "/(tabs)/explore", params: { mode: "rent" } })}
            />
            <Button
              label="Buy a classic"
              variant="outlineLight"
              onPress={() => router.push({ pathname: "/(tabs)/explore", params: { mode: "buy" } })}
            />
            <Button label="Sell your car" variant="outlineLight" onPress={() => goTo("/sell/new")} />
            <Button label="Rent out your car" variant="outlineLight" onPress={() => goTo("/car/new")} />
            {!loading && !user ? (
              <View style={styles.links}>
                <Text style={styles.link} accessibilityRole="link" onPress={() => router.push("/(auth)/login")}>
                  Log in
                </Text>
                <Text style={styles.link} accessibilityRole="link" onPress={() => router.push("/(auth)/signup")}>
                  Create an account
                </Text>
              </View>
            ) : null}
            {!loading && user ? (
              <Button label="My trips" variant="outlineLight" onPress={() => router.push("/(tabs)/trips")} />
            ) : null}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: palette.panel },
  scroll: { flexGrow: 1 },
  photo: { width: "100%", backgroundColor: palette.surfaceAlt },
  panel: { flexGrow: 1, backgroundColor: palette.panel, padding: spacing.md, paddingTop: spacing.lg, paddingBottom: spacing.xl, gap: spacing.sm },
  title: { ...typography.h1, color: palette.panelText },
  subtitle: { ...typography.body, color: palette.panelMuted },
  links: { flexDirection: "row", flexWrap: "wrap", columnGap: spacing.lg, rowGap: spacing.sm, paddingTop: spacing.sm },
  link: { ...typography.body, color: palette.panelText, textDecorationLine: "underline", paddingVertical: spacing.xs },
  actions: { gap: spacing.sm, paddingTop: spacing.md },
});
