import { useRouter } from "expo-router";
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";

import { inbox, rows, type Conversation } from "@/api/vrc";
import { ErrorState } from "@/components/ErrorState";
import { Empty, Loading } from "@/components/UI";
import { useLoad } from "@/hooks/useLoad";
import { localDate } from "@/lib/format";
import { palette, radius, spacing, typography } from "@/theme/tokens";

export default function InboxScreen(): JSX.Element {
  const router = useRouter();
  const { data, loading, error, reload } = useLoad<Conversation[]>(async () => rows(await inbox.list()));

  if (error && !data) return <ErrorState message={error} onRetry={reload} />;

  return (
    <FlatList
      style={styles.list}
      contentContainerStyle={styles.content}
      data={data ?? []}
      keyExtractor={(c) => String(c.id)}
      refreshControl={<RefreshControl refreshing={loading && !!data} onRefresh={reload} />}
      ListEmptyComponent={
        loading ? <Loading /> : <Empty title="No messages yet" body="Messages about trips and cars for sale appear here." />
      }
      ItemSeparatorComponent={() => <View style={{ height: spacing.sm }} />}
      renderItem={({ item: c }) => (
        <Pressable
          style={styles.row}
          accessibilityRole="button"
          accessibilityLabel={`${c.other_party?.first_name ?? "Conversation"} about ${c.subject.title}${c.unread_count ? `, ${c.unread_count} unread` : ""}`}
          onPress={() => router.push({ pathname: "/messages/[id]", params: { id: String(c.id) } })}
        >
          <View style={styles.flex}>
            <Text style={styles.title}>{c.other_party?.first_name ?? "Conversation"}</Text>
            <Text style={styles.meta}>{c.subject.title}</Text>
            <Text style={styles.preview} numberOfLines={1}>
              {c.last_message}
            </Text>
          </View>
          <View style={styles.right}>
            {c.last_message_at ? <Text style={styles.meta}>{localDate(c.last_message_at)}</Text> : null}
            {c.unread_count ? <Text style={styles.unread}>{c.unread_count}</Text> : null}
          </View>
        </Pressable>
      )}
    />
  );
}

const styles = StyleSheet.create({
  list: { backgroundColor: palette.bg },
  content: { padding: spacing.md },
  row: {
    flexDirection: "row",
    gap: spacing.sm,
    backgroundColor: palette.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: palette.border,
    padding: spacing.md,
  },
  flex: { flex: 1, gap: 2 },
  right: { alignItems: "flex-end", gap: spacing.xs },
  title: { ...typography.h3, color: palette.text },
  meta: { ...typography.small, color: palette.textMuted },
  preview: { ...typography.body, color: palette.text },
  unread: {
    ...typography.small,
    color: palette.primaryFg,
    backgroundColor: palette.primary,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    overflow: "hidden",
  },
});
