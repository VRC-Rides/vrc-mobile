import { Ionicons } from "@expo/vector-icons";
import type { ReactNode } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";

import { BOOKING_STATUS } from "@/lib/format";
import { fonts, makeStyles, palette, useTokens } from "@/theme/tokens";

const useStyles = makeStyles((t) => ({
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: t.spacing.sm, padding: t.spacing.lg },
  muted: { ...t.typography.small, color: palette.textMuted },
  centered: { textAlign: "center" },
  body: { ...t.typography.body, color: palette.text },
  small: { ...t.typography.small, color: palette.text },
  strong: { fontFamily: fonts.bold },
  mutedText: { color: palette.textMuted },
  h2: { ...t.typography.h2, color: palette.text },
  h3: { ...t.typography.h3, color: palette.text },
  empty: {
    alignItems: "flex-start",
    gap: t.spacing.sm,
    paddingVertical: t.spacing.lg,
    borderTopWidth: 1,
    borderTopColor: palette.border,
  },
  section: { gap: t.spacing.sm, paddingVertical: t.spacing.md, borderTopWidth: 1, borderTopColor: palette.border },
  badge: {
    alignSelf: "flex-start",
    borderRadius: t.radius.sm,
    paddingHorizontal: t.spacing.sm,
    paddingVertical: t.px(0.1),
  },
  badgeText: { ...t.typography.caption, fontFamily: fonts.semibold, includeFontPadding: false },
  notice: { gap: t.spacing.xs, paddingLeft: t.spacing.md, borderLeftWidth: 3 },
  // Wraps at large text sizes: the value drops under its label instead of squeezing it.
  line: { flexDirection: "row", alignItems: "flex-start", columnGap: t.spacing.md },
  lineLabel: { flexShrink: 0, maxWidth: "62%" },
  lineValue: { flexShrink: 1, marginLeft: "auto", textAlign: "right" },
  segmented: { flexDirection: "row", flexWrap: "wrap", columnGap: t.spacing.lg },
  segment: {
    minHeight: t.control,
    justifyContent: "center",
    borderBottomWidth: 3,
    borderBottomColor: "transparent",
  },
  segmentOn: { borderBottomColor: palette.primary },
  segmentText: { ...t.typography.bodyStrong, fontFamily: fonts.medium, color: palette.textMuted },
  segmentTextOn: { color: palette.text, fontFamily: fonts.semibold },
  chip: {
    minHeight: t.control,
    justifyContent: "center",
    paddingHorizontal: t.px(0.85),
    borderRadius: t.radius.pill,
    borderWidth: 1,
    borderColor: "#B9B2AD",
    backgroundColor: palette.surface,
  },
  chipOn: { backgroundColor: palette.primary, borderColor: palette.primary },
  chipText: { ...t.typography.body, color: palette.text },
  chipTextOn: { color: palette.primaryFg, fontFamily: fonts.semibold },
  error: { ...t.typography.small, color: palette.danger },
  item: {
    flexDirection: "row",
    alignItems: "center",
    gap: t.spacing.md,
    minHeight: t.control,
    paddingVertical: t.spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: palette.border,
  },
  itemBody: { flex: 1, gap: t.px(0.1) },
  itemPressed: { backgroundColor: palette.surfaceAlt },
  choice: { gap: t.spacing.xs },
  rowWrap: { flexDirection: "row", gap: t.spacing.sm, flexWrap: "wrap", alignItems: "center" },
}));

/** Shared text styles for screens. */
export function useUi() {
  const s = useStyles();
  return { muted: s.muted, body: s.body, h3: s.h3, row: s.rowWrap };
}

export function Loading({ label = "Loading" }: { label?: string }): React.JSX.Element {
  const styles = useStyles();
  return (
    <View style={styles.center} accessibilityLiveRegion="polite">
      <ActivityIndicator color={palette.primary} />
      <Text style={[styles.muted, styles.centered]}>{label}</Text>
    </View>
  );
}

