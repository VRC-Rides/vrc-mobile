import { useState } from "react";

import { bookings } from "@/api/vrc";
import { Button } from "@/components/Button";
import { Field } from "@/components/Field";
import { FileField } from "@/components/FileField";
import { TextField } from "@/components/TextField";
import { ErrorText } from "@/components/UI";
import { useForm } from "@/hooks/useForm";
import { useAction } from "@/hooks/useLoad";
import { buildForm, type PickedFile } from "@/lib/upload";

/** A renter's own proof of insurance for one booking (camera, photo or PDF). */
export function InsuranceProofForm({ bookingId, onDone }: { bookingId: number; onDone: () => void }): React.JSX.Element {
  const [provider, setProvider] = useState("");
  const [policy, setPolicy] = useState("");
  const [file, setFile] = useState<PickedFile | null>(null);
  const form = useForm({ proof_document: "file" });
  const action = useAction(form);

  async function submit(): Promise<void> {
    const e: Record<string, string> = {};
    if (!provider.trim()) e.provider_name = "Enter the insurer.";
    if (!file) e.file = "Add a photo or PDF of your insurance card.";
    if (!form.check(e) || !file) return;
    const fd = buildForm({ provider_name: provider.trim(), policy_number: policy.trim() }, { proof_document: file });
    if (await action.run(() => bookings.uploadInsurance(bookingId, fd))) onDone();
  }

  return (
    <>
      <TextField form={form} name="provider_name" label="Insurer" value={provider} onChangeText={setProvider} />
      <TextField form={form} name="policy_number" label="Policy number" value={policy} onChangeText={setPolicy} />
      <Field form={form} name="file">
        <FileField label="Insurance card or policy" file={file} onChange={(f) => { setFile(f); form.clear("file"); }} />
      </Field>
      <ErrorText message={form.formError ?? action.error} />
      <Button label="Send insurance proof" variant="secondary" onPress={submit} loading={action.busy} />
    </>
  );
}
