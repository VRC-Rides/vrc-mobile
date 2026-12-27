import { forwardRef } from "react";
import {
  ActivityIndicator,
  Pressable,
  Text,
  type GestureResponderEvent,
  type StyleProp,
  type ViewStyle,
} from "react-native";

import { makeStyles, palette } from "@/theme/tokens";
import type { ViewRef } from "@/lib/refTypes";

/** primary: the one main button. secondary: outline. ghost: a quiet underlined link. danger: outline in red text. */
type Variant = "primary" | "secondary" | "ghost" | "danger";

interface ButtonProps {
  label: string;
  onPress?: (event: GestureResponderEvent) => void;
  variant?: Variant;
  disabled?: boolean;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}

const variantStyles: Record<Variant, { bg: string; fg: string; border?: string; underline?: boolean }> = {
  primary: { bg: palette.primary, fg: palette.primaryFg },
  secondary: { bg: palette.surface, fg: palette.text, border: palette.borderStrong },
  ghost: { bg: "transparent", fg: palette.text, underline: true },
  danger: { bg: palette.surface, fg: palette.danger, border: palette.danger },
};

const useStyles = makeStyles((t) => ({
  base: {
    minHeight: t.controlTall,
    paddingHorizontal: t.spacing.md,
    paddingVertical: t.px(0.6),
    borderRadius: t.radius.sm,
    alignItems: "center",
    justifyContent: "center",
  },
  ghost: { minHeight: t.control },
  bordered: { borderWidth: 1 },
  pressed: { opacity: 0.85 },
  disabled: { opacity: 0.5 },
  label: { ...t.typography.button, textAlign: "center" },
  underline: { textDecorationLine: "underline", fontFamily: t.typography.body.fontFamily },
}));

export const Button = forwardRef<ViewRef, ButtonProps>(function Button(
  { label, onPress, variant = "primary", disabled = false, loading = false, style, accessibilityLabel },
  ref,
) {
  const styles = useStyles();
  const v = variantStyles[variant];
  const isDisabled = disabled || loading;
  return (
    <Pressable
      ref={ref}
      onPress={onPress}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      style={({ pressed }) => [
        styles.base,
        variant === "ghost" ? styles.ghost : null,
        {
          backgroundColor: variant === "primary" && pressed ? palette.primaryPressed : v.bg,
          borderColor: v.border ?? "transparent",
        },
        v.border ? styles.bordered : null,
        pressed && !isDisabled && variant !== "primary" ? styles.pressed : null,
        isDisabled ? styles.disabled : null,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={v.fg} />
      ) : (
        <Text style={[styles.label, { color: v.fg }, v.underline ? styles.underline : null]}>{label}</Text>
      )}
    </Pressable>
  );
});
