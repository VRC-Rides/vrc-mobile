import { useState } from "react";
import { Text } from "react-native";

import { cars, identity, insurance, rows, type OwnerVehicle, type ReviewRecord } from "@/api/vrc";
import { Button } from "@/components/Button";
import { DateField } from "@/components/DateField";
import { Field } from "@/components/Field";
import { FileField } from "@/components/FileField";
import { Screen } from "@/components/Screen";
import { TextField } from "@/components/TextField";
import { Badge, Card, Chip, ErrorText, Notice, Segmented, useUi } from "@/components/UI";
import { useForm } from "@/hooks/useForm";
import { useAction, useLoad } from "@/hooks/useLoad";
import { buildForm, type PickedFile } from "@/lib/upload";

type Tab = "licence" | "owner" | "insurance";

function Status({ record, empty }: { record: ReviewRecord | null | undefined; empty: string }): React.JSX.Element {
  const ui = useUi();
  return (
    <Card>
      <Badge status={record ? record.status : "not_started"} label={record ? undefined : empty} />
      {record?.rejection_reason ? <Text style={ui.muted}>{record.rejection_reason}</Text> : null}
    </Card>
  );
}

function LicenceForm({ existing, onDone }: { existing: ReviewRecord | null; onDone: () => void }): React.JSX.Element {
  const ui = useUi();
  const [f, setF] = useState({ legal_name: "", license_number: "", issuing_country: "US", issuing_region: "", expiry_date: "", date_of_birth: "" });
  const [front, setFront] = useState<PickedFile | null>(null);
  const [back, setBack] = useState<PickedFile | null>(null);
  const form = useForm({ front_image: "front" });
  const action = useAction(form);
  const set = (p: Partial<typeof f>): void => {
    setF((x) => ({ ...x, ...p }));
    Object.keys(p).forEach(form.clear);
  };

  async function submit(): Promise<void> {
    const e: Record<string, string> = {};
    if (!f.legal_name.trim()) e.legal_name = "Enter the name as printed on the license.";
    if (!f.license_number.trim()) e.license_number = "Enter the license number.";
    if (!f.issuing_region.trim()) e.issuing_region = "Enter the two-letter state or province.";
    if (!f.expiry_date) e.expiry_date = "Choose the expiry date.";
    if (!f.date_of_birth) e.date_of_birth = "Choose your date of birth.";
    if (!front) e.front = "Add a photo of the front of the license.";
    if (!form.check(e) || !front) return;
    const fd = buildForm(f, { front_image: front, back_image: back });
    const send = existing?.status === "rejected" ? identity.resubmitLicence : identity.submitLicence;
    if (await action.run(() => send(fd))) onDone();
  }
  return (
    <>
      <Text style={ui.muted}>Needed to rent a car. Reviewed by our team; stored privately.</Text>
      <TextField form={form} name="legal_name" label="Name on license" value={f.legal_name} onChangeText={(v) => set({ legal_name: v })} />
      <TextField form={form} name="license_number" label="License number" value={f.license_number} onChangeText={(v) => set({ license_number: v })} autoCapitalize="characters" />
      <Segmented
        options={[
          { value: "US", label: "United States" },
          { value: "CA", label: "Canada" },
        ]}
        value={f.issuing_country as "US" | "CA"}
        onChange={(v) => set({ issuing_country: v })}
      />
      <TextField form={form} name="issuing_region" label="State / province (2 letters)" value={f.issuing_region} onChangeText={(v) => set({ issuing_region: v.toUpperCase() })} maxLength={2} autoCapitalize="characters" />
      <Field form={form} name="expiry_date">
        <DateField label="Expiry date" value={f.expiry_date} onChange={(v) => set({ expiry_date: v })} minimumDate={new Date()} />
      </Field>
      <Field form={form} name="date_of_birth">
        <DateField label="Date of birth" value={f.date_of_birth} onChange={(v) => set({ date_of_birth: v })} maximumDate={new Date()} />
      </Field>
      <Field form={form} name="front">
        <FileField personalDocument label="Front of license" file={front} onChange={(x) => { setFront(x); form.clear("front"); }} allowDocument={false} />
      </Field>
      <FileField personalDocument label="Back of license (optional)" file={back} onChange={setBack} allowDocument={false} />
      <ErrorText message={form.formError ?? action.error} />
      <Button label={existing?.status === "rejected" ? "Resubmit license" : "Submit license"} onPress={submit} loading={action.busy} />
    </>
  );
}

