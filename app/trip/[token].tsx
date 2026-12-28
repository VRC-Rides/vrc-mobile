import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { Alert, RefreshControl, ScrollView, Text, TextInput, View } from "react-native";

import {
  bookings,
  guest,
  inbox,
  type GuestTrip,
  type Message,
} from "@/api/vrc";
import { setTokens } from "@/auth/storage";
import { useAuth } from "@/auth/AuthContext";
import { Button } from "@/components/Button";
import { CardStep } from "@/components/CardStep";
import { ErrorState } from "@/components/ErrorState";
import { InsuranceProofForm } from "@/components/InsuranceProofForm";
import { LicenseFields, licenseErrors, licenseForm, useLicenseDraft } from "@/components/LicenseFields";
import { PickupCard } from "@/components/PickupCard";
import { PriceLines } from "@/components/PriceLines";
import { QaTripLink } from "@/components/QaTripLink";
import { isQaBuild } from "@/components/TestSiteNote";
import { TextField } from "@/components/TextField";
import { CancelPanel } from "@/components/TripActions";
import { TripStages } from "@/components/TripStages";
import { Badge, Card, ErrorText, Line, Loading, Notice, Title, useUi } from "@/components/UI";
import { useForm } from "@/hooks/useForm";
import { useAction, useLoad } from "@/hooks/useLoad";
import { documentStatusWord, heldText, localDate, pickupLabel, returnLabel } from "@/lib/format";
import { saveTripToken } from "@/lib/tripToken";
import { nextStep } from "@/lib/tripStages";
import { makeStyles, palette } from "@/theme/tokens";

