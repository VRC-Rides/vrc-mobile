import { useLocalSearchParams, useRouter } from "expo-router";
import { useRef, useState } from "react";
import { Pressable, Switch, Text, View } from "react-native";

import { updateProfile } from "@/api/account";
import { bookings, checkout, errorMessage, guest, identity, type Booking, type Checkout } from "@/api/vrc";
import { useAuth } from "@/auth/AuthContext";
import { Button } from "@/components/Button";
import { CardStep } from "@/components/CardStep";
import { ErrorState } from "@/components/ErrorState";
import { Field } from "@/components/Field";
import { FileField } from "@/components/FileField";
import { LicenseFields, licenseErrors, licenseForm, licenseParts, useLicenseDraft } from "@/components/LicenseFields";
import { PriceLines } from "@/components/PriceLines";
import { Screen } from "@/components/Screen";
import { TextField } from "@/components/TextField";
import { Card, ErrorText, Line, Loading, Notice, Title, useUi } from "@/components/UI";
import { useForm } from "@/hooks/useForm";
import { useLoad } from "@/hooks/useLoad";
import { QaTripLink } from "@/components/QaTripLink";
import { heldText } from "@/lib/format";
import { openWeb } from "@/lib/links";
import { saveTripToken } from "@/lib/tripToken";
import { buildForm, type PickedFile } from "@/lib/upload";
import { makeStyles, palette } from "@/theme/tokens";

/** What the card step needs to know once the booking exists. */
interface Started {
  booking: Booking;
  /** A guest's private trip token; absent for a signed-in renter. */
  token?: string;
  tripLink?: string;
}

/**
 * One visit: details, documents and card. A guest is asked only what this booking needs; a signed-in renter
 * skips what we already have. The card is held, not charged, until the booking is approved.
 */
