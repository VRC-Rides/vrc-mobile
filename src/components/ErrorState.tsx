import { Text, View } from "react-native";

import { Button } from "@/components/Button";
import { makeStyles, palette } from "@/theme/tokens";

interface ErrorStateProps {
  title?: string;
  message?: string;
  onRetry?: () => void;
}

export function ErrorState({
  title = "Something went wrong",
  message = "We hit an unexpected error. Please try again.",
  onRetry,
}: ErrorStateProps): React.JSX.Element {
  const styles = useStyles();
  return (
    <View style={styles.wrap}>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.message}>{message}</Text>
      {onRetry ? <Button label="Try again" onPress={onRetry} variant="secondary" /> : null}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  wrap: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: t.spacing.sm,
    padding: t.spacing.lg,
  },
  title: { ...t.typography.h3, color: palette.text, textAlign: "center" },
  message: { ...t.typography.body, color: palette.textMuted, textAlign: "center" },
}));