/** A guest's trip, opened from the private trip link (vrcrides://trip/<token>) or right after booking. */
export default function GuestTripScreen(): React.JSX.Element {
  const ui = useUi();
  const styles = useStyles();
  const router = useRouter();
  const { user, refresh: refreshAuth } = useAuth();
  const { token: param } = useLocalSearchParams<{ token: string }>();
  const [token, setToken] = useState(param);
  const { data: trip, loading, error, reload } = useLoad<GuestTrip>(async () => {
    const t = await guest.trip(token);
    await saveTripToken(t.booking.id, token, t.booking.vehicle_name);
    return t;
  }, [token]);
  const { data: blockers } = useLoad<string[]>(
    async () => (trip ? (await bookings.requirements(trip.booking.id, token).catch(() => ({ blockers: [] }))).blockers : []),
    [trip?.booking.id],
  );
  const [newLink, setNewLink] = useState<string | null>(null);
  const action = useAction();

  if (loading && !trip) return <Loading />;
  if (error || !trip) {
    return <ErrorState title="This trip link did not open" message={error ?? "The link may have expired or been replaced."} onRetry={reload} />;
  }
  const b = trip.booking;
  const needs = (blockers ?? []).join(" ");
  const askLicense = trip.license_status === "rejected" || (trip.license_status === null && /licen[sc]e/i.test(needs));
  const askInsurance = trip.insurance_status === "rejected" || (trip.insurance_status === null && /insurance/i.test(needs));
  const held = heldText(b);
  const next = nextStep({ ...b, viewer_role: "renter" }, "");

  const replaceLink = (): void =>
    Alert.alert("Get a new private link?", "The old link stops working at once. We email you the new one.", [
      { text: "Keep this link", style: "cancel" },
      {
        text: "Get a new link",
        onPress: async () => {
          const r = await action.run(() => guest.replace(token));
          if (!r) return;
          await saveTripToken(b.id, r.trip_token, b.vehicle_name);
          setToken(r.trip_token);
          setNewLink(`/trip/${r.trip_token}`);
        },
      },
    ]);

  return (
    <ScrollView
      style={styles.page}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={reload} />}
    >
      <Title>{b.vehicle_name}</Title>
      <Badge status={b.status} />
      <TripStages b={b} />
      {held ? (
        <Card>
          <Text style={ui.body}>{held}</Text>
          {b.expires_at ? <Text style={ui.muted}>We need an answer by {localDate(b.expires_at, b.timezone, true)}</Text> : null}
        </Card>
      ) : null}
      {next.text ? (
        <Card>
          <Text style={ui.h3}>Next step</Text>
          <Text style={ui.body}>{next.text}</Text>
        </Card>
      ) : null}
      {newLink && isQaBuild() ? <QaTripLink link={newLink} /> : null}

      {b.status === "awaiting_payment" && b.can_pay ? (
        <CardStep booking={b} tripToken={token} onDone={() => void reload()} />
      ) : null}

      <Card>
        <Line label="Pickup" value={pickupLabel(b)} />
        <Line label="Return" value={returnLabel(b)} />
        <Line label="City" value={b.city} />
        {b.deposit_text ? <Text style={ui.muted}>{b.deposit_text}</Text> : null}
      </Card>
      {b.pickup ? <PickupCard pickup={b.pickup} role={b.viewer_role} /> : null}
      <Card>
        <PriceLines
          q={{
            currency: b.currency,
            days: b.days,
            subtotal: b.subtotal,
            addon_amount: b.addon_amount,
            service_fee: b.service_fee,
            tax: b.tax_amount,
            total: b.total_amount,
            deposit: b.deposit_amount,
          }}
        />
      </Card>

      {trip.license_status || trip.insurance_status || askLicense || askInsurance ? (
        <Card>
          <Text style={ui.h3}>Documents</Text>
          {trip.license_status ? <Line label="Driver's license" value={documentStatusWord(trip.license_status)} /> : null}
          {trip.insurance_status ? <Line label="Insurance" value={documentStatusWord(trip.insurance_status)} /> : null}
          {askLicense ? <LicenseUpload name={b.renter_name} token={token} onDone={reload} /> : null}
          {askInsurance ? <InsuranceProofForm bookingId={b.id} tripToken={token} onDone={reload} /> : null}
        </Card>
      ) : null}

      {trip.qa_tools && (askLicense || askInsurance) ? (
        <Card>
          <Button
            label="Use sample documents"
            variant="secondary"
            loading={action.busy}
            onPress={async () => {
              const ok = await action.run(async () => {
                if (askLicense) await guest.sampleLicense(token);
                if (askInsurance) await bookings.sampleInsurance(b.id, token);
                return true;
              });
              if (ok) await reload();
            }}
          />
        </Card>
      ) : null}

      <GuestMessages bookingId={b.id} conversationId={trip.conversation_id} token={token} onStarted={reload} />

      {trip.can_cancel ? <CancelPanel b={b} tripToken={token} onDone={reload} /> : null}

      {trip.can_add_password ? (
        <KeepTrips
          token={token}
          signedIn={!!user}
          proven={trip.link_proven}
          onAccount={async (bookingId) => {
            await refreshAuth();
            router.replace({ pathname: "/booking/[id]", params: { id: String(bookingId ?? b.id) } });
          }}
        />
      ) : null}

      <Card>
        <Text style={ui.muted}>This page is private. Anyone with the link can open this trip, so do not share it.</Text>
        <ErrorText message={action.error} />
        <Button label="Get a new private link" variant="ghost" onPress={replaceLink} />
      </Card>
    </ScrollView>
  );
}

function LicenseUpload({ name, token, onDone }: { name: string; token: string; onDone: () => void }): React.JSX.Element {
  const [draft, setDraft] = useLicenseDraft();
  const form = useForm();
  const action = useAction(form);
  async function send(): Promise<void> {
    if (!form.check(licenseErrors(draft))) return;
    if (await action.run(() => guest.submitLicense(licenseForm(draft, { legal_name: name }), token))) onDone();
  }
  return (
    <>
      <LicenseFields form={form} draft={draft} onChange={setDraft} />
      <ErrorText message={form.formError ?? action.error} />
      <Button label="Send driver's license" variant="secondary" onPress={send} loading={action.busy} />
    </>
  );
}