export default function CheckoutScreen(): React.JSX.Element {
  const ui = useUi();
  const styles = useStyles();
  const router = useRouter();
  const { user, refresh } = useAuth();
  const params = useLocalSearchParams<{ vehicle: string; start: string; end: string; package?: string }>();
  const { data: co, loading, error, reload } = useLoad<Checkout>(
    () => checkout.get({ vehicle: params.vehicle, start_date: params.start, end_date: params.end, package: params.package }),
    [params.vehicle, params.start, params.end, params.package, user?.id],
  );
  const form = useForm();
  const [first, setFirst] = useState("");
  const [last, setLast] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [message, setMessage] = useState("");
  const [accept, setAccept] = useState(false);
  const [license, setLicense] = useLicenseDraft();
  const [provider, setProvider] = useState("");
  const [policy, setPolicy] = useState("");
  const [insuranceDoc, setInsuranceDoc] = useState<PickedFile | null>(null);
  const [sample, setSample] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [started, setStarted] = useState<Started | null>(null);
  const [done, setDone] = useState<Booking | null>(null);
  const sending = useRef(false);
  // One key for this visit, so a repeated send of the same form cannot make a second booking.
  const [visitKey] = useState(() => `visit-${Date.now()}-${Math.random().toString(36).slice(2)}`);
  // A signed-in renter's booking, once made, is kept so a retry after a failed document does not book twice.
  const made = useRef<Booking | null>(null);

  if (loading && !co) return <Loading />;
  if (error || !co) return <ErrorState message={error ?? "This booking could not be loaded."} onRetry={reload} />;

  const needs = co.needs;
  const useSample = sample && co.qa_tools;
  const signedIn = !!user;
  const askName = !signedIn || needs.name;
  const askPhone = needs.phone;

  const guestFields = (): Record<string, string | undefined> => {
    const base: Record<string, string | undefined> = {
      vehicle: String(co.vehicle.id),
      start_date: params.start,
      end_date: params.end,
      package: params.package,
      first_name: first.trim(),
      last_name: last.trim(),
      email: email.trim(),
      phone: phone.trim(),
      message: message.trim(),
      accept_terms: "true",
    };
    if (useSample) return { ...base, use_sample_documents: "true" };
    if (needs.license) Object.assign(base, licenseParts(license).fields);
    if (needs.insurance) {
      Object.assign(base, { insurance_provider: provider.trim(), insurance_policy_number: policy.trim() });
    }
    return base;
  };

  function validate(): boolean {
    const e: Record<string, string> = {};
    if (askName) {
      if (!first.trim()) e.first_name = "Enter your first name.";
      if (!last.trim()) e.last_name = "Enter your last name.";
    }
    if (!signedIn && !email.trim()) e.email = "Enter your email address.";
    if (askPhone && !phone.trim()) e.phone = "Enter your mobile phone number.";
    if (!useSample) {
      if (needs.license) Object.assign(e, licenseErrors(license));
      if (needs.insurance) {
        if (!provider.trim()) e.insurance_provider = "Enter the insurer.";
        if (!policy.trim()) e.insurance_policy_number = "Enter the policy number.";
        if (!insuranceDoc) e.insurance_document = "Add a photo or PDF of your insurance.";
      }
    }
    if (!signedIn && !accept) e.accept_terms = "Please accept the Terms and Privacy Policy.";
    return form.check(e);
  }

  async function submit(): Promise<void> {
    if (sending.current || !co || !validate()) return;
    sending.current = true;
    setBusy(true);
    setProblem(null);
    try {
      if (!signedIn) {
        const fd = buildForm(guestFields(), {
          ...(!useSample && needs.license ? licenseParts(license).files : {}),
          ...(!useSample && needs.insurance ? { insurance_document: insuranceDoc } : {}),
        });
        const reply = await guest.book(fd, visitKey);
        await saveTripToken(reply.booking.id, reply.trip_token, reply.booking.vehicle_name);
        setStarted({ booking: reply.booking, token: reply.trip_token, tripLink: reply.trip_link });
        return;
      }
      if (askName || askPhone) {
        await updateProfile({
          ...(askName ? { first_name: first.trim(), last_name: last.trim() } : {}),
          ...(askPhone ? { phone_number: phone.trim() } : {}),
        });
        await refresh();
      }
      if (needs.license) {
        if (useSample) await guest.sampleLicense();
        else await identity.submitLicence(licenseForm(license, { legal_name: `${user?.first_name ?? first} ${user?.last_name ?? last}`.trim() }));
      }
      const booking =
        made.current ??
        (await bookings.create({
          vehicle: co.vehicle.id,
          start_date: params.start,
          end_date: params.end,
          message: message.trim() || undefined,
          package: params.package ? Number(params.package) : undefined,
        }));
      made.current = booking;
      if (needs.insurance) {
        if (useSample) await bookings.sampleInsurance(booking.id);
        else if (insuranceDoc) {
          await bookings.uploadInsurance(
            booking.id,
            buildForm({ provider_name: provider.trim(), policy_number: policy.trim() }, { proof_document: insuranceDoc }),
          );
        }
      }
      setStarted({ booking });
    } catch (err) {
      form.fail(err);
      setProblem(errorMessage(err));
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }

  const title = co.vehicle.name;
  const summary = (
    <>
      <Title>{title}</Title>
      <Card>
        <Line label="Pickup" value={co.pickup_text} />
        <Line label="Return" value={co.return_text} />
        <PriceLines q={co.quote} />
      </Card>
    </>
  );

  if (done) {
    const text = heldText(done);
    return (
      <Screen scroll>
        <Title>{done.status === "confirmed" ? "You are booked" : "Card held"}</Title>
        {text ? <Text style={ui.body}>{text}</Text> : <Text style={ui.body}>Status: {done.status}.</Text>}
        {started?.tripLink ? <QaTripLink link={started.tripLink} /> : null}
        <Button
          label="View my trip"
          onPress={() =>
            started?.token
              ? router.replace(`/trip/${started.token}` as never)
              : router.replace({ pathname: "/booking/[id]", params: { id: String(done.id) } })
          }
        />
      </Screen>
    );
  }

  if (started) {
    return (
      <Screen scroll>
        {summary}
        {started.tripLink ? <QaTripLink link={started.tripLink} /> : null}
        <Text style={ui.h3}>Your card</Text>
        <CardStep
          booking={started.booking}
          tripToken={started.token}
          onDone={(b) => {
            if (started.token) setDone(b);
            else router.replace({ pathname: "/booking/[id]", params: { id: String(b.id) } });
          }}
        />
      </Screen>
    );
  }

  return (
    <Screen scroll>
      {summary}
      {!co.available ? <Notice tone="danger">{co.problems.join(" ") || "These dates are not available."}</Notice> : null}
      {co.approval_text ? <Text style={ui.muted}>{co.approval_text}</Text> : null}

      <Text style={ui.h3}>{signedIn ? "A few more details" : "Your details"}</Text>
      {askName ? (
        <View style={styles.row}>
          <View style={styles.col}>
            <TextField form={form} name="first_name" label="First name" value={first} onChangeText={setFirst} autoComplete="given-name" />
          </View>
          <View style={styles.col}>
            <TextField form={form} name="last_name" label="Last name" value={last} onChangeText={setLast} autoComplete="family-name" />
          </View>
        </View>
      ) : null}
      {!signedIn ? (
        <TextField
          form={form}
          name="email"
          label="Email"
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          keyboardType="email-address"
          autoComplete="email"
          textContentType="emailAddress"
        />
      ) : null}
      {askPhone ? (
        <TextField form={form} name="phone" label="Mobile phone" value={phone} onChangeText={setPhone} keyboardType="phone-pad" autoComplete="tel" />
      ) : null}

      {needs.license || needs.insurance ? (
        <>
          <Text style={ui.h3}>{needs.license && needs.insurance ? "Driver's license and insurance" : needs.license ? "Driver's license" : "Insurance"}</Text>
          {co.qa_tools ? (
            useSample ? (
              <Notice>Sample documents will be used (approved automatically).</Notice>
            ) : (
              <Button label="Use sample documents" variant="secondary" onPress={() => setSample(true)} />
            )
          ) : null}
        </>
      ) : null}
      {needs.license && !useSample ? (
        <>
          <Text style={ui.muted}>
            Needed to drive this car (age {co.vehicle.min_renter_age} or older). Reviewed by our team; stored privately.
          </Text>
          <LicenseFields form={form} draft={license} onChange={setLicense} />
        </>
      ) : null}
      {needs.insurance && !useSample ? (
        <>
          <Text style={ui.muted}>The owner has no checked policy for your dates, so add proof of your own insurance.</Text>
          <TextField form={form} name="insurance_provider" label="Insurer" value={provider} onChangeText={setProvider} />
          <TextField form={form} name="insurance_policy_number" label="Policy number" value={policy} onChangeText={setPolicy} />
          <Field form={form} name="insurance_document">
            <FileField personalDocument label="Insurance card or policy" file={insuranceDoc} onChange={(f) => { setInsuranceDoc(f); form.clear("insurance_document"); }} />
          </Field>
        </>
      ) : null}

      <TextField form={form} name="message" label="Message to the owner (optional)" value={message} onChangeText={setMessage} multiline />

      {!signedIn ? (
        <Field form={form} name="accept_terms">
          <View style={styles.terms}>
            <Switch
              value={accept}
              onValueChange={(v) => {
                setAccept(v);
                form.clear("accept_terms");
              }}
              accessibilityLabel="I accept the Terms and Privacy Policy"
            />
            <Text style={styles.small}>
              I accept the{" "}
              <Text style={styles.link} onPress={() => openWeb("/terms")} accessibilityRole="link">
                Terms
              </Text>{" "}
              and{" "}
              <Text style={styles.link} onPress={() => openWeb("/privacy")} accessibilityRole="link">
                Privacy Policy
              </Text>
              .
            </Text>
          </View>
        </Field>
      ) : null}

      <ErrorText message={problem ?? form.formError} />
      {co.hold_text ? <Text style={ui.body}>{co.hold_text}</Text> : null}
      <Button label="Continue to card" onPress={submit} loading={busy} disabled={!co.available} />
      {!signedIn ? (
        <Pressable
          onPress={() => router.push({ pathname: "/(auth)/login", params: { next: `/booking/checkout?vehicle=${params.vehicle}&start=${params.start}&end=${params.end}` } })}
          accessibilityRole="link"
        >
          <Text style={[styles.small, styles.center]}>Have an account? Log in</Text>
        </Pressable>
      ) : null}
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  row: { flexDirection: "row", gap: t.spacing.sm },
  col: { flex: 1 },
  terms: { flexDirection: "row", alignItems: "center", gap: t.spacing.sm },
  small: { ...t.typography.small, color: palette.text, flexShrink: 1 },
  link: { color: palette.primary, textDecorationLine: "underline" },
  center: { textAlign: "center", padding: t.spacing.sm },
}));
