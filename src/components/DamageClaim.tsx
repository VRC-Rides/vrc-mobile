import { useEffect, useState } from "react";
import { Image, Text, View } from "react-native";

import { fileHeaders } from "@/api/client";
import { bookings, damageClaims, rows, type Booking, type DamageClaim } from "@/api/vrc";
import { Button } from "@/components/Button";
import { TextField } from "@/components/TextField";
import { Card, ErrorText, Notice, useUi } from "@/components/UI";
import { useForm } from "@/hooks/useForm";
import { useAction, useLoad } from "@/hooks/useLoad";
import { money } from "@/lib/format";
import { openWeb } from "@/lib/links";
import { pickPhoto, type PickedFile } from "@/lib/upload";
import { makeStyles, palette } from "@/theme/tokens";

/** The owner has 48 hours after the return to report damage (the server checks too). */
const CLAIM_HOURS = 48;
const MAX_PHOTOS = 20;

function withinWindow(b: Pick<Booking, "end_at">, now = Date.now()): boolean {
  return now - new Date(b.end_at).getTime() <= CLAIM_HOURS * 3600_000;
}

const STATUS = { open: "waiting for review", approved: "approved", rejected: "not approved" } as const;

/** Private photos of a claim, loaded with the signed-in token. */
function ClaimPhotos({ ids }: { ids: number[] }): React.JSX.Element | null {
  const styles = useStyles();
  const [headers, setHeaders] = useState<Record<string, string> | null>(null);
  useEffect(() => {
    let alive = true;
    void fileHeaders().then((h) => alive && setHeaders(h));
    return () => {
      alive = false;
    };
  }, []);
  if (!ids.length || !headers) return null;
  return (
    <View style={styles.photos}>
      {ids.map((id, i) => (
        <Image
          key={id}
          source={{ uri: damageClaims.photoUrl(id), headers }}
          style={styles.photo}
          accessibilityLabel={`Claim photo ${i + 1}`}
        />
      ))}
    </View>
  );
}

function ClaimCard({ claim, b, onMessage }: { claim: DamageClaim; b: Booking; onMessage: () => void }): React.JSX.Element {
  const ui = useUi();
  const owner = b.viewer_role === "owner";
  const cur = claim.currency || b.currency;
  const taken = Number(claim.capture_amount) > 0;
  return (
    <Card>
      <Text style={ui.h3}>Damage claim: {STATUS[claim.status]}</Text>
      <Text style={ui.body}>Amount claimed: {money(claim.amount_requested, cur)}</Text>
      <Text style={ui.body}>{claim.description}</Text>
      <ClaimPhotos ids={claim.photo_ids} />
      {claim.status === "open" ? (
        <Text style={ui.muted}>
          {owner
            ? "Your payout is paused while an admin reviews this claim."
            : `Your deposit of ${money(b.deposit_amount, b.currency)} is held until an admin decides. You can answer the owner or contact support.`}
        </Text>
      ) : null}
      {claim.status === "approved" ? (
        <Text style={ui.body}>
          {taken
            ? `${owner ? "Taken from the renter's deposit" : "Taken from your deposit"}: ${money(claim.capture_amount, cur)}`
            : owner
              ? "Approved, with nothing taken from the deposit."
              : "Approved, with nothing taken from your deposit."}
        </Text>
      ) : null}
      {claim.status === "rejected" ? (
        <Text style={ui.body}>{owner ? "Your payout goes ahead." : "Your deposit is not charged for this claim."}</Text>
      ) : null}
      {claim.decision_note ? <Text style={ui.muted}>{claim.decision_note}</Text> : null}
      {owner ? null : (
        <>
          <Button label="Message the owner" variant="secondary" onPress={onMessage} />
          <Button label="Contact support" variant="ghost" onPress={() => openWeb("/contact")} />
        </>
      )}
    </Card>
  );
}