export function Empty({ title, body, action }: { title: string; body?: string; action?: ReactNode }): React.JSX.Element {
  const styles = useStyles();
  return (
    <View style={styles.empty}>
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

export function Badge({ status, label }: { status: string; label?: string }): React.JSX.Element {
  const styles = useStyles();
  const info = BOOKING_STATUS[status] ?? { label: status, tone: "default" as const };
  const tone = TONES[info.tone];
  return (
    <View style={[styles.badge, { backgroundColor: tone.bg }]}>
      <Text style={[styles.badgeText, { color: tone.fg }]}>{label ?? info.label}</Text>
    </View>
  );
}

/** A plain message with a thin coloured line at its side. No filled panel. */
export function Notice({ children, tone = "default" }: { children: ReactNode; tone?: keyof typeof TONES }): React.JSX.Element {
  const styles = useStyles();
  const color = tone === "default" ? palette.borderStrong : TONES[tone].fg;
  return (
    <View style={[styles.notice, { borderLeftColor: color }]} accessibilityRole="alert">
      <Text style={[styles.body, tone === "default" ? null : { color }]}>{children}</Text>
    </View>
  );
}

/** A block of content separated by a thin line. No box. */
export function Card({ children }: { children: ReactNode; booking?: boolean }): React.JSX.Element {
  const styles = useStyles();
  return <View style={styles.section}>{children}</View>;
}

export function Title({ children }: { children: ReactNode }): React.JSX.Element {
  const styles = useStyles();
  return (
    <Text style={styles.h2} accessibilityRole="header">
      {children}
    </Text>
  );
}

export function Line({ label, value, strong }: { label: string; value: string; strong?: boolean }): React.JSX.Element {
  const styles = useStyles();
  return (
    <View style={styles.line}>
      <Text style={[styles.body, styles.lineLabel, strong ? styles.strong : styles.mutedText]}>{label}</Text>
      <Text style={[styles.body, styles.lineValue, strong ? styles.strong : null]}>{value}</Text>
    </View>
  );
}

/** A list row with a title, optional small line and a chevron, as in the account screen design. */
export function ListRow({
  title,
  subtitle,
  right,
  onPress,
  chevron = true,
}: {
  title: string;
  subtitle?: string;
  right?: ReactNode;
  onPress?: () => void;
  chevron?: boolean;
}): React.JSX.Element {
  const styles = useStyles();
  const t = useTokens();
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? "button" : undefined}
      style={({ pressed }) => [styles.item, pressed ? styles.itemPressed : null]}
    >
      <View style={styles.itemBody}>
        <Text style={styles.body}>{title}</Text>
        {subtitle ? <Text style={styles.muted}>{subtitle}</Text> : null}
      </View>
      {right}
      {onPress && chevron ? <Ionicons name="chevron-forward-outline" size={t.iconSmall} color={palette.text} /> : null}
    </Pressable>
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
}): React.JSX.Element {
  const styles = useStyles();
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
            hitSlop={{ left: 8, right: 8 }}
            style={[styles.segment, selected ? styles.segmentOn : null]}
          >
            <Text style={[styles.segmentText, selected ? styles.segmentTextOn : null]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }): React.JSX.Element {
  const styles = useStyles();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      style={[styles.chip, selected ? styles.chipOn : null]}
    >
      <Text style={[styles.chipText, selected ? styles.chipTextOn : null]}>{label}</Text>
    </Pressable>
  );
}

export function ErrorText({ message }: { message: string | null | undefined }): React.JSX.Element | null {
  const styles = useStyles();
  if (!message) return null;
  return (
    <Text style={styles.error} accessibilityRole="alert">
      {message}
    </Text>
  );
}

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
}): React.JSX.Element {
  const styles = useStyles();
  return (
    <View style={styles.choice}>
      <Text style={styles.muted}>
        {label}
        {value === "" ? ": Choose" : ""}
      </Text>
      <View style={styles.rowWrap}>
        {options.map((o) => (
          <Chip key={o.value} label={o.label} selected={o.value === value} onPress={() => onChange(o.value)} />
        ))}
      </View>
    </View>
  );
}
