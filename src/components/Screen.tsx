import type { ReactNode } from "react";
import { ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { palette, spacing } from "@/theme/tokens";

interface ScreenProps {
  children: ReactNode;
  scroll?: boolean;
  style?: StyleProp<ViewStyle>;
  /** Apply default page padding (md). Disable for full-bleed layouts. */
  padded?: boolean;
  /** Add the status-bar inset. Only for screens with no navigation header (the landing page). */
  top?: boolean;
}

export function Screen({
  children,
  scroll = false,
  style,
  padded = true,
  top = false,
}: ScreenProps): JSX.Element {
  const inner = (
    <View style={[styles.inner, padded ? styles.padded : null, style]}>{children}</View>
  );
  return (
    <SafeAreaView style={styles.safe} edges={top ? ["top", "left", "right"] : ["left", "right"]}>
      {scroll ? (
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          {inner}
        </ScrollView>
      ) : (
        inner
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: palette.bg },
  inner: { flex: 1, gap: spacing.md },
  padded: { padding: spacing.md },
  scrollContent: { flexGrow: 1 },
});