/** Messages with the owner about this trip only. */
function GuestMessages({
  bookingId,
  conversationId,
  token,
  onStarted,
}: {
  bookingId: number;
  conversationId: number | null;
  token: string;
  onStarted: () => void;
}): React.JSX.Element {
  const ui = useUi();
  const styles = useStyles();
  const [id, setId] = useState<number | null>(conversationId);
  const [body, setBody] = useState("");
  const action = useAction();
  const { data: messages, reload } = useLoad<Message[]>(async () => (id ? inbox.messages(id, token) : []), [id, token]);

  async function send(): Promise<void> {
    const text = body.trim();
    if (!text) return;
    let target = id;
    if (!target) {
      const c = await action.run(() => inbox.start({ booking: bookingId, body: text }, token));
      if (!c) return;
      setId(c.id);
      setBody("");
      onStarted();
      return;
    }
    const sent = await action.run(() => inbox.send(target as number, text, token));
    if (sent) {
      setBody("");
      await reload();
    }
  }

  return (
    <Card>
      <Text style={ui.h3}>Messages with the owner</Text>
      {(messages ?? []).length === 0 ? <Text style={ui.muted}>No messages yet.</Text> : null}
      {(messages ?? []).map((m) => (
        <View key={m.id} style={[styles.bubble, m.is_mine ? styles.mine : styles.theirs]}>
          <Text style={ui.body}>{m.body}</Text>
          <Text style={ui.muted}>
            {m.is_mine ? "You" : m.sender_name}, {localDate(m.created_at, undefined, true)}
          </Text>
        </View>
      ))}
      <TextInput
        style={styles.input}
        value={body}
        onChangeText={setBody}
        placeholder="Write a message"
        placeholderTextColor={palette.textMuted}
        multiline
        accessibilityLabel="Message"
      />
      <ErrorText message={action.error} />
      <Button label="Send" variant="secondary" onPress={send} loading={action.busy} disabled={!body.trim()} />
    </Card>
  );
}

/** "Add a password to keep your trips", or add this trip to the account you are logged in to. */
function KeepTrips({
  token,
  signedIn,
  proven,
  onAccount,
}: {
  token: string;
  signedIn: boolean;
  proven: boolean;
  onAccount: (bookingId?: number) => Promise<void>;
}): React.JSX.Element {
  const ui = useUi();
  const [password, setPassword] = useState("");
  const [result, setResult] = useState<"email_sent" | null>(null);
  const form = useForm();
  const action = useAction(form);

  async function keep(): Promise<void> {
    if (proven && password.length < 8) {
      form.check({ password: "Use at least 8 characters." });
      return;
    }
    const r = await action.run(() => guest.keep(token, proven ? password : undefined));
    if (!r) return;
    if (r.status === "account_created") {
      await setTokens(r.access, r.refresh);
      await onAccount();
    } else setResult("email_sent");
  }

  async function claim(): Promise<void> {
    const r = await action.run(() => guest.claim(token));
    if (r) await onAccount(r.booking_id);
  }

  if (signedIn) {
    return (
      <Card>
        <Text style={ui.h3}>Keep this trip in your account</Text>
        <ErrorText message={action.error} />
        <Button label="Add this trip to my account" variant="secondary" onPress={claim} loading={action.busy} />
      </Card>
    );
  }
  return (
    <Card>
      <Text style={ui.h3}>Add a password to keep your trips</Text>
      {result === "email_sent" ? (
        <Notice tone="success">We sent an email to finish.</Notice>
      ) : (
        <>
          {proven ? (
            <TextField
              form={form}
              name="password"
              label="Password"
              placeholder="At least 8 characters"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              textContentType="newPassword"
            />
          ) : null}
          <ErrorText message={form.formError ?? action.error} />
          <Button label={proven ? "Keep my trips" : "Add a password"} variant="secondary" onPress={keep} loading={action.busy} />
        </>
      )}
    </Card>
  );
}

const useStyles = makeStyles((t) => ({
  page: { backgroundColor: palette.bg },
  content: { padding: t.gutter, gap: t.spacing.md },
  bubble: { maxWidth: "90%", borderRadius: t.radius.md, padding: t.spacing.sm, gap: t.px(0.12) },
  mine: { alignSelf: "flex-end", backgroundColor: palette.surfaceAlt },
  theirs: { alignSelf: "flex-start", backgroundColor: palette.surface, borderWidth: 1, borderColor: palette.border },
  input: {
    minHeight: t.controlTall,
    textAlignVertical: "top",
    borderWidth: 1,
    borderColor: palette.borderStrong,
    borderRadius: t.radius.md,
    paddingHorizontal: t.spacing.md,
    paddingVertical: t.spacing.sm,
    backgroundColor: palette.surface,
    color: palette.text,
    ...t.typography.body,
  },
}));
