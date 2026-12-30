import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { Alert, Text } from "react-native";

import { market, rows, type Offer, type OwnerSaleListing } from "@/api/vrc";
import { Button } from "@/components/Button";
import { OfferCard } from "@/components/OfferCard";
import { ErrorState } from "@/components/ErrorState";
import { FileField } from "@/components/FileField";
import { PhotoManager } from "@/components/PhotoManager";
import { Screen } from "@/components/Screen";
import { draftFromListing, SaleForm } from "@/components/SaleForm";
import { TextField } from "@/components/TextField";
import { Badge, Card, ErrorText, Loading, Notice, Segmented, useUi } from "@/components/UI";
import { Field } from "@/components/Field";
import { useForm } from "@/hooks/useForm";
import { useAction, useLoad } from "@/hooks/useLoad";
import { buildForm, type PickedFile } from "@/lib/upload";

type Tab = "details" | "photos" | "papers";
const KINDS = [
  { value: "title", label: "Title" },
  { value: "inspection", label: "Inspection" },
  { value: "service", label: "Service" },
  { value: "other", label: "Other" },
] as const;

/** Edit a sale listing: details, photos, private paperwork, and publish / withdraw / mark sold. */
export default function EditSaleScreen(): React.JSX.Element {
  const ui = useUi();
  const router = useRouter();
  const params = useLocalSearchParams<{ id: string; tab?: string }>();
  const id = Number(params.id);
  const [tab, setTab] = useState<Tab>(params.tab === "photos" || params.tab === "papers" ? params.tab : "details");
  const [saved, setSaved] = useState(false);
  const { data: l, loading, error, reload } = useLoad<OwnerSaleListing>(
    async () => (await market.get(id)) as OwnerSaleListing,
    [id],
  );
  const docs = useLoad(() => market.documents(id), [id]);
  const offers = useLoad<Offer[]>(async () => rows(await market.listingOffers(id)).filter((o) => o.status === "pending"), [id]);
  const act = useAction();
  const docForm = useForm();
  const docAction = useAction(docForm);
  const [reason, setReason] = useState("");
  const [kind, setKind] = useState<(typeof KINDS)[number]["value"]>("title");
  const [label, setLabel] = useState("");
  const [file, setFile] = useState<PickedFile | null>(null);

  if (loading && !l) return <Screen><Loading /></Screen>;
  if (error || !l) return <ErrorState message={error ?? undefined} onRetry={reload} />;

  const run = async (name: "publish" | "withdraw" | "mark_sold"): Promise<void> => {
    if (await act.run(() => market.action(l.id, name))) await reload();
  };
  const confirm = (name: "withdraw" | "mark_sold", title: string): void =>
    Alert.alert(title, undefined, [
      { text: "Cancel", style: "cancel" },
      { text: "Yes", style: name === "withdraw" ? "destructive" : "default", onPress: () => void run(name) },
    ]);

  async function addDoc(): Promise<void> {
    if (!docForm.check(file ? {} : { file: "Choose a file first." })) return;
    const ok = await docAction.run(() => market.addDocument(id, buildForm({ kind, label }, { file })));
    if (ok !== undefined) {
      setFile(null);
      setLabel("");
      await docs.reload();
    }
  }

  return (
    <Screen scroll>
      <Text style={ui.h3}>{l.title}</Text>
      <Card>
        <Badge status={l.status} />
        {l.publish_issues?.length ? <Notice tone="warning">Before publishing: {l.publish_issues.join("; ")}.</Notice> : null}
        {l.status === "draft" ? (
          <Button label="Publish" disabled={!!l.publish_issues?.length} loading={act.busy} onPress={() => run("publish")} />
        ) : null}
        {l.status === "active" || l.status === "under_offer" ? (
          <>
            <Button label="Mark as sold" variant={offers.data?.length ? "secondary" : "primary"} loading={act.busy} onPress={() => confirm("mark_sold", "Mark this car as sold?")} />
            <Button label="Withdraw listing" variant="ghost" onPress={() => confirm("withdraw", "Withdraw this listing?")} />
          </>
        ) : null}
        {l.status === "under_offer" ? (
          <>
            <Text style={ui.muted}>An offer was accepted. If the deal falls through, reopen the listing; the buyer is told why.</Text>
            <TextField label="Why the deal is not going ahead" value={reason} onChangeText={setReason} multiline maxLength={2000} />
            <Button
              label="Deal fell through: reopen"
              variant="secondary"
              loading={act.busy}
              onPress={async () => {
                if (!reason.trim()) {
                  act.setError("Tell the buyer why the deal is not going ahead.");
                  return;
                }
                if (await act.run(async () => (await market.reopen(l.id, reason.trim()), true))) {
                  setReason("");
                  await reload();
                }
              }}
            />
          </>
        ) : null}
        <ErrorText message={act.error} />
      </Card>
      {offers.data?.length ? (
        <>
          <Text style={ui.h3}>Open offer</Text>
          {offers.data.map((o) => (
            <OfferCard key={o.id} o={o} onChange={offers.reload} />
          ))}
        </>
      ) : null}
      <Segmented<Tab>
        options={[
          { value: "details", label: "Details" },
          { value: "photos", label: "Photos" },
          { value: "papers", label: "Paperwork" },
        ]}
        value={tab}
        onChange={setTab}
      />
      {tab === "details" ? (
        <>
          {saved ? <Notice tone="success">Saved.</Notice> : null}
          <SaleForm
            listingId={l.id}
            initial={draftFromListing(l)}
            submitLabel="Save changes"
            onSaved={() => {
              setSaved(true);
              void reload();
            }}
          />
        </>
      ) : null}
      {tab === "photos" ? (
        <PhotoManager
          photos={l.images}
          upload={(fd) => market.addImage(l.id, fd)}
          remove={(imageId) => market.removeImage(l.id, imageId)}
          reorder={(order) => market.reorderImages(l.id, order)}
          onChange={reload}
        />
      ) : null}
      {tab === "papers" ? (
        <>
          <Text style={ui.muted}>Private: shown only to you and, after an accepted offer, to the buyer.</Text>
          {docs.data?.map((d) => (
            <Text key={d.id} style={ui.body}>
              {"\u2022"} {d.label || d.kind}
            </Text>
          ))}
          <Segmented
            options={KINDS.map((k) => ({ value: k.value, label: k.label }))}
            value={kind}
            onChange={setKind}
          />
          <TextField form={docForm} name="label" label="Label (optional)" value={label} onChangeText={setLabel} />
          <Field form={docForm} name="file">
            <FileField label="File" file={file} onChange={(x) => { setFile(x); docForm.clear("file"); }} />
          </Field>
          <ErrorText message={docForm.formError ?? docAction.error} />
          <Button label="Upload" onPress={addDoc} loading={docAction.busy} />
        </>
      ) : null}
      <Button label="Done" variant="ghost" onPress={() => router.back()} />
    </Screen>
  );
}
