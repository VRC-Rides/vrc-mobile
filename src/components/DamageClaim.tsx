import { useState } from "react";
import { Text, View } from "react-native";

import { bookings, damageClaims, type Booking, type DamageClaim } from "@/api/vrc";
import { Button } from "@/components/Button";
import { PhotoSet } from "@/components/PhotoSet";
import { PrivatePhotos } from "@/components/PrivatePhotos";
import { TextField } from "@/components/TextField";
import { Card, ErrorText, Notice, useUi } from "@/components/UI";
import { useAction } from "@/hooks/useLoad";
import { localDate, money } from "@/lib/format";
import { claimMoneyLine, claimResult, claimWord } from "@/lib/claimWords";
import { openWeb } from "@/lib/links";
import { appendFile, type PickedFile } from "@/lib/upload";
import { makeStyles, palette } from "@/theme/tokens";

const useStyles = makeStyles((t) => ({
  group: { gap: t.spacing.sm },
  answer: { gap: t.px(0.2), borderWidth: 1, borderColor: palette.border, borderRadius: t.radius.sm, padding: t.spacing.sm },
}));

/** The claim as both sides read it: amount, photos, what can be taken, the answer, and the decision. */
export function ClaimView({ claim, role }: { claim: DamageClaim; role: Booking["viewer_role"] }): React.JSX.Element {
  const ui = useUi();
  const styles = useStyles();
  const open = claim.status === "open";
  const ownerIds = (claim.photos ?? []).filter((p) => p.by === "owner").map((p) => p.id);
  const renterIds = (claim.photos ?? []).filter((p) => p.by === "renter").map((p) => p.id);
  // Older replies list only photo_ids; they are the owner's.
  const claimIds = claim.photos ? ownerIds : (claim.photo_ids ?? []);
  return (
    <View style={styles.group} testID="claim">
      <Text style={ui.h3}>
        Damage claim, {money(claim.amount_requested, claim.currency)} asked ({claimWord(claim)})
      </Text>
      <Text style={ui.body}>{claim.description}</Text>
      <PrivatePhotos urls={claimIds.map(damageClaims.photoUrl)} label="Claim photo" />
      {open ? (
        <>
          <Text style={ui.muted} testID="claim-takeable">
            {Number(claim.deposit_takeable) > 0
              ? `Up to ${money(claim.deposit_takeable, claim.currency)} can be taken from the deposit.`
              : "No deposit is held for this trip, so nothing can be taken through VRC Rides."}
          </Text>
          {claim.answer_due_text && !claim.renter_answered_at ? (
            <Text style={ui.muted} testID="claim-due">
              {role === "renter" ? `Answer by ${claim.answer_due_text}.` : `The renter can answer until ${claim.answer_due_text}.`}
            </Text>
          ) : null}
        </>
      ) : null}
      {claim.renter_answer ? (
        <View style={styles.answer} testID="claim-answer">
          <Text style={ui.h3}>
            {role === "renter" ? "Your answer" : "The renter's answer"}
            {claim.renter_answered_at ? ` (${localDate(claim.renter_answered_at, claim.timezone, true)})` : ""}
          </Text>
          <Text style={ui.body}>{claim.renter_answer}</Text>
          <PrivatePhotos urls={renterIds.map(damageClaims.photoUrl)} label="Answer photo" />
        </View>
      ) : null}
      {!open ? (
        <Notice tone={Number(claim.capture_amount ?? 0) > 0 ? "warning" : "default"}>
          {claimResult(claim)}
          {claimMoneyLine(claim, role) ? `\n${claimMoneyLine(claim, role)}` : ""}
          {claim.decision_note ? `\nReason: ${claim.decision_note}` : ""}
          {claim.decided_at ? `\n${localDate(claim.decided_at, claim.timezone, true)}` : ""}
        </Notice>
      ) : null}
    </View>
  );
}

