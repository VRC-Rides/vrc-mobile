import { useState } from "react";
import { Alert, Text, View } from "react-native";

import { bookings, checkPhotoUrl, errorMessage, type Booking, type StepRecord, type TripStep } from "@/api/vrc";
import { Button } from "@/components/Button";
import { PhotoSet } from "@/components/PhotoSet";
import { PrivatePhotos } from "@/components/PrivatePhotos";
import { TextField } from "@/components/TextField";
import { Card, Chip, ErrorText, useUi } from "@/components/UI";
import { useAction } from "@/hooks/useLoad";
import { localDate } from "@/lib/format";
import {
  EARLY,
  FUEL_CHOICES,
  KIND,
  STEP_NAME,
  missingText,
  otherParty,
  recordProblem,
  type Party,
  type StepKey,
} from "@/lib/tripSteps";
import { appendFile, type PickedFile } from "@/lib/upload";
import { makeStyles, palette } from "@/theme/tokens";

const useStyles = makeStyles((t) => ({
  step: { gap: t.spacing.sm, paddingTop: t.spacing.md, borderTopWidth: 1, borderTopColor: palette.border },
  sides: { flexDirection: "row", flexWrap: "wrap", gap: t.spacing.sm },
  side: { flexGrow: 1, flexBasis: t.px(12), gap: t.px(0.2), borderWidth: 1, borderColor: palette.border, borderRadius: t.radius.sm, padding: t.spacing.sm },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: t.spacing.xs },
  strong: { ...t.typography.bodyStrong, color: palette.text },
  form: { gap: t.spacing.sm },
}));

