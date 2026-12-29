import { useMemo, useRef, useState, type ReactNode } from "react";
import { KeyboardAvoidingView, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/Button";
import { ErrorText, useUi } from "@/components/UI";
import { ScrollContext } from "@/hooks/useForm";
import type { ScrollViewRef, ViewRef } from "@/lib/refTypes";
import { makeStyles, palette } from "@/theme/tokens";

const useStyles = makeStyles((t) => ({
  root: { flex: 1, backgroundColor: palette.bg },
  head: { paddingHorizontal: t.gutter, paddingTop: t.spacing.sm, gap: t.px(0.3) },
  track: { height: t.px(0.2), backgroundColor: palette.surfaceAlt, borderRadius: t.radius.sm },
  fill: { height: t.px(0.2), backgroundColor: palette.primary, borderRadius: t.radius.sm },
  progress: { ...t.typography.smallStrong, color: palette.text },
  summary: { gap: t.px(0.05), paddingTop: t.px(0.2) },
  summaryTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", columnGap: t.spacing.md },
  summaryName: { ...t.typography.bodyStrong, color: palette.text, flexShrink: 1 },
  summaryTotal: { ...t.typography.price, color: palette.text },
  summaryDates: { ...t.typography.small, color: palette.textMuted },
  body: { flex: 1 },
  content: { flexGrow: 1, paddingHorizontal: t.gutter, paddingTop: t.spacing.sm, gap: t.spacing.md },
  bar: {
    gap: t.spacing.sm,
    paddingHorizontal: t.gutter,
    paddingTop: t.spacing.md,
    backgroundColor: palette.bg,
    borderTopWidth: 1,
    borderTopColor: palette.border,
  },
}));

/** The car, the dates and the total, small enough to stay on every step. */
export function StepSummary({ name, dates, total, deposit }: { name: string; dates: string; total: string; deposit?: string }): React.JSX.Element {
  const styles = useStyles();
  return (
    <View style={styles.summary} accessibilityLabel={`${name}. ${dates}. Total ${total}.${deposit ? ` ${deposit}.` : ""}`}>
      <View style={styles.summaryTop}>
        <Text style={styles.summaryName}>
          {name}
        </Text>
        <Text style={styles.summaryTotal}>{total}</Text>
      </View>
      <Text style={styles.summaryDates}>
        {dates}
      </Text>
      {deposit ? <Text style={styles.summaryDates}>{deposit}</Text> : null}
    </View>
  );
}

/**
 * One step of a booking: progress, the car and total (they scroll away when the keyboard leaves little room), the questions, and one button that stays above the keyboard.
 * The questions do not scroll while they fit; if one cannot fit (very large text, a sideways phone with the keyboard
 * open) they scroll and the button stays where it is.
 */
export function StepShell({
  step,
  steps,
  title,
  summary,
  children,
  action,
  error,
}: {
  /** 1-based. Leave out `steps` for a single page. */
  step?: number;
  steps?: number;
  title?: string;
  summary?: ReactNode;
  children: ReactNode;
  action?: { label: string; onPress: () => void; loading?: boolean; disabled?: boolean };
  error?: string | null;
}): React.JSX.Element {
  const styles = useStyles();
  const ui = useUi();
  const insets = useSafeAreaInsets();
  const scrollRef = useRef<ScrollViewRef>(null);
  const contentRef = useRef<ViewRef>(null);
  const target = useMemo(() => ({ scrollRef, contentRef }), []);
  const [box, setBox] = useState(0);
  const [content, setContent] = useState(0);
  const overflows = content > box + 1;
  return (
    <KeyboardAvoidingView style={styles.root} behavior="padding">
      <View style={styles.head}>
        {step && steps && steps > 1 ? (
          <>
            <Text style={styles.progress} accessibilityRole="header">{`Step ${step} of ${steps}`}</Text>
            <View style={styles.track} accessibilityElementsHidden>
              <View style={[styles.fill, { width: `${Math.min(100, (step / steps) * 100)}%` }]} />
            </View>
          </>
        ) : null}
      </View>
      <ScrollContext.Provider value={target}>
        <ScrollView
          ref={scrollRef}
          style={styles.body}
          contentContainerStyle={styles.content}
          scrollEnabled={overflows}
          keyboardShouldPersistTaps="handled"
          onLayout={(e) => setBox(e.nativeEvent.layout.height)}
          onContentSizeChange={(_w, h) => setContent(h)}
        >
          <View ref={contentRef} collapsable={false} style={{ gap: styles.content.gap as number }}>
            {summary}
            {title ? <Text style={ui.h3}>{title}</Text> : null}
            {children}
          </View>
        </ScrollView>
      </ScrollContext.Provider>
      {action || error ? (
        <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 0) + (styles.bar.paddingTop as number) }]}>
          <ErrorText message={error} />
          {action ? <Button label={action.label} onPress={action.onPress} loading={action.loading} disabled={action.disabled} /> : null}
        </View>
      ) : null}
    </KeyboardAvoidingView>
  );
}
