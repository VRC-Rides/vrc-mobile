import { useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { FlatList, KeyboardAvoidingView, Platform, Text, TextInput, View } from "react-native";

import { inbox, type Message } from "@/api/vrc";
import { Button } from "@/components/Button";
import { ErrorState } from "@/components/ErrorState";
import { ErrorText, Loading, Notice } from "@/components/UI";
import { useAction, useLoad } from "@/hooks/useLoad";
import { localDate } from "@/lib/format";
import { makeStyles, palette } from "@/theme/tokens";

export default function ThreadScreen(): JSX.Element {
  const styles = useStyles();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, loading, error, reload } = useLoad(async () => {
    const [conversation, messages] = await Promise.all([inbox.get(id), inbox.messages(id)]);
    return { conversation, messages };
  }, [id]);
  const [body, setBody] = useState("");
  const action = useAction();

  async function send(): Promise<void> {
    const text = body.trim();
    if (!text) return;
    const ok = await action.run(() => inbox.send(id, text));
    if (ok) {
      setBody("");
      await reload();
    }
  }

  if (loading && !data) return <Loading />;
  if (error || !data) return <ErrorState message={error ?? "Conversation not found."} onRetry={reload} />;

  return (
    <KeyboardAvoidingView style={styles.page} behavior={Platform.OS === "ios" ? "padding" : undefined} keyboardVerticalOffset={90}>
      <Text style={styles.subject}>{data.conversation.subject.title}</Text>
      <FlatList<Message>
        style={styles.flex}
        contentContainerStyle={styles.messages}
        data={data.messages}
        keyExtractor={(m) => String(m.id)}
        renderItem={({ item: m }) => (
          <View style={[styles.bubble, m.is_mine ? styles.mine : styles.theirs]}>
            <Text style={m.is_mine ? styles.mineText : styles.text}>{m.body}</Text>
            <Text style={[styles.time, m.is_mine ? styles.mineText : null]}>
              {m.is_mine ? "You" : m.sender_name}, {localDate(m.created_at, undefined, true)}
            </Text>
          </View>
        )}
      />
      {data.conversation.blocked ? (
        <Notice>Messaging is blocked in this conversation.</Notice>
      ) : (
        <View style={styles.composer}>
          <TextInput
            style={styles.input}
            value={body}
            onChangeText={setBody}
            placeholder="Write a message"
            placeholderTextColor={palette.textMuted}
            multiline
            accessibilityLabel="Message"
          />
          <Button label="Send" onPress={send} loading={action.busy} disabled={!body.trim()} />
        </View>
      )}
      <ErrorText message={action.error} />
      <Text style={styles.hint}>Keep payments and contact details on VRC Rides until a booking or offer is accepted.</Text>
    </KeyboardAvoidingView>
  );
}

const useStyles = makeStyles((t) => ({
  page: { flex: 1, backgroundColor: palette.bg, padding: t.spacing.md, gap: t.spacing.sm },
  flex: { flex: 1 },
  subject: { ...t.typography.h3, color: palette.text },
  messages: { gap: t.spacing.sm, paddingVertical: t.spacing.sm },
  bubble: { maxWidth: "85%", borderRadius: t.radius.md, padding: t.spacing.sm, gap: 2 },
  mine: { alignSelf: "flex-end", backgroundColor: palette.primary },
  theirs: { alignSelf: "flex-start", backgroundColor: palette.surface, borderWidth: 1, borderColor: palette.border },
  text: { ...t.typography.body, color: palette.text },
  mineText: { color: palette.primaryFg },
  time: { ...t.typography.small, color: palette.textMuted },
  composer: { flexDirection: "row", gap: t.spacing.sm, alignItems: "flex-end" },
  input: {
    flex: 1,
    minHeight: t.controlTall,
    maxHeight: t.px(7.5),
    borderWidth: 1,
    borderColor: palette.border,
    borderRadius: t.radius.md,
    paddingHorizontal: t.spacing.md,
    paddingVertical: t.spacing.sm,
    backgroundColor: palette.surface,
    color: palette.text,
    ...t.typography.body,
  },
  hint: { ...t.typography.small, color: palette.textMuted },
}));
