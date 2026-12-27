import type { ReactNode } from "react";
import { Text, View } from "react-native";

import type { FormApi } from "@/hooks/useForm";
import { makeStyles, palette } from "@/theme/tokens";

/** Wraps a non-text control (choices, dates, files) so its error shows under it and the form can jump to it. */
export function Field({ form, name, children }: { form: FormApi; name: string; children: ReactNode }): React.JSX.Element {
  const styles = useStyles();
  const error = form.errors[name];
  return (
    <View
      collapsable={false}
      ref={(v) => form.register(name, v)}
      style={[styles.wrap, error ? styles.wrapError : null]}
    >
      {children}
      {error ? (
        <Text style={styles.error} accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  wrap: { gap: t.spacing.xs },
  wrapError: { borderWidth: 1, borderColor: palette.danger, borderRadius: t.radius.md, padding: t.spacing.sm },
  error: { ...t.typography.small, color: palette.danger },
}));
