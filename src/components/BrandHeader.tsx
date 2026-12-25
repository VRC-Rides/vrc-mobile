import { Image, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { palette, spacing, typography } from "@/theme/tokens";

const BAR = 52;
const BADGE_W = 76;
const BADGE_H = Math.round((BADGE_W * 424) / 480);
const HANG = BADGE_H + 6 - BAR;

/** White top bar with the full badge hanging over its bottom edge, as on the website. */
export function BrandHeader({ title }: { title?: string }): JSX.Element {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.wrap, { paddingTop: insets.top, height: insets.top + BAR + HANG }]}>
      <View style={styles.bar}>
        <Text style={styles.title} numberOfLines={1} maxFontSizeMultiplier={1.3} accessibilityRole="header">
          {title}
        </Text>
      </View>
      <Image
        source={require("../../assets/badge.png")}
        style={[styles.badge, { top: insets.top + 6 }]}
        accessibilityLabel="VRC Rides"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { backgroundColor: palette.bg, zIndex: 2 },
  bar: {
    height: BAR,
    justifyContent: "center",
    paddingLeft: spacing.md + BADGE_W + spacing.md,
    paddingRight: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: palette.border,
    backgroundColor: palette.bg,
  },
  title: { ...typography.h3, color: palette.text },
  badge: { position: "absolute", left: spacing.md, width: BADGE_W, height: BADGE_H },
});
