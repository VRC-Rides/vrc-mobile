import { useRouter } from "expo-router";
import { Text, View } from "react-native";

import { me, type TodoItem } from "@/api/vrc";
import { Button } from "@/components/Button";
import { useLoad, useReloadOnFocus } from "@/hooks/useLoad";
import { localDate } from "@/lib/format";
import { makeStyles, palette } from "@/theme/tokens";

const VERBS: Record<string, string> = {
  booking_request: "Answer",
  offer_to_answer: "Answer",
  counter_to_answer: "Answer",
  payment_due: "Pay",
  trip_starting: "See trip",
  trip_ending: "See trip",
  check_in_needed: "Check in",
  check_out_needed: "Check out",
  claim_to_answer: "Answer",
  difference_to_accept: "Review",
  deposit_card_needed: "Add card",
  review_to_write: "Write review",
  unread_messages: "Read",
  license_needed: "Add license",
  payouts_setup: "Set up",
  listing_incomplete: "Continue",
};

/** Hide any row with nothing to do, and keep the server's order. */
export function visibleTodo(items: TodoItem[] | null | undefined, kinds?: string[]): TodoItem[] {
  return (items ?? []).filter((i) => i.count > 0 && (!kinds || kinds.includes(i.kind)));
}

/** The todo list, loaded on focus. `failed` is true when the server cannot say, so a screen can use its own cue. */
export function useTodo(): { items: TodoItem[]; loaded: boolean; failed: boolean; reload: () => Promise<void> } {
  const { data, error, reload } = useLoad<TodoItem[]>(async () => (await me.todo()).items ?? [], []);
  useReloadOnFocus(reload);
  return { items: data ?? [], loaded: !!data, failed: !!error && !data, reload };
}

const useStyles = makeStyles((t) => ({
  wrap: { borderTopWidth: 1, borderTopColor: palette.border },
  head: { ...t.typography.h3, color: palette.text, paddingTop: t.spacing.md },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: t.spacing.md,
    paddingVertical: t.spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: palette.border,
  },
  body: { flex: 1, gap: t.px(0.1) },
  label: { ...t.typography.body, color: palette.text },
  due: { ...t.typography.small, color: palette.textMuted },
  action: { flexShrink: 0 },
}));

/** What needs me now: one row per item with a button to the right place. Renders nothing when there is nothing to do. */
export function TodoList({ items, kinds, title = "Needs you now" }: { items: TodoItem[]; kinds?: string[]; title?: string }): React.JSX.Element | null {
  const styles = useStyles();
  const router = useRouter();
  const list = visibleTodo(items, kinds);
  if (!list.length) return null;
  return (
    <View style={styles.wrap}>
      <Text style={styles.head} accessibilityRole="header">
        {title}
      </Text>
      {list.map((i) => (
        <View key={i.kind} style={styles.row}>
          <View style={styles.body}>
            <Text style={styles.label}>{i.label}</Text>
            {i.due_at ? <Text style={styles.due}>By {i.due_text || localDate(i.due_at, undefined, true)}</Text> : null}
          </View>
          <View style={styles.action}>
            <Button
              label={VERBS[i.kind] ?? "Open"}
              variant="secondary"
              accessibilityLabel={`${VERBS[i.kind] ?? "Open"}: ${i.label}`}
              onPress={() => router.push(i.app_path as never)}
            />
          </View>
        </View>
      ))}
    </View>
  );
}