function ClaimForm({ b, onSent, onCancel }: { b: Booking; onSent: () => void; onCancel: () => void }): React.JSX.Element {
  const ui = useUi();
  const styles = useStyles();
  const form = useForm({ amount_requested: "amount" });
  const action = useAction(form);
  const [amount, setAmount] = useState("");
  const [what, setWhat] = useState("");
  const [photos, setPhotos] = useState<PickedFile[]>([]);
  const [photoError, setPhotoError] = useState<string | null>(null);

  async function add(source: "camera" | "library"): Promise<void> {
    setPhotoError(null);
    if (photos.length >= MAX_PHOTOS) {
      setPhotoError(`Up to ${MAX_PHOTOS} photos.`);
      return;
    }
    try {
      const p = await pickPhoto(source);
      if (p) setPhotos((all) => [...all, p]);
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : "Could not add the photo.");
    }
  }

  async function send(): Promise<void> {
    const e: Record<string, string> = {};
    const n = Number(amount.replace(",", "."));
    if (!amount.trim() || !(n > 0)) e.amount = "Enter the amount you are claiming.";
    if (!what.trim()) e.description = "Tell us what happened.";
    if (!form.check(e)) return;
    const fd = new FormData();
    fd.append("amount_requested", amount.trim());
    fd.append("description", what.trim());
    photos.forEach((p) => fd.append("photos", { uri: p.uri, name: p.name, type: p.type } as unknown as Blob));
    if (await action.run(() => bookings.damageClaim(b.id, fd))) onSent();
  }

  return (
    <Card>
      <Text style={ui.h3}>Report damage</Text>
      <Text style={ui.muted}>
        Open a claim within 48 hours of the return. An admin reviews it and may take part of the deposit. Your payout is
        paused until then.
      </Text>
      <TextField
        form={form}
        name="amount"
        label={`Amount claimed (${b.currency})`}
        value={amount}
        onChangeText={setAmount}
        keyboardType="decimal-pad"
      />
      <TextField form={form} name="description" label="What happened" value={what} onChangeText={setWhat} multiline maxLength={4000} />
      <View ref={(v) => form.register("photos", v)} collapsable={false} style={styles.group}>
        <Text style={ui.muted}>Photos of the damage</Text>
        {photos.map((p, i) => (
          <View key={`${p.uri}-${i}`} style={styles.photoRow}>
            <Text style={[ui.body, styles.photoName]}>{p.name}</Text>
            <Button
              label="Remove"
              variant="ghost"
              accessibilityLabel={`Remove ${p.name}`}
              onPress={() => setPhotos((all) => all.filter((_, j) => j !== i))}
            />
          </View>
        ))}
        <View style={styles.row}>
          <View style={styles.flex}>
            <Button label="Camera" variant="secondary" onPress={() => add("camera")} />
          </View>
          <View style={styles.flex}>
            <Button label="Photos" variant="secondary" onPress={() => add("library")} />
          </View>
        </View>
        <ErrorText message={photoError ?? form.errors.photos} />
      </View>
      <ErrorText message={form.formError} />
      <Button label="Send damage claim" variant="danger" loading={action.busy} onPress={send} />
      <Button label="Cancel" variant="ghost" onPress={onCancel} />
    </Card>
  );
}

/** Damage claim on a trip: the owner reports it, both sides see it. Loads its own claims. */
export function DamageClaimSection({ b, onMessage }: { b: Booking; onMessage: () => void }): React.JSX.Element | null {
  const { data, reload } = useLoad<DamageClaim[]>(async () => {
    try {
      return rows(await damageClaims.list()).filter((c) => c.booking === b.id);
    } catch {
      return [];
    }
  }, [b.id, b.status]);
  const [open, setOpen] = useState(false);
  const [sent, setSent] = useState(false);
  const claims = data ?? [];
  const hasOpen = claims.some((c) => c.status === "open");
  const owner = b.viewer_role === "owner";
  const canReport =
    owner && ["in_progress", "completed"].includes(b.status) && withinWindow(b) && !hasOpen && !sent;

  return (
    <>
      {sent && !claims.length ? <Notice tone="success">Claim sent. An admin will review it.</Notice> : null}
      {claims.map((c) => (
        <ClaimCard key={c.id} claim={c} b={b} onMessage={onMessage} />
      ))}
      {canReport && !open ? <Button label="Report damage" variant="secondary" onPress={() => setOpen(true)} /> : null}
      {canReport && open ? (
        <ClaimForm
          b={b}
          onCancel={() => setOpen(false)}
          onSent={() => {
            setOpen(false);
            setSent(true);
            void reload();
          }}
        />
      ) : null}
    </>
  );
}

const useStyles = makeStyles((t) => ({
  group: { gap: t.spacing.sm },
  row: { flexDirection: "row", gap: t.spacing.sm },
  flex: { flex: 1 },
  photoRow: { flexDirection: "row", alignItems: "center", gap: t.spacing.sm },
  photoName: { flex: 1 },
  photos: { flexDirection: "row", flexWrap: "wrap", gap: t.spacing.sm },
  photo: { width: t.px(5), height: t.px(5), borderRadius: t.radius.sm, backgroundColor: palette.surfaceAlt },
}));
