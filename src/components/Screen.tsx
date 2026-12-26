import type { ReactNode } from "react";
import { ScrollView, View, type StyleProp, type ViewStyle } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { makeStyles, palette } from "@/theme/tokens";

interface ScreenProps {
  children: ReactNode;
  scroll?: boolean;
  style?: StyleProp<ViewStyle>;
  /** Apply the page side padding. Disable for full-bleed layouts. */
  padded?: boolean;
  /** Add the status-bar inset. For screens with no navigation header. */
  top?: boolean;
  /** Fixed content at the bottom (a bar with the main button). Sits outside the scroll area. */
  footer?: ReactNode;
}

const useStyles = makeStyles((t) => ({
  safe: { flex: 1, backgroundColor: palette.bg },
  inner: { flex: 1, gap: t.spacing.md, width: "100%", maxWidth: t.px(42), alignSelf: "center" },
  padded: { paddingHorizontal: t.gutter, paddingVertical: t.spacing.md },
  scrollContent: { flexGrow: 1 },
}));

export function Screen({ children, scroll = false, style, padded = true, top = false, footer }: ScreenProps): JSX.Element {
  const styles = useStyles();
  const inner = <View style={[styles.inner, padded ? styles.padded : null, style]}>{children}</View>;
  return (
    <SafeAreaView
      style={styles.safe}
      edges={top ? ["top", "left", "right"] : footer ? ["left", "right"] : ["left", "right", "bottom"]}
    >
      {scroll ? (
        <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
          {inner}
        </ScrollView>
      ) : (
        inner
      )}
      {footer}
    </SafeAreaView>
  );
}
