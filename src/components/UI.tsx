import type { ReactNode } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";

import { BOOKING_STATUS } from "@/lib/format";
import { fonts, palette, radius, spacing, typography } from "@/theme/tokens";

export function Loading({ label = "Loading…" }: { label?: string }): JSX.Element {
  return (
    <View style={styles.center} accessibilityLiveRegion="polite">
      <ActivityIndicator color={palette.primary} />
      <Text style={styles.muted}>{label}</Text>
    </View>
  );
}

export function Empty({ title, body, action }: { title: string; body?: string; action?: ReactNode }): JSX.Element {
  return (
    <View style={[styles.card, styles.emptyCard]}>
      <Text style={styles.h3}>{title}</Text>
      {body ? <Text style={styles.muted}>{body}</Text> : null}
      {action}
    </View>
  );
}

const TONES = {
  default: { bg: palette.surfaceAlt, fg: palette.text },
  success: { bg: palette.successBg, fg: palette.success },
  warning: { bg: palette.warningBg, fg: palette.warning },
  danger: { bg: palette.dangerBg, fg: palette.danger },
} as const;

export function Badge({ status, label }: { status: string; label?: string }): JSX.Element {
  const info = BOOKING_STATUS[status] ?? { label: status, tone: "default" as const };
  const tone = TONES[info.tone];
  return (
    <View style={[styles.badge, { backgroundColor: tone.bg }]}>
      <Text style={[styles.badgeText, { color: tone.fg }]}>{label ?? info.label}</Text>
    </View>
  );
}

export function Notice({ children, tone = "default" }: { children: ReactNode; tone?: keyof typeof TONES }): JSX.Element {
  const t = TONES[tone];
  return (
    <View style={[styles.notice, { backgroundColor: t.bg }]} accessibilityRole="alert">
      <Text style={[styles.body, { color: t.fg }]}>{children}</Text>
    </View>
  );
}

/** Flat card with a thin line. `booking` adds the thick oxblood top edge. */
export function Card({ children, booking = false }: { children: ReactNode; booking?: boolean }): JSX.Element {
  return (
    <View style={[styles.card, booking ? styles.cardBooking : null]}>
      {booking ? <View style={styles.cardEdge} /> : null}
      {children}
    </View>
  );
}

export function Title({ children }: { children: ReactNode }): JSX.Element {
  return (
    <Text style={styles.h2} accessibilityRole="header">
      {children}
    </Text>
  );
}

export function Line({ label, value, strong }: { label: string; value: string; strong?: boolean }): JSX.Element {
  return (
    <View style={styles.line}>
      <Text style={[styles.body, styles.lineLabel, strong ? styles.strong : styles.mutedText]}>{label}</Text>
      <Text style={[styles.body, styles.lineValue, strong ? styles.strong : null]}>{value}</Text>
    </View>
  );
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}): JSX.Element {
  return (
    <View style={styles.segmented} accessibilityRole="tablist">
      {options.map((o) => {
        const selected = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            style={[styles.segment, selected ? styles.segmentOn : null]}
          >
            <Text
              style={[styles.segmentText, selected ? styles.segmentTextOn : null]}
            >
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }): JSX.Element {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      style={[styles.chip, selected ? styles.chipOn : null]}
    >
      <Text style={[styles.small, selected ? styles.chipTextOn : null]}>{label}</Text>
    </Pressable>
  );
}

export function ErrorText({ message }: { message: string | null | undefined }): JSX.Element | null {
  if (!message) return null;
  return (
    <Text style={styles.error} accessibilityRole="alert">
      {message}
    </Text>
  );
}

export const ui = StyleSheet.create({
  muted: { ...typography.small, color: palette.textMuted },
  body: { ...typography.body, color: palette.text },
  h3: { ...typography.h3, color: palette.text },
  row: { flexDirection: "row", gap: spacing.sm, flexWrap: "wrap", alignItems: "center" },
});

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: spacing.sm, padding: spacing.lg },
  muted: { ...typography.small, color: palette.textMuted, textAlign: "center" },
  mutedText: { color: palette.textMuted },
  body: { ...typography.body, color: palette.text },
  small: { ...typography.small, color: palette.text },
  strong: { fontFamily: fonts.bold },
  h2: { ...typography.h2, color: palette.text },
  h3: { ...typography.h3, color: palette.text },
  card: {
    backgroundColor: palette.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: palette.border,
    padding: spacing.md,
    gap: spacing.sm,
  },
  cardBooking: { paddingTop: spacing.md + 4, overflow: "hidden" },
  cardEdge: { position: "absolute", top: 0, left: 0, right: 0, height: 5, backgroundColor: palette.panel },
  emptyCard: { alignItems: "center" },
  badge: { alignSelf: "flex-start", borderRadius: radius.sm, paddingHorizontal: spacing.sm, paddingVertical: 2 },
  badgeText: { ...typography.caption, fontFamily: fonts.semibold, includeFontPadding: false, textAlignVertical: "center" },
  notice: { borderRadius: radius.md, padding: spacing.md },
  // Wraps at large text sizes: the value drops under its label instead of squeezing it.
  line: { flexDirection: "row", alignItems: "flex-start", columnGap: spacing.md },
  lineLabel: { flexShrink: 0, maxWidth: "62%" },
  lineValue: { flexShrink: 1, marginLeft: "auto", textAlign: "right" },
  segmented: { flexDirection: "row", gap: spacing.lg, borderBottomWidth: 1, borderBottomColor: palette.border },
  segment: { minHeight: 44, justifyContent: "center", marginBottom: -1, borderBottomWidth: 3, borderBottomColor: "transparent" },
  segmentOn: { borderBottomColor: palette.primary },
  segmentText: { ...typography.bodyStrong, fontFamily: fonts.medium, color: palette.textMuted },
  segmentTextOn: { color: palette.text, fontFamily: fonts.bold },
  chip: {
    minHeight: 40,
    justifyContent: "center",
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: palette.surface,
  },
  chipOn: { backgroundColor: palette.primary, borderColor: palette.primary },
  chipTextOn: { color: palette.primaryFg },
  error: { ...typography.small, color: palette.danger },
});

/** A required pick: starts empty with a "Choose" hint until the owner selects one. */
export function Choice<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: T; label: string }[];
  value: T | "";
  onChange: (v: T) => void;
}): JSX.Element {
  return (
    <View style={{ gap: spacing.xs }}>
      <Text style={ui.muted}>
        {label}
        {value === "" ? ": Choose" : ""}
      </Text>
      <Segmented<T> options={options} value={value as T} onChange={onChange} />
    </View>
  );
}