/** One side's reading, with its photos. */
export function Reading({ rec, label, you, timeZone }: { rec: StepRecord | null; label: string; you?: boolean; timeZone?: string }): React.JSX.Element {
  const ui = useUi();
  const styles = useStyles();
  return (
    <View style={styles.side} testID={`side-${label.toLowerCase()}`}>
      <Text style={styles.strong}>
        {label}
        {you ? " (you)" : ""}
      </Text>
      {rec ? (
        <>
          <Text style={ui.body}>
            Mileage {rec.odometer.toLocaleString("en-US")}, fuel {rec.fuel_level}%
          </Text>
          {rec.confirms_other ? <Text style={ui.muted}>Confirmed the other side's reading.</Text> : null}
          {rec.original_odometer !== null ? (
            <Text style={ui.muted}>
              Corrected from {rec.original_odometer.toLocaleString("en-US")}
              {rec.correction_note ? `: ${rec.correction_note}` : ""}
            </Text>
          ) : null}
          <PrivatePhotos urls={rec.photos.map((p) => checkPhotoUrl(p.id))} label={`${label} photo`} />
          <Text style={ui.muted}>{localDate(rec.created_at, timeZone, true)}</Text>
        </>
      ) : (
        <Text style={ui.muted}>Not recorded yet.</Text>
      )}
    </View>
  );
}

/** Sends a record or a confirmation; a 400 that starts with "early_return:" opens the early-return dialog. */
function useSendCheck(booking: Booking, key: StepKey, onDone: () => void) {
  const action = useAction();
  /** `make` builds the form again for the early-return resend (React Native forms only append). */
  const send = (make: (earlyOk: boolean) => FormData, earlyOk = false): Promise<boolean | undefined> =>
    action.run(async () => {
      try {
        await bookings.addCheck(booking.id, make(earlyOk));
      } catch (err) {
        const text = errorMessage(err);
        if (text.startsWith(EARLY)) {
          Alert.alert("Return the car early", text.slice(EARLY.length).trim(), [
            { text: "Not yet", style: "cancel" },
            {
              text: "Confirm early return",
              onPress: () => void send(make, true),
            },
          ]);
          return false;
        }
        throw err;
      }
      onDone();
      return true;
    });
  return { ...action, kind: KIND[key], send };
}

function RecordForm({
  booking,
  stepKey,
  need,
  onDone,
  onCancel,
}: {
  booking: Booking;
  stepKey: StepKey;
  need: { car: number; odometer: number };
  onDone: () => void;
  onCancel?: () => void;
}): React.JSX.Element {
  const ui = useUi();
  const styles = useStyles();
  const s = useSendCheck(booking, stepKey, onDone);
  const [mileage, setMileage] = useState("");
  const [fuel, setFuel] = useState("");
  const [cars, setCars] = useState<PickedFile[]>([]);
  const [dials, setDials] = useState<PickedFile[]>([]);
  const [problem, setProblem] = useState<string | null>(null);

  function submit(): void {
    const p = recordProblem({ mileage, fuel, cars: cars.length, dials: dials.length }, need);
    setProblem(p);
    if (p) return;
    void s.send((earlyOk) => {
      const fd = new FormData();
      fd.append("kind", s.kind);
      fd.append("odometer", String(Math.round(Number(mileage))));
      fd.append("fuel_level", fuel);
      for (const f of cars) {
        appendFile(fd, "photos", f);
        fd.append("photo_kinds", "car");
      }
      for (const f of dials) {
        appendFile(fd, "photos", f);
        fd.append("photo_kinds", "odometer");
      }
      if (earlyOk) fd.append("early_return_ok", "true");
      return fd;
    });
  }

  return (
    <View style={styles.form} accessibilityLabel={`Record the ${STEP_NAME[stepKey]}`}>
      <TextField label="Mileage" value={mileage} onChangeText={setMileage} keyboardType="number-pad" />
      <Text style={ui.h3}>Fuel level</Text>
      {fuel === "" ? <Text style={ui.muted}>Choose one.</Text> : null}
      <View style={styles.chips}>
        {FUEL_CHOICES.map((f) => (
          <Chip key={f.value} label={f.label} selected={fuel === f.value} onPress={() => setFuel(f.value)} />
        ))}
      </View>
      <PhotoSet
        label="Photos of the car"
        hint={`At least ${need.car}: every side and the interior. Seen only by you, the other side and VRC Rides.`}
        files={cars}
        onChange={setCars}
      />
      <PhotoSet label="Photo of the mileage reading" hint={`At least ${need.odometer}: the dashboard showing the mileage.`} files={dials} onChange={setDials} />
      <ErrorText message={problem ?? s.error} />
      <Button label={`Record the ${STEP_NAME[stepKey]}`} loading={s.busy} onPress={submit} />
      {onCancel ? <Button label="Back" variant="ghost" onPress={onCancel} /> : null}
    </View>
  );
}

function ConfirmOther({ booking, stepKey, onDone, onOwn }: { booking: Booking; stepKey: StepKey; onDone: () => void; onOwn: () => void }): React.JSX.Element {
  const styles = useStyles();
  const s = useSendCheck(booking, stepKey, onDone);
  return (
    <View style={styles.form}>
      <Button
        label="Confirm these readings"
        loading={s.busy}
        onPress={() => {
          void s.send((earlyOk) => {
            const fd = new FormData();
            fd.append("kind", s.kind);
            fd.append("confirm", "true");
            if (earlyOk) fd.append("early_return_ok", "true");
            return fd;
          });
        }}
      />
      <Button label="Record my own" variant="secondary" onPress={onOwn} />
      <ErrorText message={s.error} />
    </View>
  );
}

function CorrectForm({ booking, rec, onDone }: { booking: Booking; rec: StepRecord; onDone: () => void }): React.JSX.Element {
  const ui = useUi();
  const styles = useStyles();
  const [open, setOpen] = useState(false);
  const [mileage, setMileage] = useState("");
  const [note, setNote] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const { busy, error, run } = useAction();
  if (!open) return <Button label="Correct the mileage" variant="ghost" onPress={() => setOpen(true)} />;
  return (
    <View style={styles.form} accessibilityLabel="Correct the mileage">
      <TextField label="Right mileage" value={mileage} onChangeText={setMileage} keyboardType="number-pad" />
      <TextField label="Why it is corrected" value={note} onChangeText={setNote} maxLength={500} />
      <Text style={ui.muted}>Both sides see the first reading and your note, and both accept the result again.</Text>
      <ErrorText message={problem ?? error} />
      <Button
        label="Save the correction"
        loading={busy}
        onPress={() => {
          const p = !/^\d+$/.test(mileage.trim()) ? "Enter the right mileage." : !note.trim() ? "Say why it is corrected." : null;
          setProblem(p);
          if (p) return;
          void run(async () => {
            await bookings.correctReading(booking.id, rec.id, Math.round(Number(mileage)), note.trim());
            setOpen(false);
            onDone();
            return true;
          });
        }}
      />
      <Button label="Cancel" variant="ghost" onPress={() => setOpen(false)} />
    </View>
  );
}

function Accept({ booking, stepKey, onDone }: { booking: Booking; stepKey: StepKey; onDone: () => void }): React.JSX.Element {
  const { busy, error, run } = useAction();
  return (
    <View>
      <Button
        label="The readings differ, accept"
        loading={busy}
        onPress={() =>
          void run(async () => {
            await bookings.acceptDifference(booking.id, KIND[stepKey]);
            onDone();
            return true;
          })
        }
      />
      <ErrorText message={error} />
    </View>
  );
}

function Step({
  booking,
  stepKey,
  step,
  need,
  role,
  onDone,
  opensText,
}: {
  booking: Booking;
  stepKey: StepKey;
  step: TripStep;
  need: { car: number; odometer: number };
  role: Party | null;
  onDone: () => void;
  opensText?: string;
}): React.JSX.Element {
  const ui = useUi();
  const styles = useStyles();
  const [own, setOwn] = useState(false);
  const mine = role ? step[role] : null;
  const theirs = role ? step[otherParty(role)] : null;
  const anyRecord = !!(step.renter || step.owner);
  const canAct = !!role && step.open;
  const editable = stepKey === "pickup" ? ["confirmed", "in_progress"] : ["in_progress"];
  const notes = step.missing.map((m) => missingText(m, role, stepKey, step)).filter((t): t is string => !!t);
  const mustAccept = !booking.is_guest && !!role && !!mine && step.missing.includes(`${role}_accepts_difference`);
  return (
    <View style={styles.step} testID={`step-${stepKey}`}>
      <Text style={ui.h3}>{stepKey === "pickup" ? "Pickup" : "Return"}</Text>
      {!step.open && !anyRecord && stepKey === "pickup" && opensText ? <Text style={ui.body}>Pickup check opens at {opensText}.</Text> : null}
      {!step.open && !anyRecord && stepKey === "return" ? <Text style={ui.muted}>The return check opens once the trip has started.</Text> : null}
      {anyRecord || step.open ? (
        <View style={styles.sides}>
          <Reading rec={step.renter} label="Renter" you={role === "renter"} timeZone={booking.timezone} />
          <Reading rec={step.owner} label="Owner" you={role === "owner"} timeZone={booking.timezone} />
        </View>
      ) : null}
      {step.differ && !step.missing.some((m) => m.endsWith("_accepts_difference")) ? <Text style={ui.body}>The readings differ. Both sides accepted them.</Text> : null}
      {notes.length ? (
        <View testID={`missing-${stepKey}`}>
          {notes.map((t) => (
            <Text key={t} style={ui.muted}>
              {t}
            </Text>
          ))}
        </View>
      ) : null}
      {mustAccept ? <Accept booking={booking} stepKey={stepKey} onDone={onDone} /> : null}
      {canAct && !mine ? (
        theirs && !own ? (
          <ConfirmOther booking={booking} stepKey={stepKey} onDone={onDone} onOwn={() => setOwn(true)} />
        ) : (
          <RecordForm booking={booking} stepKey={stepKey} need={need} onDone={onDone} onCancel={theirs ? () => setOwn(false) : undefined} />
        )
      ) : null}
      {!booking.is_guest && role && mine && editable.includes(booking.status) ? <CorrectForm booking={booking} rec={mine} onDone={onDone} /> : null}
    </View>
  );
}

/** Pickup and return, both sides' records together with photos, and the form for the step that is open. */
export function ChecksPanel({ b, onDone }: { b: Booking; onDone: () => void }): React.JSX.Element | null {
  const ui = useUi();
  const steps = b.trip_steps;
  if (!steps) return null;
  const role: Party | null = b.viewer_role === "owner" ? "owner" : b.viewer_role === "admin" ? null : "renter";
  const showReturn = b.status === "in_progress" || b.status === "completed" || !!steps.return.renter || !!steps.return.owner;
  const showPickup = b.status !== "cancelled" || !!steps.pickup.renter || !!steps.pickup.owner;
  if (!showPickup && !showReturn) return null;
  return (
    <Card>
      <Text style={ui.h3}>Pickup and return</Text>
      <Text style={ui.muted}>
        Both of you record the mileage, fuel level and photos at pickup and again at return. It protects you both if there is a question later.
      </Text>
      {showPickup ? <Step booking={b} stepKey="pickup" step={steps.pickup} need={steps.photos_needed} role={role} onDone={onDone} opensText={steps.pickup.opens_text} /> : null}
      {showReturn ? <Step booking={b} stepKey="return" step={steps.return} need={steps.photos_needed} role={role} onDone={onDone} /> : null}
    </Card>
  );
}