function OpenForm({ b, onDone, onCancel }: { b: Booking; onDone: () => void; onCancel: () => void }): React.JSX.Element {
  const [what, setWhat] = useState("");
  const [amount, setAmount] = useState("");
  const [photos, setPhotos] = useState<PickedFile[]>([]);
  const [problem, setProblem] = useState<string | null>(null);
  const action = useAction();

  async function send(): Promise<void> {
    const n = Number(amount.replace(",", "."));
    const p = !what.trim() ? "Say what happened." : !(n > 0) ? "Enter the amount you ask for." : photos.length < 1 ? "Add at least one photo of the damage." : null;
    setProblem(p);
    if (p) return;
    const fd = new FormData();
    fd.append("description", what.trim());
    fd.append("amount_requested", String(n));
    photos.forEach((f) => appendFile(fd, "photos", f));
    if (await action.run(async () => (await bookings.damageClaim(b.id, fd), true))) onDone();
  }

  return (
    <View style={useStyles().group}>
      <TextField label="What happened" value={what} onChangeText={setWhat} multiline maxLength={4000} />
      <TextField label={`Amount asked (${b.currency})`} value={amount} onChangeText={setAmount} keyboardType="decimal-pad" />
      <PhotoSet label="Photos of the damage" hint="At least one. The renter and VRC Rides see them." files={photos} onChange={setPhotos} />
      <ErrorText message={problem ?? action.error} />
      <Button label="Send the claim" variant="danger" loading={action.busy} onPress={send} />
      <Button label="Cancel" variant="ghost" onPress={onCancel} />
    </View>
  );
}

function AnswerForm({ claim, onDone }: { claim: DamageClaim; onDone: () => void }): React.JSX.Element {
  const [text, setText] = useState("");
  const [photos, setPhotos] = useState<PickedFile[]>([]);
  const [problem, setProblem] = useState<string | null>(null);
  const action = useAction();
  return (
    <View style={useStyles().group} accessibilityLabel="Answer the claim">
      <TextField label="Your answer" value={text} onChangeText={setText} multiline maxLength={4000} />
      <PhotoSet label="Photos (optional)" hint="Anything that shows the car's condition." files={photos} onChange={setPhotos} />
      <ErrorText message={problem ?? action.error} />
      <Button
        label="Send my answer"
        loading={action.busy}
        onPress={async () => {
          const p = text.trim() ? null : "Write your answer.";
          setProblem(p);
          if (p) return;
          const fd = new FormData();
          fd.append("text", text.trim());
          photos.forEach((f) => appendFile(fd, "photos", f));
          if (await action.run(async () => (await damageClaims.answer(claim.id, fd), true))) onDone();
        }}
      />
    </View>
  );
}

/** The claim on a booking: the owner opens it, the renter answers it, both read the result. */
export function DamageClaimSection({ b, onMessage, onDone }: { b: Booking; onMessage: () => void; onDone: () => void }): React.JSX.Element | null {
  const ui = useUi();
  const [form, setForm] = useState(false);
  const claim = b.claim ?? null;
  const role = b.viewer_role;
  const canOpen = !!b.can_open_claim && role === "owner";
  if (!claim && !canOpen) return null;
  const answering = !!claim && claim.status === "open" && role === "renter" && !claim.renter_answered_at;
  return (
    <Card>
      <Text style={ui.h3}>{claim ? "Damage claim" : "Report damage"}</Text>
      {claim ? (
        <>
          {answering ? (
            <Notice tone="warning">
              The owner reported damage. Your answer goes to VRC Rides, who decide. Up to {money(claim.deposit_takeable, claim.currency)} can be taken from your deposit.
            </Notice>
          ) : null}
          <ClaimView claim={claim} role={role} />
          {answering ? <AnswerForm claim={claim} onDone={onDone} /> : null}
          {role === "renter" ? (
            <>
              <Button label="Message the owner" variant="secondary" onPress={onMessage} />
              <Button label="Contact support" variant="ghost" onPress={() => openWeb("/contact")} />
            </>
          ) : null}
        </>
      ) : form ? (
        <OpenForm
          b={b}
          onCancel={() => setForm(false)}
          onDone={() => {
            setForm(false);
            onDone();
          }}
        />
      ) : (
        <>
          <Text style={ui.muted}>
            Report damage within 48 hours of the return. VRC Rides reviews it, asks the renter to answer, and may take part of the deposit. One claim can be open at a time.
          </Text>
          <Button label="Report damage" variant="secondary" onPress={() => setForm(true)} />
        </>
      )}
    </Card>
  );
}