function OwnerForm({ existing, onDone }: { existing: ReviewRecord | null; onDone: () => void }): React.JSX.Element {
  const ui = useUi();
  const [f, setF] = useState({ legal_name: "", document_type: "drivers_license", document_number: "" });
  const [id, setId] = useState<PickedFile | null>(null);
  const [proof, setProof] = useState<PickedFile | null>(null);
  const form = useForm({ id_document: "id" });
  const action = useAction(form);
  async function submit(): Promise<void> {
    const e: Record<string, string> = {};
    if (!f.legal_name.trim()) e.legal_name = "Enter your legal name.";
    if (!f.document_number.trim()) e.document_number = "Enter the ID number.";
    if (!id) e.id = "Add a photo of the ID.";
    if (!form.check(e) || !id) return;
    const fd = buildForm(f, { id_document: id, ownership_document: proof });
    const send = existing?.status === "rejected" ? identity.resubmitVerification : identity.submitVerification;
    if (await action.run(() => send(fd))) onDone();
  }
  return (
    <>
      <Text style={ui.muted}>Needed to list a car. Your ID is stored privately and only reviewed by our team.</Text>
      <TextField form={form} name="legal_name" label="Legal name" value={f.legal_name} onChangeText={(v) => setF({ ...f, legal_name: v })} />
      <Segmented
        options={[
          { value: "drivers_license", label: "License" },
          { value: "passport", label: "Passport" },
          { value: "state_id", label: "State ID" },
        ]}
        value={f.document_type as "drivers_license" | "passport" | "state_id"}
        onChange={(v) => setF({ ...f, document_type: v })}
      />
      <TextField form={form} name="document_number" label="ID number" value={f.document_number} onChangeText={(v) => setF({ ...f, document_number: v })} autoCapitalize="characters" />
      <Field form={form} name="id">
        <FileField personalDocument label="Photo ID" file={id} onChange={(x) => { setId(x); form.clear("id"); }} />
      </Field>
      <FileField personalDocument label="Proof of ownership (optional)" file={proof} onChange={setProof} />
      <ErrorText message={form.formError ?? action.error} />
      <Button label={existing?.status === "rejected" ? "Resubmit" : "Submit for review"} onPress={submit} loading={action.busy} />
    </>
  );
}

