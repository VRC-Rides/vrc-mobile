import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import type { ReactNode } from "react";
import { Image, Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/Button";
import { runStepBack } from "@/lib/stepBack";
import { makeStyles, palette, useTokens } from "@/theme/tokens";

const BADGE_RATIO = 424 / 480;

const useStyles = makeStyles((t) => ({
  stackBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: t.spacing.sm,
    minHeight: t.control + t.spacing.sm,
    paddingHorizontal: t.px(0.5),
    backgroundColor: palette.bg,
    borderBottomWidth: 1,
    borderBottomColor: palette.border,
  },
  stackBack: { width: t.control, height: t.control, alignItems: "center", justifyContent: "center" },
  stackTitle: { flex: 1, ...t.typography.h3, color: palette.text, paddingVertical: t.px(0.75) },
  head: {
    flexDirection: "row",
    alignItems: "center",
    gap: t.spacing.md,
    paddingHorizontal: t.gutter,
    paddingTop: t.px(0.35),
    paddingBottom: t.px(0.7),
    backgroundColor: palette.bg,
  },
  badge: { width: t.badgeLogo, height: t.badgeLogo * BADGE_RATIO },
  headTitle: { flex: 1, ...t.typography.h1, color: palette.text },
  prompt: { gap: t.spacing.md, paddingHorizontal: t.gutter, paddingVertical: t.spacing.md },
  promptText: { ...t.typography.body, color: palette.textMuted },
  bar: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    columnGap: t.spacing.md,
    rowGap: t.px(0.6),
    borderTopWidth: 1,
    borderTopColor: palette.border,
    paddingHorizontal: t.gutter,
    paddingTop: t.px(0.75),
    backgroundColor: palette.bg,
  },
  barLead: { flexGrow: 1, flexShrink: 1, flexBasis: t.px(8), gap: t.px(0.1) },
  barAction: { flexGrow: 1, flexShrink: 0 },
  barActionBtn: { paddingHorizontal: t.px(1.6) },
}));

/** Header for every stack screen: a Back arrow and the title, sized from the screen. */
export function StackHeader({ title, canGoBack }: { title?: string; canGoBack: boolean }): React.JSX.Element {
  const styles = useStyles();
  const t = useTokens();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.stackBar, { paddingTop: insets.top }]}>
      {canGoBack ? (
        <Pressable
          onPress={() => {
            // A screen made of steps takes Back one step at a time before it leaves.
            if (!runStepBack()) router.back();
          }}
          style={styles.stackBack}
          accessibilityRole="button"
          accessibilityLabel="Back"
        >
          <Ionicons name="chevron-back-outline" size={t.icon} color={palette.text} />
        </Pressable>
      ) : null}
      <Text style={[styles.stackTitle, canGoBack ? null : { paddingLeft: t.px(0.75) }]} accessibilityRole="header">
        {title}
      </Text>
    </View>
  );
}

/** Page head of a tab: optional badge, then the h1. Includes the status bar space. */
export function PageHeader({ title, badge = false, right }: { title: string; badge?: boolean; right?: ReactNode }): React.JSX.Element {
  const styles = useStyles();
  const t = useTokens();
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.head, { paddingTop: insets.top + t.spacing.sm }]}>
      {badge ? (
        <Image source={require("../../assets/badge.png")} style={styles.badge} accessibilityLabel="VRC Rides" />
      ) : null}
      <Text style={styles.headTitle} accessibilityRole="header">
        {title}
      </Text>
      {right}
    </View>
  );
}

/** Shown on tabs that need an account (Trips, Messages) to people who are not logged in. */
export function LoginPrompt({ text, next }: { text: string; next: string }): React.JSX.Element {
  const styles = useStyles();
  const router = useRouter();
  return (
    <View style={styles.prompt}>
      <Text style={styles.promptText}>{text}</Text>
      <Button label="Log in" onPress={() => router.push({ pathname: "/(auth)/login", params: { next } })} />
      <Button
        label="Create an account"
        variant="ghost"
        onPress={() => router.push({ pathname: "/(auth)/signup", params: { next } })}
      />
    </View>
  );
}

/** Fixed bar at the bottom of a screen: a lead (price) on the left, one button on the right. */
export function BottomBar({ lead, label, onPress, loading, disabled }: {
  lead: ReactNode;
  label: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
}): React.JSX.Element {
  const styles = useStyles();
  const t = useTokens();
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, t.spacing.md) }]}>
      <View style={styles.barLead}>{lead}</View>
      <View style={styles.barAction}>
        <Button label={label} onPress={onPress} loading={loading} disabled={disabled} style={styles.barActionBtn} />
      </View>
    </View>
  );
}
