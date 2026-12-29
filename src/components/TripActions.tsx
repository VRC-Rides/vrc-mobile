import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { Alert, Pressable, Text, View } from "react-native";

import { bookings, type Booking, type CancelPreview, type Review } from "@/api/vrc";
import { Button } from "@/components/Button";
import { TextField } from "@/components/TextField";
import { Card, ErrorText, Line, Notice, useUi } from "@/components/UI";
import { useAction, useLoad } from "@/hooks/useLoad";
import { money } from "@/lib/format";
import { palette, useTokens } from "@/theme/tokens";

/** Cancel with the exact refund shown first (policy, timing, who cancels). */
export function CancelPanel({ b, onDone, tripToken }: { b: Booking; onDone: () => void; tripToken?: string }): React.JSX.Element | null {
  const ui = useUi();
  const [preview, setPreview] = useState<CancelPreview | null>(null);
  const [reason, setReason] = useState("");
  const action = useAction();
  if (!["requested", "awaiting_payment", "held", "confirmed"].includes(b.status)) return null;

  return (
    <Card>
      <Text style={ui.h3}>Cancel</Text>
      {!preview ? (
        <>
          <ErrorText message={action.error} />
          <Button
            label="See refund and cancel"
            variant="secondary"
            loading={action.busy}
            onPress={async () => {
              const p = await action.run(() => bookings.cancelPreview(b.id, tripToken));
              if (p) setPreview(p);
            }}
          />
        </>
      ) : (
        <>
          <Line label="Paid" value={money(preview.paid_amount, preview.currency)} />
          <Line label={`Refund (${Number(preview.refund_percent)}%)`} value={money(preview.refund_amount, preview.currency)} strong />
          <Text style={ui.muted}>{preview.rule}</Text>
          <TextField label="Reason (optional)" value={reason} onChangeText={setReason} />
          <ErrorText message={action.error} />
          <Button
            label="Cancel booking"
            variant="danger"
            loading={action.busy}
            onPress={() =>
              Alert.alert("Cancel this booking?", `Refund: ${money(preview.refund_amount, preview.currency)}`, [
                { text: "Keep booking", style: "cancel" },
                {
                  text: "Cancel booking",
                  style: "destructive",
                  onPress: async () => {
                    const ok = await action.run(() => bookings.cancel(b.id, reason.trim(), tripToken));
                    if (ok) onDone();
                  },
                },
              ])
            }
          />
        </>
      )}
    </Card>
  );
}

/** Two-way reviews after a completed trip. */
export function ReviewPanel({ b }: { b: Booking }): React.JSX.Element | null {
  const ui = useUi();
  const t = useTokens();
  const { data: reviews, reload } = useLoad<Review[]>(() => bookings.reviews(b.id), [b.id]);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const action = useAction();
  if (b.status !== "completed") return null;
  const direction = b.viewer_role === "owner" ? "owner_to_renter" : "renter_to_owner";
  const mine = reviews?.find((r) => r.direction === direction);

  return (
    <Card>
      <Text style={ui.h3}>Reviews</Text>
      {reviews?.map((r) => (
        <Text key={r.id} style={ui.body}>
          {r.author_name}, {r.rating} of 5: {r.comment}
        </Text>
      ))}
      {!mine ? (
        <>
          <View style={ui.row} accessibilityRole="radiogroup" accessibilityLabel="Rating">
            {[1, 2, 3, 4, 5].map((n) => (
              <Pressable
                key={n}
                onPress={() => setRating(n)}
                accessibilityRole="radio"
                accessibilityLabel={`${n} star${n === 1 ? "" : "s"}`}
                accessibilityState={{ checked: rating === n }}
                hitSlop={8}
              >
                <Ionicons name={n <= rating ? "star" : "star-outline"} size={t.px(2)} color={n <= rating ? palette.primary : palette.borderStrong} />
              </Pressable>
            ))}
          </View>
          {rating === 0 ? <Text style={ui.muted}>Choose a rating.</Text> : null}
          <TextField label="Your review" value={comment} onChangeText={setComment} multiline />
          <ErrorText message={action.error} />
          <Button
            label="Post review"
            loading={action.busy}
            onPress={async () => {
              if (rating < 1) {
                action.setError("Choose a rating from 1 to 5 stars.");
                return;
              }
              const ok = await action.run(() => bookings.review(b.id, rating, comment.trim()));
              if (ok) await reload();
            }}
          />
        </>
      ) : (
        <Notice tone="success">Thanks for your review.</Notice>
      )}
    </Card>
  );
}