function InsuranceForm({ myCars, onDone }: { myCars: OwnerVehicle[]; onDone: () => void }): React.JSX.Element {
  const ui = useUi();
  const [f, setF] = useState({ provider_name: "", policy_number: "", coverage_amount: "", active_from: "", active_to: "" });
  const [vehicle, setVehicle] = useState<number | null>(null);
  const [doc, setDoc] = useState<PickedFile | null>(null);
  const form = useForm();
  const action = useAction(form);
  async function submit(): Promise<void> {
    const e: Record<string, string> = {};
    if (!f.provider_name.trim()) e.provider_name = "Enter the insurer.";
    if (!f.policy_number.trim()) e.policy_number = "Enter the policy number.";
    if (!(Number(f.coverage_amount) > 0)) e.coverage_amount = "Enter the coverage amount.";
    if (!f.active_from) e.active_from = "Choose the first day of cover.";
    if (!f.active_to) e.active_to = "Choose the last day of cover.";
    else if (f.active_from && f.active_to < f.active_from) e.active_to = "The last day must be after the first day.";
    if (!doc) e.document = "Add the policy document.";
    if (!form.check(e) || !doc) return;
    const fd = buildForm({ ...f, vehicle }, { document: doc });
    if (await action.run(() => insurance.addPolicy(fd))) onDone();
  }
  return (
    <>
      <Text style={ui.muted}>Every booking needs insurance on record. Once an admin has checked your policy, renters don't need to upload their own for the dates it lists. Check with your insurer that it covers renting out your car: many policies may not cover rentals. VRC Rides does not provide insurance.</Text>
      <TextField form={form} name="provider_name" label="Insurer" value={f.provider_name} onChangeText={(v) => setF({ ...f, provider_name: v })} />
      <TextField form={form} name="policy_number" label="Policy number" value={f.policy_number} onChangeText={(v) => setF({ ...f, policy_number: v })} />
      <TextField form={form} name="coverage_amount" label="Coverage amount" value={f.coverage_amount} onChangeText={(v) => setF({ ...f, coverage_amount: v })} keyboardType="decimal-pad" />
      <Field form={form} name="active_from">
        <DateField label="Valid from" value={f.active_from} onChange={(v) => { setF({ ...f, active_from: v }); form.clear("active_from"); }} />
      </Field>
      <Field form={form} name="active_to">
        <DateField label="Valid to" value={f.active_to} onChange={(v) => { setF({ ...f, active_to: v }); form.clear("active_to"); }} />
      </Field>
      {myCars.length ? (
        <>
          <Text style={ui.muted}>Covers</Text>
          <Chip label="All my cars" selected={vehicle === null} onPress={() => setVehicle(null)} />
          {myCars.map((c) => (
            <Chip key={c.id} label={`${c.year} ${c.make} ${c.model}`} selected={vehicle === c.id} onPress={() => setVehicle(c.id)} />
          ))}
        </>
      ) : null}
      <Field form={form} name="document">
        <FileField personalDocument label="Policy document" file={doc} onChange={(x) => { setDoc(x); form.clear("document"); }} />
      </Field>
      <ErrorText message={form.formError ?? action.error} />
      <Button label="Upload policy" onPress={submit} loading={action.busy} />
    </>
  );
}

/** Driver's licence, owner ID and insurance uploads: camera, photo library or PDF. */
export default function DocumentsScreen(): React.JSX.Element {
  const ui = useUi();
  const [tab, setTab] = useState<Tab>("licence");
  const [done, setDone] = useState(false);
  const { data, reload } = useLoad(async () => {
    const [licence, owner, myCars, policies] = await Promise.all([
      identity.myLicence(),
      identity.myVerification(),
      cars.mine().catch(() => [] as OwnerVehicle[]),
      insurance.policies().catch(() => []),
    ]);
    return { licence, owner, myCars, policies: rows(policies) };
  }, []);
  const finished = (): void => {
    setDone(true);
    void reload();
  };

  return (
    <Screen scroll>
      <Segmented<Tab>
        options={[
          { value: "licence", label: "License" },
          { value: "owner", label: "Owner ID" },
          { value: "insurance", label: "Insurance" },
        ]}
        value={tab}
        onChange={(t) => {
          setTab(t);
          setDone(false);
        }}
      />
      {done ? <Notice tone="success">Received. We will review it shortly.</Notice> : null}
      {tab === "licence" ? (
        <>
          <Status record={data?.licence} empty="Not added" />
          {data?.licence?.status === "approved" || data?.licence?.status === "pending" ? null : (
            <LicenceForm existing={data?.licence ?? null} onDone={finished} />
          )}
        </>
      ) : null}
      {tab === "owner" ? (
        <>
          <Status record={data?.owner} empty="Not started" />
          {data?.owner?.status === "approved" || data?.owner?.status === "pending" ? null : (
            <OwnerForm existing={data?.owner ?? null} onDone={finished} />
          )}
        </>
      ) : null}
      {tab === "insurance" ? (
        <>
          {data?.policies.map((p) => (
            <Card key={p.id}>
              <Text style={ui.body}>
                {p.provider_name} {"\u00B7"} {p.policy_number}
              </Text>
              <Text style={ui.muted}>
                {p.active_from} to {p.active_to}
              </Text>
              <Badge status={p.status === "pending" ? "pending" : p.status} />
              {p.rejection_reason ? <Text style={ui.muted}>{p.rejection_reason}</Text> : null}
            </Card>
          ))}
          <InsuranceForm myCars={data?.myCars ?? []} onDone={finished} />
        </>
      ) : null}
    </Screen>
  );
}
