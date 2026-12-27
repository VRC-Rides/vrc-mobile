import { useRef, useState } from "react";
import { Text, TextInput, View, type TextInputProps } from "react-native";

import type { FormApi } from "@/hooks/useForm";
import { makeStyles, palette } from "@/theme/tokens";
import type { TextInputRef } from "@/lib/refTypes";

interface TextFieldProps extends TextInputProps {
  label: string;
  error?: string | null;
  helper?: string;
  /** With `name`: the error comes from the form, is cleared on typing, and the form can jump here. */
  form?: FormApi;
  name?: string;
}

export function TextField({
  label,
  error: errorProp,
  helper,
  form,
  name,
  style,
  onFocus,
  onBlur,
  ...inputProps
}: TextFieldProps): React.JSX.Element {
  const styles = useStyles();
  const [focused, setFocused] = useState(false);
  const input = useRef<TextInputRef>(null);
  const error = errorProp ?? (form && name ? form.errors[name] : null);
  return (
    <View style={styles.wrap} collapsable={false} ref={form && name ? (v) => form.register(name, v, input.current) : undefined}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        ref={input}
        placeholderTextColor={palette.textMuted}
        accessibilityLabel={label}
        {...inputProps}
        onChangeText={(v) => {
          if (form && name) form.clear(name);
          inputProps.onChangeText?.(v);
        }}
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
