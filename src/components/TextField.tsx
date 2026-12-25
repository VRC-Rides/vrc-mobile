import { useState } from "react";
import { StyleSheet, Text, TextInput, View, type TextInputProps } from "react-native";

import { palette, radius, spacing, typography } from "@/theme/tokens";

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
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        placeholderTextColor={palette.textMuted}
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

const styles = StyleSheet.create({
  wrap: { gap: spacing.xs },
  label: { ...typography.smallStrong, color: palette.text },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: palette.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    color: palette.text,
    backgroundColor: palette.surface,
    ...typography.body,
  },
  inputFocus: { borderColor: palette.primary },
  inputError: { borderColor: palette.danger },
  helper: { ...typography.small, color: palette.textMuted },
  error: { ...typography.small, color: palette.danger },
});
