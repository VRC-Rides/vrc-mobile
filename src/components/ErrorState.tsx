import { StyleSheet, Text, View } from "react-native";

import { Button } from "@/components/Button";
import { palette, spacing, typography } from "@/theme/tokens";

interface ErrorStateProps {
  title?: string;
  message?: string;
  onRetry?: () => void;
}

export function ErrorState({
  title = "Something went wrong",
  message = "We hit an unexpected error. Please try again.",
  onRetry,
}: ErrorStateProps): JSX.Element {
  return (
    <View style={styles.wrap}>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.message}>{message}</Text>
      {onRetry ? <Button label="Try again" onPress={onRetry} variant="secondary" /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    padding: spacing.lg,
  },
  title: { ...typography.h3, color: palette.text, textAlign: "center" },
  message: { ...typography.body, color: palette.textMuted, textAlign: "center" },
});
