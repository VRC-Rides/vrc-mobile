import { useState } from "react";
import { Platform, Pressable, Text, View } from "react-native";

import { makeStyles, palette } from "@/theme/tokens";

// Lazy require so the project type-checks before `npm install` adds the
// native dep. The picker is a no-op fallback (text-only) until installed.
let DateTimePicker: unknown = null;
try {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  DateTimePicker = require("@react-native-community/datetimepicker").default;
} catch {
  DateTimePicker = null;
}

interface DateFieldProps {
  label: string;
  /** ISO date string (YYYY-MM-DD). */
  value: string;
  onChange: (value: string) => void;
  /** Earliest date the user may pick. */
  minimumDate?: Date;
  /** Latest date the user may pick. */
  maximumDate?: Date;
  error?: string | null;
}

function parseISODate(value: string): Date {
  // ISO YYYY-MM-DD parses fine; if blank/invalid, default to today.
  const d = value ? new Date(value + "T00:00:00") : new Date();
  return Number.isNaN(d.getTime()) ? new Date() : d;
}

function toISODate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatHumanDate(value: string): string {
  if (!value) return "Choose a date";
  const date = parseISODate(value);
  return date.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export function DateField({
  label,
  value,
  onChange,
  minimumDate,
  maximumDate,
  error,
}: DateFieldProps): React.JSX.Element {
  const styles = useStyles();
  const [open, setOpen] = useState(false);

  const handleChange = (_event: unknown, selected?: Date): void => {
    // iOS keeps the picker open (spinner/inline); Android closes after one tap.
    if (Platform.OS !== "ios") {
      setOpen(false);
    }
    if (selected) {
      onChange(toISODate(selected));
    }
  };

  // Render path when the native module isn't installed yet, degrade
  // gracefully to a read-only summary so the screen still builds.
  if (!DateTimePicker) {
    return (
      <View style={styles.wrap}>
        <Text style={styles.label}>{label}</Text>
        <View style={[styles.button, styles.fallback]}>
          <Text style={styles.muted}>
            Date picker not installed. Run `npm install` to enable.
          </Text>
        </View>
        {error ? <Text style={styles.error}>{error}</Text> : null}
      </View>
    );
  }

  const PickerComponent = DateTimePicker as React.ComponentType<{
    value: Date;
    mode: "date";
    display?: "default" | "spinner" | "calendar" | "inline";
    minimumDate?: Date;
    maximumDate?: Date;
    onChange: (event: unknown, date?: Date) => void;
  }>;

  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>{label}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${formatHumanDate(value)}`}
        onPress={() => setOpen(true)}
        style={({ pressed }) => [styles.button, pressed && styles.pressed]}
      >
        <Text style={[styles.value, !value && styles.placeholder]}>
          {formatHumanDate(value)}
        </Text>
      </Pressable>
      {error ? <Text style={styles.error}>{error}</Text> : null}

      {open && Platform.OS === "ios" ? (
        // iOS: inline spinner with a Done button.
        <View style={styles.iosContainer}>
          <PickerComponent
            value={parseISODate(value)}
            mode="date"
            display="inline"
            minimumDate={minimumDate}
            maximumDate={maximumDate}
            onChange={handleChange}
          />
          <Pressable onPress={() => setOpen(false)} style={styles.doneButton}>
            <Text style={styles.doneText}>Done</Text>
          </Pressable>
        </View>
      ) : null}

      {open && Platform.OS !== "ios" ? (
        // Android: native modal that fires onChange then auto-dismisses.
        <PickerComponent
          value={parseISODate(value)}
          mode="date"
          display="default"
          minimumDate={minimumDate}
          maximumDate={maximumDate}
          onChange={handleChange}
        />
      ) : null}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  wrap: { gap: t.spacing.xs },
  label: { ...t.typography.smallStrong, color: palette.text },
  button: {
    minHeight: t.controlTall,
    borderWidth: 1,
    borderColor: palette.borderStrong,
    borderRadius: t.radius.md,
    paddingHorizontal: t.spacing.md,
    justifyContent: "center",
    backgroundColor: palette.surface,
  },
  fallback: { borderStyle: "dashed" },
  pressed: { opacity: 0.85 },
  value: { ...t.typography.body, color: palette.text },
  placeholder: { color: palette.textMuted },
  muted: { ...t.typography.small, color: palette.textMuted },
  error: { ...t.typography.small, color: palette.danger },
  iosContainer: {
    marginTop: t.spacing.xs,
    backgroundColor: palette.surface,
    borderRadius: t.radius.md,
    borderWidth: 1,
    borderColor: palette.border,
    padding: t.spacing.sm,
  },
  doneButton: { alignSelf: "flex-end", padding: t.spacing.sm },
  doneText: { ...t.typography.bodyStrong, color: palette.primary },
}));
