import { forwardRef } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
  type GestureResponderEvent,
  type StyleProp,
  type ViewStyle,
} from "react-native";

import { palette, radius, spacing, typography } from "@/theme/tokens";

type Variant = "primary" | "secondary" | "ghost" | "danger" | "light" | "outlineLight";

interface ButtonProps {
  label: string;
  onPress?: (event: GestureResponderEvent) => void;
  variant?: Variant;
  disabled?: boolean;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}

function pressedBg(variant: Variant, pressed: boolean, bg: string): string {
  return variant === "primary" && pressed ? palette.primaryPressed : bg;
}

const variantStyles: Record<
  Variant,
  { bg: string; fg: string; border?: string }
> = {
  primary: { bg: palette.primary, fg: palette.primaryFg },
  secondary: { bg: palette.surface, fg: palette.text, border: palette.text },
  ghost: { bg: "transparent", fg: palette.primary },
  danger: { bg: palette.danger, fg: palette.primaryFg },
  // On the oxblood panel.
  light: { bg: palette.surface, fg: palette.panel },
  outlineLight: { bg: "transparent", fg: palette.panelText, border: palette.panelText },
};

export const Button = forwardRef<View, ButtonProps>(function Button(
  {
    label,
    onPress,
    variant = "primary",
    disabled = false,
    loading = false,
    style,
    accessibilityLabel,
  },
  ref,
) {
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
        { backgroundColor: pressedBg(variant, pressed, v.bg), borderColor: v.border ?? "transparent" },
        v.border ? styles.bordered : null,
        pressed && !isDisabled && variant !== "primary" ? styles.pressed : null,
        isDisabled ? styles.disabled : null,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={v.fg} />
      ) : (
        <Text style={[styles.label, { color: v.fg }]}>{label}</Text>
      )}
    </Pressable>
  );
});

const styles = StyleSheet.create({
  base: {
    minHeight: 48,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    borderRadius: radius.sm,
    alignItems: "center",
    justifyContent: "center",
  },
  bordered: { borderWidth: 1 },
  pressed: { opacity: 0.85 },
  disabled: { opacity: 0.5 },
  label: { ...typography.bodyStrong },
});
