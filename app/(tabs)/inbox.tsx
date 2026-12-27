import { useRouter } from "expo-router";
import { FlatList, Pressable, RefreshControl, Text, View } from "react-native";

import { inbox, rows, type Conversation } from "@/api/vrc";
import { useAuth } from "@/auth/AuthContext";
import { Button } from "@/components/Button";
import { LoginPrompt, PageHeader } from "@/components/Chrome";
import { ErrorState } from "@/components/ErrorState";
import { Empty, Loading } from "@/components/UI";
import { useLoad, useReloadOnFocus } from "@/hooks/useLoad";
import { localDate } from "@/lib/format";
import { makeStyles, palette } from "@/theme/tokens";

const useStyles = makeStyles((t) => ({
  root: { flex: 1, backgroundColor: palette.bg },
  list: { backgroundColor: palette.bg },
  content: { paddingHorizontal: t.gutter, paddingBottom: t.spacing.xl, width: "100%", maxWidth: t.px(46), alignSelf: "center" },
  row: {
    flexDirection: "row",
    gap: t.spacing.md,
    paddingVertical: t.px(1),
    borderBottomWidth: 1,
    borderBottomColor: palette.border,
  },
  flex: { flex: 1, gap: t.px(0.1) },
  right: { alignItems: "flex-end", gap: t.spacing.xs },
  title: { ...t.typography.h3, color: palette.text },
  meta: { ...t.typography.small, color: palette.textMuted },
  preview: { ...t.typography.body, color: palette.text },
  unread: {
    ...t.typography.caption,
    color: palette.primaryFg,
    backgroundColor: palette.primary,
    borderRadius: t.radius.pill,
    paddingHorizontal: t.spacing.sm,
    overflow: "hidden",
  },
}));

export default function InboxScreen(): React.JSX.Element {
  const styles = useStyles();
  const { user } = useAuth();
  if (!user) {
    return (
      <View style={styles.root}>
        <PageHeader title="Messages" />
        <LoginPrompt text="Log in to message owners and sellers." next="/(tabs)/inbox" />
      </View>
    );
  }
  return <Conversations />;
}

function Conversations(): React.JSX.Element {
  const styles = useStyles();
  const router = useRouter();
  const { data, loading, error, reload } = useLoad<Conversation[]>(async () => rows(await inbox.list()));

  useReloadOnFocus(reload);
  return (
    <View style={styles.root}>
      <PageHeader title="Messages" />
      {error && !data ? (
        <ErrorState message={error} onRetry={reload} />
      ) : (
        <FlatList
          style={styles.list}
          contentContainerStyle={styles.content}
          data={data ?? []}
          keyExtractor={(c) => String(c.id)}
          refreshControl={<RefreshControl refreshing={loading && !!data} onRefresh={reload} />}
          ListEmptyComponent={
            loading ? <Loading /> : <Empty
              title="No messages yet"
              body="Messages about trips and cars for sale appear here. To start one, open a car and tap Message."
              action={<Button label="Explore cars" onPress={() => router.push("/(tabs)/explore")} />}
            />
          }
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
                <Text style={styles.preview}>
                  {c.last_message && c.last_message_mine ? `You: ${c.last_message}` : c.last_message}
                </Text>
              </View>
              <View style={styles.right}>
                {c.last_message_at ? <Text style={styles.meta}>{localDate(c.last_message_at)}</Text> : null}
                {c.unread_count ? <Text style={styles.unread}>{c.unread_count}</Text> : null}
              </View>
            </Pressable>
          )}
        />
      )}
    </View>
  );
}
