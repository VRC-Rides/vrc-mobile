import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { Pressable, Switch, Text, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { updateProfile } from "@/api/account";
import { bookings, checkout, errorMessage, guest, identity, type Booking, type Checkout, type FreeWindow } from "@/api/vrc";
import { useAuth } from "@/auth/AuthContext";
import { Button } from "@/components/Button";
import { CardStep } from "@/components/CardStep";
import { ErrorState } from "@/components/ErrorState";
import { Field } from "@/components/Field";
import { FileField } from "@/components/FileField";
import { LICENSE_QUESTIONS, LicenseQuestionField, licenseErrors, licenseForm, licenseParts, useLicenseDraft } from "@/components/LicenseFields";
import { QaTripLink } from "@/components/QaTripLink";
import { Screen } from "@/components/Screen";
import { StepShell, StepSummary } from "@/components/StepShell";
import { TextField } from "@/components/TextField";
import { UnavailableOptions } from "@/components/UnavailableOptions";
import { Notice, Title, useUi, Loading } from "@/components/UI";
import { useForm } from "@/hooks/useForm";
import { useLoad } from "@/hooks/useLoad";
import { dateRangeText, depositLine, heldText, money } from "@/lib/format";
import { openWeb } from "@/lib/links";
import { useStepBack } from "@/lib/stepBack";
import { pageIndex, pagesFor, placeOf, roomForBlocks, type Block, type Metrics, type Page, type Place, type StepGroup } from "@/lib/steps";
import { saveTripToken } from "@/lib/tripToken";
import { buildForm, type PickedFile } from "@/lib/upload";
import { makeStyles, palette, useTokens } from "@/theme/tokens";

/** What the card step needs to know once the booking exists. */
interface Started {
  booking: Booking;
  /** A guest's private trip token; absent for a signed-in renter. */
  token?: string;
  tripLink?: string;
}

/** The answers that are not personal documents, kept in memory only so Back to the guest choice and forward again does not empty them. */
interface Kept {
  first: string;
  last: string;
  email: string;
  phone: string;
  message: string;
  accept: boolean;
}
let kept: Record<string, Kept> = {};
/** The unpaid booking made for one set of dates, so going back and returning shows the same booking, never a second one. */
let unpaid: Record<string, Started> = {};
/** The unpaid booking for these dates, unless its time to pay has run out. */
function liveUnpaid(key: string): Started | null {
  const s = unpaid[key];
  if (!s) return null;
  const until = s.booking.expires_at ? new Date(s.booking.expires_at).getTime() : null;
  return until !== null && until <= Date.now() ? null : s;
}
const EXPIRED_NOTE = "Your time to pay ran out, so these dates were released. Check them and continue.";
/** Release every unpaid booking of this person except the one for these dates (dates, times or car changed, or time ran out). Best effort. */
async function releaseOthers(keep: string): Promise<void> {
  const old = Object.entries(unpaid).filter(([k]) => k !== keep);
  for (const [k] of old) delete unpaid[k];
  await Promise.all(
    old.map(([, s]) => bookings.cancel(s.booking.id, "Dates changed before paying", s.token).catch(() => undefined)),
  );
}
/** Forget what is kept (after a booking, and in tests). */
export function forgetKept(): void {
  kept = {};
  unpaid = {};
}

const LICENSE_NOTE = (age: number): string => `Needed to drive this car (age ${age} or older). Reviewed by our team; stored privately.`;
const INSURANCE_NOTE = "The owner has no checked policy for your dates, so add proof of your own insurance.";
const TERMS = "I accept the Terms and Privacy Policy.";

/**
 * One visit in short steps: your details, driver's license, insurance, message and terms, then the card. Each step
 * fits the room the person has; with less room there are more, shorter steps. A guest is asked only what this
 * booking needs; a signed-in renter skips what we already have. The card is held, not charged, until approval.
 * Back goes one step at a time and keeps what was typed. The license is held in memory only, never stored.
 */
export default function CheckoutScreen(): React.JSX.Element {
  const ui = useUi();
  const styles = useStyles();
  const router = useRouter();
  const { user, refresh } = useAuth();
  const params = useLocalSearchParams<{ vehicle: string; start: string; end: string; startTime?: string; endTime?: string; package?: string }>();
  const { data: co, loading, error, reload } = useLoad<Checkout>(
    () =>
      checkout.get({
        vehicle: params.vehicle,
        start_date: params.start,
        end_date: params.end,
        start_time: params.startTime,
        end_time: params.endTime,
        package: params.package,
      }),
    [params.vehicle, params.start, params.end, params.startTime, params.endTime, params.package, user?.id],
  );
  const form = useForm();
  const memory = kept[params.vehicle] ?? null;
  const [first, setFirst] = useState(memory?.first ?? "");
  const [last, setLast] = useState(memory?.last ?? "");
  const [email, setEmail] = useState(memory?.email ?? "");
  const [phone, setPhone] = useState(memory?.phone ?? "");
  const [message, setMessage] = useState(memory?.message ?? "");
  const [accept, setAccept] = useState(memory?.accept ?? false);
  const [license, setLicense] = useLicenseDraft();
  const [provider, setProvider] = useState("");
  const [policy, setPolicy] = useState("");
  const [insuranceDoc, setInsuranceDoc] = useState<PickedFile | null>(null);
  const [sample, setSample] = useState(false);
  const [busy, setBusy] = useState(false);
  const tripKey = `${params.vehicle}|${params.start}|${params.end}|${params.startTime ?? ""}|${params.endTime ?? ""}|${params.package ?? ""}|${user?.id ?? "guest"}`;
  const [problem, setProblem] = useState<string | null>(() => (unpaid[tripKey] && !liveUnpaid(tripKey) ? EXPIRED_NOTE : null));
  const [started, setStarted] = useState<Started | null>(() => liveUnpaid(tripKey));
  const [done, setDone] = useState<Booking | null>(null);
  const [at, setAt] = useState<Place>(() => (liveUnpaid(tripKey) ? { group: "card", sub: 0 } : { group: "", sub: 0 }));
  const sending = useRef(false);
  // One key for this visit, so a repeated send of the same form cannot make a second booking.
  const [visitKey] = useState(() => `visit-${Date.now()}-${Math.random().toString(36).slice(2)}`);
  // A signed-in renter's booking, once made, is kept so a retry after a failed document does not book twice.
  const made = useRef<{ key: string; booking: Booking } | null>(liveUnpaid(tripKey) ? { key: tripKey, booking: liveUnpaid(tripKey)!.booking } : null);

  const t = useTokens();
  const { fontScale } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  useEffect(() => {
    kept[params.vehicle] = { first, last, email, phone, message, accept };
  }, [params.vehicle, first, last, email, phone, message, accept]);

  const needs = co?.needs;
  useEffect(() => {
    setStarted(liveUnpaid(tripKey));
    setProblem(unpaid[tripKey] && !liveUnpaid(tripKey) ? EXPIRED_NOTE : null);
  }, [tripKey]);
  const useSample = sample && !!co?.qa_tools;
  const signedIn = !!user;
  const askName = !signedIn || !!needs?.name;
  const askPhone = !!needs?.phone;

  const metrics: Metrics = useMemo(() => ({ rem: t.rem, fontScale, width: t.width - 2 * t.gutter, control: t.controlTall }), [t, fontScale]);
  const room = roomForBlocks(t.height, metrics, insets);

  const holdFull = co ? [co.hold_text, co.quote?.late_pickup_text].filter(Boolean).join(" ") : "";
  const pages: Page[] = useMemo(() => {
    if (!co || !needs) return [];
    const sampleBlock: Block[] = co.qa_tools && !useSample ? [{ id: "sample", kind: "choice" }] : [];
    const groups: StepGroup[] = [];
    const details: Block[] = [];
    if (askName) details.push({ id: "name", kind: "row", fields: ["first_name", "last_name"] });
    if (!signedIn) details.push({ id: "email", kind: "text", fields: ["email"] });
    if (askPhone) details.push({ id: "phone", kind: "text", fields: ["phone"] });
    if (details.length) groups.push({ id: "details", title: signedIn ? "A few more details" : "Your details", blocks: details });
    if (needs.license && !useSample) {
      groups.push({
        id: "license",
        title: "Driver's license",
        blocks: [
          ...sampleBlock,
          { id: "license_note", kind: "note", chars: LICENSE_NOTE(co.vehicle.min_renter_age).length },
          ...LICENSE_QUESTIONS.map((q): Block => ({ id: q.id, kind: q.kind, fields: [q.id] })),
        ],
      });
    }
    if (needs.insurance && !useSample) {
      groups.push({
        id: "insurance",
        title: "Insurance",
        blocks: [
          ...(needs.license ? [] : sampleBlock),
          { id: "insurance_note", kind: "note", chars: INSURANCE_NOTE.length },
          { id: "insurance_provider", kind: "text", fields: ["insurance_provider"] },
          { id: "insurance_policy_number", kind: "text", fields: ["insurance_policy_number"] },
          { id: "insurance_document", kind: "file", fields: ["insurance_document"] },
        ],
      });
    }
    if (useSample && (needs.license || needs.insurance)) {
      groups.push({ id: "sample", title: needs.license && needs.insurance ? "Driver's license and insurance" : needs.license ? "Driver's license" : "Insurance", blocks: [{ id: "sample_note", kind: "note", chars: 60 }] });
    }
    const last: Block[] = [];
    if (co.approval_text) last.push({ id: "approval", kind: "note", chars: co.approval_text.length });
    last.push({ id: "message", kind: "multiline", fields: ["message"] });
    if (!signedIn) last.push({ id: "terms", kind: "switch", fields: ["accept_terms"] });
    if (holdFull) last.push({ id: "hold", kind: "note", chars: holdFull.length });
    groups.push({ id: "message", title: "Message and terms", blocks: last });
    return pagesFor(groups, room, metrics);
  }, [co, needs, askName, askPhone, signedIn, useSample, room, metrics, holdFull]);

  const allCount = pages.length + 1;
  const onCard = !!started && at.group === "card";
  const index = onCard ? pages.length : Math.max(0, pageIndex(pages, at.group ? at : { group: pages[0]?.group ?? "", sub: 0 }));
  const page = pages[index];

  function go(i: number): void {
    setAt(i >= pages.length ? { group: "card", sub: 0 } : placeOf(pages, i));
    setProblem(null);
  }

  useStepBack(() => {
    if (done || index <= 0) return false;
    go(index - 1);
    return true;
  });

  if (loading && !co) return <Loading />;
  if (error || !co || !needs) return <ErrorState message={error ?? "This booking could not be loaded."} onRetry={reload} />;

  const title = co.vehicle.name;
  const dates = dateRangeText(co.pickup_text, co.return_text);
  const total = money(co.quote.total, co.quote.currency);
  const summary = <StepSummary name={title} dates={dates} total={total} />;
  const cardSummary = <StepSummary name={title} dates={dates} total={total} deposit={depositLine(co.quote.deposit, co.quote.currency)} />;

  const guestFields = (): Record<string, string | undefined> => {
    const base: Record<string, string | undefined> = {
      vehicle: String(co.vehicle.id),
      start_date: params.start,
      end_date: params.end,
      start_time: params.startTime,
      end_time: params.endTime,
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

  /** Every missing answer, keyed by question. */
  function collect(): Record<string, string> {
    const e: Record<string, string> = {};
    if (askName) {
      if (!first.trim()) e.first_name = "Enter your first name.";
      if (!last.trim()) e.last_name = "Enter your last name.";
    }
    if (!signedIn && !email.trim()) e.email = "Enter your email address.";
    if (askPhone && !phone.trim()) e.phone = "Enter your mobile phone number.";
    if (!useSample) {
      if (needs?.license) Object.assign(e, licenseErrors(license));
      if (needs?.insurance) {
        if (!provider.trim()) e.insurance_provider = "Enter the insurer.";
        if (!policy.trim()) e.insurance_policy_number = "Enter the policy number.";
        if (!insuranceDoc) e.insurance_document = "Add a photo or PDF of your insurance.";
      }
    }
    if (!signedIn && !accept) e.accept_terms = "Please accept the Terms and Privacy Policy.";
    return e;
  }

  const pageOf = (field: string): number => pages.findIndex((p) => p.blocks.some((b) => b.fields?.includes(field)));

  /** Check this page's questions, then move on. The last page checks everything and makes the booking. */
  async function next(): Promise<void> {
    if (!page) return;
    const all = collect();
    const mine = new Set(page.blocks.flatMap((b) => b.fields ?? []));
    const isLast = index === pages.length - 1;
    if (!isLast) {
      const here = Object.fromEntries(Object.entries(all).filter(([k]) => mine.has(k)));
      if (!form.check(here)) return;
      go(index + 1);
      return;
    }
    const first = Object.keys(all).map(pageOf).filter((i) => i >= 0).sort((a, b) => a - b)[0];
    if (first !== undefined && first < index) {
      form.check(all);
      go(first);
      return;
    }
    if (!form.check(all)) return;
    if (started) return go(pages.length);
    await submit();
  }

  async function submit(): Promise<void> {
    if (sending.current || !co || !needs) return;
    sending.current = true;
    setBusy(true);
    setProblem(null);
    try {
      // Another set of dates, times or car: let go of the old unpaid booking first, so it never blocks the new one.
      if (made.current && (made.current.key !== tripKey || (unpaid[tripKey] && !liveUnpaid(tripKey)))) made.current = null;
      await releaseOthers(tripKey);
      if (!signedIn) {
        const fd = buildForm(guestFields(), {
          ...(!useSample && needs.license ? licenseParts(license).files : {}),
          ...(!useSample && needs.insurance ? { insurance_document: insuranceDoc } : {}),
        });
        const reply = await guest.book(fd, visitKey);
        await saveTripToken(reply.booking.id, reply.trip_token, reply.booking.vehicle_name);
        const s: Started = { booking: reply.booking, token: reply.trip_token, tripLink: reply.trip_link };
        unpaid[tripKey] = s;
        setStarted(s);
        setAt({ group: "card", sub: 0 });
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
        made.current?.booking ??
        (await bookings.create({
          vehicle: co.vehicle.id,
          start_date: params.start,
          end_date: params.end,
          start_time: params.startTime,
          end_time: params.endTime,
          message: message.trim() || undefined,
          package: params.package ? Number(params.package) : undefined,
        }));
      made.current = { key: tripKey, booking };
      if (needs.insurance) {
        if (useSample) await bookings.sampleInsurance(booking.id);
        else if (insuranceDoc) {
          await bookings.uploadInsurance(
            booking.id,
            buildForm({ provider_name: provider.trim(), policy_number: policy.trim() }, { proof_document: insuranceDoc }),
          );
        }
      }
      unpaid[tripKey] = { booking };
      setStarted({ booking });
      setAt({ group: "card", sub: 0 });
    } catch (err) {
      form.fail(err);
      setProblem(errorMessage(err));
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }

  if (done) {
    const text = heldText(done);
    return (
      <Screen scroll>
        <Title>{done.status === "confirmed" ? "You are booked" : "Card held"}</Title>
        {text ? <Text style={ui.body}>{text}</Text> : <Text style={ui.body}>{done.status === "confirmed" ? "Your booking is confirmed." : `Your booking is ${done.status.replace(/_/g, " ")}.`}</Text>}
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

  const here = (extra: Record<string, string | undefined> = {}): void =>
    router.replace({ pathname: "/booking/checkout", params: { vehicle: params.vehicle, start: params.start, end: params.end, startTime: params.startTime, endTime: params.endTime, package: params.package, ...extra } } as never);

  // The time is taken: say so here, with the closest free dates and other cars free then.
  if (!co.available && !started) {
    return (
      <StepShell summary={summary} title={title}>
        <UnavailableOptions
          message={co.problems.join(" ") || "These dates are not available."}
          nearest={co.nearest}
          alternatives={co.alternatives}
          taken={co.taken !== false}
          onWindow={(w: FreeWindow) => here({ start: w.start_date, end: w.end_date, startTime: w.start_time, endTime: w.end_time })}
          onCar={(c) =>
            router.push({ pathname: "/vehicle/[id]", params: { id: String(c.id), start: params.start, end: params.end, startTime: params.startTime ?? "", endTime: params.endTime ?? "" } })
          }
        />
      </StepShell>
    );
  }

  if (onCard && started) {
    return (
      <StepShell step={allCount} steps={allCount} title="Your card" summary={cardSummary}>
        {started.tripLink ? <QaTripLink link={started.tripLink} /> : null}
        <CardStep
          booking={started.booking}
          tripToken={started.token}
          onDone={(b) => {
            forgetKept();
            if (started.token) setDone(b);
            else router.replace({ pathname: "/booking/[id]", params: { id: String(b.id) } });
          }}
        />
      </StepShell>
    );
  }

  const lastPage = index === pages.length - 1;
  const render = (b: Block): React.JSX.Element | null => {
    switch (b.id) {
      case "name":
        return (
          <View key={b.id} style={styles.row}>
            <View style={styles.col}>
              <TextField form={form} name="first_name" label="First name" value={first} onChangeText={setFirst} autoComplete="given-name" />
            </View>
            <View style={styles.col}>
              <TextField form={form} name="last_name" label="Last name" value={last} onChangeText={setLast} autoComplete="family-name" />
            </View>
          </View>
        );
      case "email":
        return (
          <TextField
            key={b.id}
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
        );
      case "phone":
        return <TextField key={b.id} form={form} name="phone" label="Mobile phone" value={phone} onChangeText={setPhone} keyboardType="phone-pad" autoComplete="tel" />;
      case "sample":
        return (
          <Button
            key={b.id}
            label="Use sample documents"
            variant="secondary"
            onPress={() => {
              setSample(true);
              setAt({ group: "message", sub: 0 });
            }}
          />
        );
      case "license_note":
        return (
          <Text key={b.id} style={ui.muted}>
            {LICENSE_NOTE(co.vehicle.min_renter_age)}
          </Text>
        );
      case "insurance_note":
        return (
          <Text key={b.id} style={ui.muted}>
            {INSURANCE_NOTE}
          </Text>
        );
      case "insurance_provider":
        return <TextField key={b.id} form={form} name="insurance_provider" label="Insurer" value={provider} onChangeText={setProvider} />;
      case "insurance_policy_number":
        return <TextField key={b.id} form={form} name="insurance_policy_number" label="Policy number" value={policy} onChangeText={setPolicy} />;
      case "insurance_document":
        return (
          <Field key={b.id} form={form} name="insurance_document">
            <FileField personalDocument label="Insurance card or policy" file={insuranceDoc} onChange={(f) => { setInsuranceDoc(f); form.clear("insurance_document"); }} />
          </Field>
        );
      case "sample_note":
        return <Notice key={b.id}>Sample documents will be used (approved automatically).</Notice>;
      case "approval":
        return (
          <Text key={b.id} style={ui.muted}>
            {co.approval_text}
          </Text>
        );
      case "message":
        return <TextField key={b.id} form={form} name="message" label="Message to the owner (optional)" value={message} onChangeText={setMessage} multiline />;
      case "terms":
        return (
          <Field key={b.id} form={form} name="accept_terms">
            <View style={styles.terms}>
              <Switch
                value={accept}
                onValueChange={(v) => {
                  setAccept(v);
                  form.clear("accept_terms");
                }}
                accessibilityLabel={TERMS.replace(/\.$/, "")}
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
        );
      case "hold":
        return (
          <Text key={b.id} style={ui.body}>
            {holdFull}
          </Text>
        );
      default:
        if ((LICENSE_QUESTIONS as readonly { id: string }[]).some((q) => q.id === b.id)) {
          return <LicenseQuestionField key={b.id} id={b.id as never} form={form} draft={license} onChange={setLicense} />;
        }
        return null;
    }
  };

  return (
    <StepShell
      step={index + 1}
      steps={allCount}
      title={page?.title}
      summary={summary}
      error={problem ?? form.formError}
      action={{ label: lastPage ? "Continue to card" : "Continue", onPress: () => void next(), loading: busy }}
    >
      {(page?.blocks ?? []).map(render)}
      {index === 0 && !signedIn ? (
        <Pressable
          onPress={() => router.push({ pathname: "/(auth)/login", params: { next: `/booking/checkout?vehicle=${params.vehicle}&start=${params.start}&end=${params.end}${params.startTime ? `&startTime=${params.startTime}&endTime=${params.endTime}` : ""}` } })}
          accessibilityRole="link"
        >
          <Text style={[styles.small, styles.center]}>Have an account? Log in</Text>
        </Pressable>
      ) : null}
    </StepShell>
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
