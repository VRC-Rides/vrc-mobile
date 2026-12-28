import { useState } from "react";

import { DateField } from "@/components/DateField";
import { Field } from "@/components/Field";
import { FileField } from "@/components/FileField";
import { TextField } from "@/components/TextField";
import { Segmented } from "@/components/UI";
import type { FormApi } from "@/hooks/useForm";
import { buildForm, type PickedFile } from "@/lib/upload";

export interface LicenseDraft {
  license_number: string;
  issuing_country: "US" | "CA";
  issuing_region: string;
  expiry_date: string;
  date_of_birth: string;
  front: PickedFile | null;
  back: PickedFile | null;
}

export const emptyLicense = (): LicenseDraft => ({
  license_number: "",
  issuing_country: "US",
  issuing_region: "",
  expiry_date: "",
  date_of_birth: "",
  front: null,
  back: null,
});

export function useLicenseDraft(): [LicenseDraft, (p: Partial<LicenseDraft>) => void] {
  const [draft, setDraft] = useState<LicenseDraft>(emptyLicense);
  return [draft, (p) => setDraft((d) => ({ ...d, ...p }))];
}

/** Field errors for a license, keyed like the fields below. */
export function licenseErrors(d: LicenseDraft): Record<string, string> {
  const e: Record<string, string> = {};
  if (!d.license_number.trim()) e.license_number = "Enter the license number.";
  if (!d.issuing_region.trim()) e.issuing_region = "Enter the two-letter state or province.";
  if (!d.expiry_date) e.expiry_date = "Choose the expiry date.";
  if (!d.date_of_birth) e.date_of_birth = "Choose your date of birth.";
  if (!d.front) e.front_image = "Add a photo of the front of the license.";
  if (!d.back) e.back_image = "Add a photo of the back of the license.";
  return e;
}

/** The license as the API wants it: text parts and the two photos. */
export function licenseParts(
  d: LicenseDraft,
): { fields: Record<string, string>; files: Record<string, PickedFile | null> } {
  return {
    fields: {
      license_number: d.license_number.trim(),
      issuing_country: d.issuing_country,
      issuing_region: d.issuing_region.trim(),
      expiry_date: d.expiry_date,
      date_of_birth: d.date_of_birth,
    },
    files: { front_image: d.front, back_image: d.back },
  };
}

/** A license as a ready form, for the license endpoint on its own. */
export function licenseForm(d: LicenseDraft, extra: Record<string, string> = {}): FormData {
  const { fields, files } = licenseParts(d);
  return buildForm({ ...fields, ...extra }, files);
}

/** The license fields a self-drive booking needs: number, place, dates, and both photos. */
export function LicenseFields({
  form,
  draft,
  onChange,
}: {
  form: FormApi;
  draft: LicenseDraft;
  onChange: (p: Partial<LicenseDraft>) => void;
}): React.JSX.Element {
  const set = (p: Partial<LicenseDraft>): void => {
    onChange(p);
    Object.keys(p).forEach((k) => form.clear(k === "front" || k === "back" ? `${k}_image` : k));
  };
  return (
    <>
      <TextField
        form={form}
        name="license_number"
        label="License number"
        value={draft.license_number}
        onChangeText={(v) => set({ license_number: v })}
        autoCapitalize="characters"
      />
      <Segmented
        options={[
          { value: "US", label: "United States" },
          { value: "CA", label: "Canada" },
        ]}
        value={draft.issuing_country}
        onChange={(v) => set({ issuing_country: v })}
      />
      <TextField
        form={form}
        name="issuing_region"
        label="State or province (2 letters)"
        value={draft.issuing_region}
        onChangeText={(v) => set({ issuing_region: v.toUpperCase() })}
        maxLength={2}
        autoCapitalize="characters"
      />
      <Field form={form} name="expiry_date">
        <DateField label="Expiry date" value={draft.expiry_date} onChange={(v) => set({ expiry_date: v })} minimumDate={new Date()} />
      </Field>
      <Field form={form} name="date_of_birth">
        <DateField label="Date of birth" value={draft.date_of_birth} onChange={(v) => set({ date_of_birth: v })} maximumDate={new Date()} />
      </Field>
      <Field form={form} name="front_image">
        <FileField personalDocument allowDocument={false} label="Front of license" file={draft.front} onChange={(f) => set({ front: f })} />
      </Field>
      <Field form={form} name="back_image">
        <FileField personalDocument allowDocument={false} label="Back of license" file={draft.back} onChange={(f) => set({ back: f })} />
      </Field>
    </>
  );
}
