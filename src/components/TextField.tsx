import { useState } from "react";
import { Text, TextInput, View, type TextInputProps } from "react-native";

import { makeStyles, palette } from "@/theme/tokens";

interface TextFieldProps extends TextInputProps {
  label: string;
  error?: string | null;
  helper?: string;
}

export function TextField({
  label,
  error,
  helper,
  style,
  onFocus,
  onBlur,
  ...inputProps
}: TextFieldProps): JSX.Element {
  const styles = useStyles();
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        placeholderTextColor={palette.textMuted}
        accessibilityLabel={label}
        {...inputProps}
        onFocus={(e) => {
          setFocused(true);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          onBlur?.(e);
        }}
        style={[styles.input, focused ? styles.inputFocus : null, error ? styles.inputError : null, style]}
      />
      {error ? (
        <Text style={styles.error}>{error}</Text>
      ) : helper ? (
        <Text style={styles.helper}>{helper}</Text>
      ) : null}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  wrap: { gap: t.spacing.xs },
  label: { ...t.typography.smallStrong, color: palette.text },
  input: {
    minHeight: t.controlTall,
    borderWidth: 1,
    borderColor: palette.borderStrong,
    borderRadius: t.radius.md,
    paddingHorizontal: t.spacing.md,
    paddingVertical: t.px(0.6),
    color: palette.text,
    backgroundColor: palette.surface,
    ...t.typography.body,
  },
  inputFocus: { borderColor: palette.primary },
  inputError: { borderColor: palette.danger },
  helper: { ...t.typography.small, color: palette.textMuted },
  error: { ...t.typography.small, color: palette.danger },
}));
