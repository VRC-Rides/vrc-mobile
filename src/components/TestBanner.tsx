import Constants from "expo-constants";
import { StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { palette, typography } from "@/theme/tokens";

export function appEnvironment(): string {
  const env = process.env.EXPO_PUBLIC_ENVIRONMENT;
  if (env) return env;
  const extra = Constants.expoConfig?.extra as { environment?: string } | undefined;
  return extra?.environment ?? "development";
}

/** Shown on every non-production build so test data is never mistaken for real. */
export function TestBanner(): JSX.Element | null {
  const insets = useSafeAreaInsets();
  const env = appEnvironment();
  if (env === "production") return null;
  return (
    <View pointerEvents="none" style={[styles.bar, { top: insets.top }]} accessibilityRole="alert">
      <Text style={styles.text} maxFontSizeMultiplier={1.2}>TEST · {env}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: "absolute",
    right: 8,
    zIndex: 100,
    backgroundColor: palette.surfaceAlt,
    borderWidth: 1,
    borderColor: palette.border,
    borderRadius: 4,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  text: { ...typography.smallStrong, color: palette.text, letterSpacing: 1 },
});
