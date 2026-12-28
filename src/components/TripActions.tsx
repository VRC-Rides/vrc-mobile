import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { useEffect, useState } from "react";
import { Alert, Pressable, Text, View } from "react-native";

import { bookings, type Booking, type CancelPreview, type Review, type TripCheck } from "@/api/vrc";
import { Button } from "@/components/Button";
import { TextField } from "@/components/TextField";
import { Card, ErrorText, Line, Notice, useUi } from "@/components/UI";
import { useAction, useLoad } from "@/hooks/useLoad";
import { localDate, money } from "@/lib/format";
import { appendFile } from "@/lib/upload";
import { makeStyles, palette, useTokens } from "@/theme/tokens";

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

const FUEL = [0, 25, 50, 75, 100];

/** Check-in (starts the trip) and check-out (owner's check-out completes it), with photos. */
export function ChecksPanel({ b, onDone }: { b: Booking; onDone: () => void }): React.JSX.Element | null {
  const ui = useUi();
  const styles = useStyles();
  const { data: checks, reload } = useLoad<TripCheck[]>(() => bookings.checks(b.id), [b.id, b.status]);
  // The backend opens check-in 24 hours before pickup (trips.services.record_check); the website uses the same rule.
  const opensAt = new Date(b.start_at).getTime() - 24 * 3600 * 1000;
  const [now] = useState(() => Date.now());
  const waitingForWindow = b.status === "confirmed" && now < opensAt;
  const kind = b.status === "confirmed" && !waitingForWindow ? "check_in" : b.status === "in_progress" ? "check_out" : null;
  const [odometer, setOdometer] = useState("");
  const [fuel, setFuel] = useState(100);
  const [notes, setNotes] = useState("");
  const [photos, setPhotos] = useState<ImagePicker.ImagePickerAsset[]>([]);
  const action = useAction();
  const party = b.viewer_role === "owner" ? "owner" : "renter";
  const mine = checks?.find((c) => c.kind === kind && c.party === party);

  // A new form (check-in done, now check-out) starts empty, not with the last reading.
  useEffect(() => {
    setOdometer("");
    setFuel(100);
    setNotes("");
    setPhotos([]);
  }, [kind]);

  if (!kind && !waitingForWindow && !checks?.length) return null;

  async function pick(): Promise<void> {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsMultipleSelection: true,
      selectionLimit: 12,
      quality: 0.6,
    });
    if (!res.canceled) setPhotos((p) => [...p, ...res.assets].slice(0, 12));
  }

  async function takePhoto(): Promise<void> {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      action.setError("Camera permission was not granted. You can allow it in Settings.");
      return;
    }
    const res = await ImagePicker.launchCameraAsync({ mediaTypes: ["images"], quality: 0.6 });
    if (!res.canceled) setPhotos((p) => [...p, ...res.assets].slice(0, 12));
  }

  async function submit(): Promise<void> {
    if (!kind) return;
    if (!/^\d+$/.test(odometer)) {
      action.setError("Enter the odometer reading.");
      return;
    }
    const fd = new FormData();
    fd.append("kind", kind);
    fd.append("odometer", odometer);
    fd.append("fuel_level", String(fuel));
    fd.append("notes", notes);
    photos.forEach((p, i) => {
      appendFile(fd, "photos", {
        uri: p.uri,
        name: p.fileName ?? `photo-${i + 1}.jpg`,
        type: p.mimeType ?? "image/jpeg",
      });
    });
    const ok = await action.run(() => bookings.addCheck(b.id, fd));
    if (ok) {
      setPhotos([]);
      await reload();
      onDone();
    }
  }

  return (
    <Card>
      <Text style={ui.h3}>Check-in and check-out</Text>
      {checks?.map((c) => (
        <Text key={c.id} style={ui.muted}>
          {c.kind === "check_in" ? "Check-in" : "Check-out"} by {c.party}: odometer {c.odometer.toLocaleString()}, fuel {c.fuel_level}%
        </Text>
      ))}
      {waitingForWindow ? (
        <Text style={ui.body}>
          Check-in opens {localDate(new Date(opensAt).toISOString(), b.timezone, true)}, 24 hours before pickup.
        </Text>
      ) : null}
      {kind && !mine ? (
        <>
          <Text style={ui.muted}>
            {kind === "check_in"
              ? "Take photos of every side, the interior and the odometer."
              : "Record the return. The trip completes when the owner checks out."}
          </Text>
          <TextField label="Odometer reading" value={odometer} onChangeText={setOdometer} keyboardType="number-pad" />
          <Text style={styles.label}>Fuel</Text>
          <View style={ui.row}>
            {FUEL.map((f) => (
              <Pressable
                key={f}
                onPress={() => setFuel(f)}
                accessibilityRole="button"
                accessibilityState={{ selected: fuel === f }}
                style={[styles.fuel, fuel === f ? styles.fuelOn : null]}
              >
                <Text style={fuel === f ? styles.fuelTextOn : styles.fuelText}>{f}%</Text>
              </Pressable>
            ))}
          </View>
          <TextField label="Notes (optional)" value={notes} onChangeText={setNotes} multiline />
          <Button label="Take a photo" variant="secondary" onPress={takePhoto} />
          <Button label={`Add photos (${photos.length})`} variant="secondary" onPress={pick} />
          <ErrorText message={action.error} />
          <Button label={kind === "check_in" ? "Check in" : "Check out"} onPress={submit} loading={action.busy} />
        </>
      ) : null}
    </Card>
  );
}

/** Two-way reviews after a completed trip. */
export function ReviewPanel({ b }: { b: Booking }): React.JSX.Element | null {
  const ui = useUi();
  const t = useTokens();
  const { data: reviews, reload } = useLoad<Review[]>(() => bookings.reviews(b.id), [b.id]);
  const [rating, setRating] = useState(5);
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
          <TextField label="Your review" value={comment} onChangeText={setComment} multiline />
          <ErrorText message={action.error} />
          <Button
            label="Post review"
            loading={action.busy}
            onPress={async () => {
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

const useStyles = makeStyles((t) => ({
  label: { ...t.typography.smallStrong, color: palette.text },
  fuel: {
    minHeight: t.control,
    minWidth: t.px(3.25),
    alignItems: "center",
    justifyContent: "center",
    borderRadius: t.radius.md,
    borderWidth: 1,
    borderColor: palette.border,
    paddingHorizontal: t.spacing.sm,
  },
  fuelOn: { backgroundColor: palette.primary, borderColor: palette.primary },
  fuelText: { color: palette.text },
  fuelTextOn: { color: palette.primaryFg },
}));
