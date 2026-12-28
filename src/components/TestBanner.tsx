import Constants from "expo-constants";
import { Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { makeStyles, palette, useTokens } from "@/theme/tokens";

export function appEnvironment(): string {
  const env = process.env.EXPO_PUBLIC_ENVIRONMENT;
  if (env) return env;
  const extra = Constants.expoConfig?.extra as { environment?: string } | undefined;
  return extra?.environment ?? "development";
}

/** "staging" is the QA test site (qa.vrcrides.com): people see "QA". */
export function bannerLabel(env: string): string {
  return env === "staging" ? "QA" : `TEST ${env}`;
}

/** Shown on every non-production build so test data is never mistaken for real. Sits in the status bar, between the clock and the camera. */
export function TestBanner(): React.JSX.Element | null {
  const styles = useStyles();
  const t = useTokens();
  const insets = useSafeAreaInsets();
  const env = appEnvironment();
  if (env === "production") return null;
  return (
    <View pointerEvents="none" style={[styles.bar, { top: Math.max(0, (insets.top - t.typography.micro.lineHeight) / 2 - 1) }]} accessibilityRole="alert">
      <Text style={styles.text} maxFontSizeMultiplier={1.2}>{bannerLabel(env)}</Text>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  bar: {
    position: "absolute",
    left: t.px(6.6),
    zIndex: 100,
    backgroundColor: palette.surfaceAlt,
    borderWidth: 1,
    borderColor: palette.border,
    borderRadius: t.radius.sm,
    paddingHorizontal: t.spacing.xs + 2,
    paddingVertical: t.px(0.06),
  },
  text: { ...t.typography.micro, color: palette.text, letterSpacing: t.px(0.06) },
}));
