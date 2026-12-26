import { useState } from "react";
import { Text } from "react-native";

import { cars, identity, insurance, rows, type OwnerVehicle, type ReviewRecord } from "@/api/vrc";
import { Button } from "@/components/Button";
import { DateField } from "@/components/DateField";
import { FileField } from "@/components/FileField";
import { Screen } from "@/components/Screen";
import { TextField } from "@/components/TextField";
import { Badge, Card, Chip, ErrorText, Notice, Segmented, useUi } from "@/components/UI";
import { useAction, useLoad } from "@/hooks/useLoad";
import { buildForm, type PickedFile } from "@/lib/upload";

type Tab = "licence" | "owner" | "insurance";

function Status({ record, empty }: { record: ReviewRecord | null | undefined; empty: string }): JSX.Element {
  const ui = useUi();
  return (
    <Card>
      <Badge status={record ? record.status : "not_started"} label={record ? undefined : empty} />
      {record?.rejection_reason ? <Text style={ui.muted}>{record.rejection_reason}</Text> : null}
    </Card>
  );
}

function LicenceForm({ existing, onDone }: { existing: ReviewRecord | null; onDone: () => void }): JSX.Element {
  const ui = useUi();
  const [f, setF] = useState({ legal_name: "", license_number: "", issuing_country: "US", issuing_region: "", expiry_date: "", date_of_birth: "" });
  const [front, setFront] = useState<PickedFile | null>(null);
  const [back, setBack] = useState<PickedFile | null>(null);
  const action = useAction();
  const set = (p: Partial<typeof f>): void => setF((x) => ({ ...x, ...p }));

  async function submit(): Promise<void> {
    if (!f.legal_name || !f.license_number || !f.issuing_region || !f.expiry_date || !f.date_of_birth || !front)
      return action.setError("Fill in every field and add a photo of the front of the license.");
    const fd = buildForm(f, { front_image: front, back_image: back });
    const send = existing?.status === "rejected" ? identity.resubmitLicence : identity.submitLicence;
    if (await action.run(() => send(fd))) onDone();
  }
  return (
    <>
      <Text style={ui.muted}>Needed to rent a car. Reviewed by our team; stored privately.</Text>
      <TextField label="Name on license" value={f.legal_name} onChangeText={(v) => set({ legal_name: v })} />
      <TextField label="License number" value={f.license_number} onChangeText={(v) => set({ license_number: v })} autoCapitalize="characters" />
      <Segmented
        options={[
          { value: "US", label: "United States" },
          { value: "CA", label: "Canada" },
        ]}
        value={f.issuing_country as "US" | "CA"}
        onChange={(v) => set({ issuing_country: v })}
      />
      <TextField label="State / province (2 letters)" value={f.issuing_region} onChangeText={(v) => set({ issuing_region: v.toUpperCase() })} maxLength={2} autoCapitalize="characters" />
      <DateField label="Expiry date" value={f.expiry_date} onChange={(v) => set({ expiry_date: v })} minimumDate={new Date()} />
      <DateField label="Date of birth" value={f.date_of_birth} onChange={(v) => set({ date_of_birth: v })} maximumDate={new Date()} />
      <FileField label="Front of license" file={front} onChange={setFront} allowDocument={false} />
      <FileField label="Back of license (optional)" file={back} onChange={setBack} allowDocument={false} />
      <ErrorText message={action.error} />
      <Button label={existing?.status === "rejected" ? "Resubmit license" : "Submit license"} onPress={submit} loading={action.busy} />
    </>
  );
}

function OwnerForm({ existing, onDone }: { existing: ReviewRecord | null; onDone: () => void }): JSX.Element {
  const ui = useUi();
  const [f, setF] = useState({ legal_name: "", document_type: "drivers_license", document_number: "" });
  const [id, setId] = useState<PickedFile | null>(null);
  const [proof, setProof] = useState<PickedFile | null>(null);
  const action = useAction();
  async function submit(): Promise<void> {
    if (!f.legal_name || !f.document_number || !id) return action.setError("Fill in your name, ID number and add a photo of the ID.");
    const fd = buildForm(f, { id_document: id, ownership_document: proof });
    const send = existing?.status === "rejected" ? identity.resubmitVerification : identity.submitVerification;
    if (await action.run(() => send(fd))) onDone();
  }
  return (
    <>
      <Text style={ui.muted}>Needed to list a car. Your ID is stored privately and only reviewed by our team.</Text>
      <TextField label="Legal name" value={f.legal_name} onChangeText={(v) => setF({ ...f, legal_name: v })} />
      <Segmented
        options={[
          { value: "drivers_license", label: "License" },
          { value: "passport", label: "Passport" },
          { value: "state_id", label: "State ID" },
        ]}
        value={f.document_type as "drivers_license" | "passport" | "state_id"}
        onChange={(v) => setF({ ...f, document_type: v })}
      />
      <TextField label="ID number" value={f.document_number} onChangeText={(v) => setF({ ...f, document_number: v })} autoCapitalize="characters" />
      <FileField label="Photo ID" file={id} onChange={setId} />
      <FileField label="Proof of ownership (optional)" file={proof} onChange={setProof} />
      <ErrorText message={action.error} />
      <Button label={existing?.status === "rejected" ? "Resubmit" : "Submit for review"} onPress={submit} loading={action.busy} />
    </>
  );
}

function InsuranceForm({ myCars, onDone }: { myCars: OwnerVehicle[]; onDone: () => void }): JSX.Element {
  const ui = useUi();
  const [f, setF] = useState({ provider_name: "", policy_number: "", coverage_amount: "", active_from: "", active_to: "" });
  const [vehicle, setVehicle] = useState<number | null>(null);
  const [doc, setDoc] = useState<PickedFile | null>(null);
  const action = useAction();
  async function submit(): Promise<void> {
    if (!f.provider_name || !f.policy_number || !f.coverage_amount || !f.active_from || !f.active_to || !doc)
      return action.setError("Fill in every field and add the policy document.");
    const fd = buildForm({ ...f, vehicle }, { document: doc });
    if (await action.run(() => insurance.addPolicy(fd))) onDone();
  }
  return (
    <>
      <Text style={ui.muted}>Every booking needs insurance. An approved policy covers renters for the dates it is valid.</Text>
      <TextField label="Insurer" value={f.provider_name} onChangeText={(v) => setF({ ...f, provider_name: v })} />
      <TextField label="Policy number" value={f.policy_number} onChangeText={(v) => setF({ ...f, policy_number: v })} />
      <TextField label="Coverage amount" value={f.coverage_amount} onChangeText={(v) => setF({ ...f, coverage_amount: v })} keyboardType="decimal-pad" />
      <DateField label="Valid from" value={f.active_from} onChange={(v) => setF({ ...f, active_from: v })} />
      <DateField label="Valid to" value={f.active_to} onChange={(v) => setF({ ...f, active_to: v })} />
      {myCars.length ? (
        <>
          <Text style={ui.muted}>Covers</Text>
          <Chip label="All my cars" selected={vehicle === null} onPress={() => setVehicle(null)} />
          {myCars.map((c) => (
            <Chip key={c.id} label={`${c.year} ${c.make} ${c.model}`} selected={vehicle === c.id} onPress={() => setVehicle(c.id)} />
          ))}
        </>
      ) : null}
      <FileField label="Policy document" file={doc} onChange={setDoc} />
      <ErrorText message={action.error} />
      <Button label="Upload policy" onPress={submit} loading={action.busy} />
    </>
  );
}

/** Driver's licence, owner ID and insurance uploads: camera, photo library or PDF. */
export default function DocumentsScreen(): JSX.Element {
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
