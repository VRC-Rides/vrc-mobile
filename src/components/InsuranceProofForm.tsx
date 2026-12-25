import { useState } from "react";

import { bookings } from "@/api/vrc";
import { Button } from "@/components/Button";
import { FileField } from "@/components/FileField";
import { TextField } from "@/components/TextField";
import { ErrorText } from "@/components/UI";
import { useAction } from "@/hooks/useLoad";
import { buildForm, type PickedFile } from "@/lib/upload";

/** A renter's own proof of insurance for one booking (camera, photo or PDF). */
export function InsuranceProofForm({ bookingId, onDone }: { bookingId: number; onDone: () => void }): JSX.Element {
  const [provider, setProvider] = useState("");
  const [policy, setPolicy] = useState("");
  const [file, setFile] = useState<PickedFile | null>(null);
  const action = useAction();

  async function submit(): Promise<void> {
    if (!provider.trim() || !file) return action.setError("Add the insurer and a photo or PDF of your insurance card.");
    const fd = buildForm({ provider_name: provider.trim(), policy_number: policy.trim() }, { proof_document: file });
    if (await action.run(() => bookings.uploadInsurance(bookingId, fd))) onDone();
  }

  return (
    <>
      <TextField label="Insurer" value={provider} onChangeText={setProvider} />
      <TextField label="Policy number" value={policy} onChangeText={setPolicy} />
      <FileField label="Insurance card or policy" file={file} onChange={setFile} />
      <ErrorText message={action.error} />
      <Button label="Send insurance proof" variant="secondary" onPress={submit} loading={action.busy} />
    </>
  );
}
