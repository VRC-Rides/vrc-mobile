import { useState } from "react";
import { Text, View } from "react-native";

import { market, type OwnerSaleListing, type SalePayload } from "@/api/vrc";
import { Button } from "@/components/Button";
import { Field } from "@/components/Field";
import { TextField } from "@/components/TextField";
import { TownSuggest } from "@/components/TownSuggest";
import { Choice, ErrorText, Segmented, useUi } from "@/components/UI";
import { useForm, type FieldErrors } from "@/hooks/useForm";
import { useAction } from "@/hooks/useLoad";
import { cleanAmount, currencyPrefix, validAmount } from "@/lib/amount";
import { makeStyles } from "@/theme/tokens";

export interface SaleDraft {
  year: string;
  make: string;
  model: string;
  asking_price: string;
  negotiable: boolean;
  title_status: string;
  country: "US" | "CA";
  state: string;
  city: string;
  mileage: string;
  transmission: string;
  vin: string;
  description: string;
  condition_report: string;
  service_history: string;
}

export const EMPTY_SALE: SaleDraft = {
  year: "",
  make: "",
  model: "",
  asking_price: "",
  negotiable: true,
  title_status: "",
  country: "US",
  state: "",
  city: "",
  mileage: "",
  transmission: "",
  vin: "",
  description: "",
  condition_report: "",
  service_history: "",
};

/** "14900.00" as "14,900" and 92300 as "92,300", so a saved number reads like one typed into the form. */
function shownNumber(v: string | number | null | undefined): string {
  if (v == null || v === "") return "";
  const n = Number(v);
  return Number.isFinite(n) ? n.toLocaleString("en-US", { maximumFractionDigits: 2 }) : String(v);
}

export function draftFromListing(l: OwnerSaleListing): SaleDraft {
  return {
    year: String(l.year ?? ""),
    make: l.make ?? "",
    model: l.model ?? "",
    asking_price: shownNumber(l.asking_price),
    negotiable: l.negotiable !== false,
    title_status: l.title_status || "",
    country: l.country,
    state: l.state ?? "",
    city: l.city ?? "",
    mileage: shownNumber(l.mileage),
    transmission: (l.transmission ?? "").toLowerCase(),
    vin: l.vin ?? "",
    description: l.description ?? "",
    condition_report: l.condition_report ?? "",
    service_history: l.service_history ?? "",
  };
}

export function salePayload(d: SaleDraft): SalePayload {
  return {
    year: Number(d.year),
    make: d.make.trim(),
    model: d.model.trim(),
    asking_price: cleanAmount(d.asking_price),
    negotiable: d.negotiable,
    title_status: d.title_status,
    country: d.country,
    state: d.state.trim().toUpperCase(),
    city: d.city.trim(),
    mileage: cleanAmount(d.mileage) ? Number(cleanAmount(d.mileage)) : null,
    transmission: d.transmission,
    vin: d.vin.trim(),
    description: d.description,
    condition_report: d.condition_report,
    service_history: d.service_history,
  };
}

/** What each title status means, one short line each. The values are what the API stores. */
export const TITLES = [
  { value: "clean", label: "Clean", means: "Never declared a total loss by an insurer." },
  { value: "rebuilt", label: "Rebuilt", means: "Was a total loss, then repaired and passed a state inspection." },
  { value: "salvage", label: "Salvage", means: "Declared a total loss and not yet repaired and re-inspected." },
  { value: "bonded", label: "Bonded", means: "The title was missing, so a bond covers the sale while ownership is proven." },
  { value: "none", label: "No title", means: "You do not have a title document for it." },
  { value: "other", label: "Other", means: "None of these fit. Explain in the description." },
];

export const MILEAGE_HINT =
  "What the odometer shows now. If it is unknown, broken or has rolled over, leave it blank or enter what it shows, and say so in the description.";

/** Field errors in the order the fields appear. Empty when the draft can be saved. */
export function validateSale(d: SaleDraft): FieldErrors {
  const e: FieldErrors = {};
  const year = Number(d.year);
  if (!year) e.year = "Enter the year.";
  else if (year < 1885 || year > new Date().getFullYear() + 1) e.year = "Check the year.";
  if (!d.make.trim()) e.make = "Enter the make.";
  if (!d.model.trim()) e.model = "Enter the model.";
  if (!validAmount(d.asking_price)) e.asking_price = "Set an asking price.";
  if (!d.title_status) e.title_status = "Choose the title status.";
  if (!d.transmission) e.transmission = "Choose the transmission.";
  return e;
}

interface Props {
  initial: SaleDraft;
  listingId?: number;
  submitLabel: string;
  onSaved: (l: OwnerSaleListing) => void;
}

export function SaleForm({ initial, listingId, submitLabel, onSaved }: Props): React.JSX.Element {
  const ui = useUi();
  const styles = useStyles();
  const [d, setD] = useState<SaleDraft>(initial);
  const form = useForm();
  const set = (patch: Partial<SaleDraft>): void => {
    setD((x) => ({ ...x, ...patch }));
    Object.keys(patch).forEach(form.clear);
  };
  const [lookup, setLookup] = useState("");
  const action = useAction(form);
  const currency = d.country === "CA" ? "CAD" : "USD";

  async function save(): Promise<void> {
    if (!form.check(validateSale(d))) return;
    const body = salePayload(d);
    const saved = await action.run(() => (listingId ? market.update(listingId, body) : market.create(body)));
    if (saved) onSaved(saved);
  }

  return (
    <View style={styles.form}>
      <TextField form={form} name="year" label="Year" value={d.year} onChangeText={(v) => set({ year: v })} keyboardType="number-pad" maxLength={4} placeholder="1964" />
      <TextField form={form} name="make" label="Make" value={d.make} onChangeText={(v) => set({ make: v })} />
      <TextField form={form} name="model" label="Model" value={d.model} onChangeText={(v) => set({ model: v })} />
      <TextField form={form} name="asking_price" label={`Asking price (${currency})`} prefix={currencyPrefix(currency)} value={d.asking_price} onChangeText={(v) => set({ asking_price: v })} keyboardType="decimal-pad" />
      <Segmented
        options={[
          { value: "neg", label: "Open to offers" },
          { value: "fixed", label: "Fixed price" },
        ]}
        value={d.negotiable ? "neg" : "fixed"}
        onChange={(v) => set({ negotiable: v === "neg" })}
      />
      <Field form={form} name="title_status">
        <Text style={ui.muted}>Title status{d.title_status === "" ? ": Choose" : ""}</Text>
        <View style={styles.wrapRow}>
          {TITLES.map((t) => (
            <Button
              key={t.value}
              label={t.label}
              variant={d.title_status === t.value ? "primary" : "secondary"}
              onPress={() => set({ title_status: t.value })}
            />
          ))}
        </View>
        {TITLES.map((t) => (
          <Text key={t.value} style={ui.muted}>
            {t.label}: {t.means}
          </Text>
        ))}
      </Field>
      <Segmented
        options={[
          { value: "US", label: "United States" },
          { value: "CA", label: "Canada" },
        ]}
        value={d.country}
        onChange={(v) => set({ country: v })}
      />
      <TextField form={form} name="state" label="State / province (2 letters)" value={d.state} onChangeText={(v) => set({ state: v.toUpperCase() })} maxLength={2} autoCapitalize="characters" />
      <TownSuggest query={lookup} country={d.country} onPick={(t) => set({ city: t.city, state: t.state })} />
      <TextField
        form={form}
        name="city"
        label="City"
        value={d.city}
        onChangeText={(v) => {
          set({ city: v });
          setLookup(v);
        }}
        helper="Start typing and pick your town from the list above."
      />
      <TextField
        form={form}
        name="mileage"
        label={`Mileage (${d.country === "CA" ? "km" : "miles"})`}
        value={d.mileage}
        onChangeText={(v) => set({ mileage: v })}
        keyboardType="number-pad"
        helper={MILEAGE_HINT}
      />
      <Field form={form} name="transmission">
        <Choice
          label="Transmission"
          options={[
            { value: "manual", label: "Manual" },
            { value: "automatic", label: "Automatic" },
          ]}
          value={d.transmission}
          onChange={(v) => set({ transmission: v })}
        />
      </Field>
      <TextField form={form} name="vin" label="VIN" value={d.vin} onChangeText={(v) => set({ vin: v })} autoCapitalize="characters" helper="Only the last 4 characters are shown publicly." />
      <TextField form={form} name="description" label="Description" value={d.description} onChangeText={(v) => set({ description: v })} multiline style={styles.multiline} />
      <TextField form={form} name="condition_report" label="Condition report" value={d.condition_report} onChangeText={(v) => set({ condition_report: v })} multiline style={styles.multiline} placeholder="Body, paint, interior, engine, known issues" />
      <TextField form={form} name="service_history" label="Service history" value={d.service_history} onChangeText={(v) => set({ service_history: v })} multiline style={styles.multiline} />
      <ErrorText message={form.formError ?? action.error} />
      <Button label={submitLabel} onPress={save} loading={action.busy} />
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  form: { gap: t.spacing.md },
  wrapRow: { flexDirection: "row", flexWrap: "wrap", gap: t.spacing.sm },
  multiline: { minHeight: t.multiline, textAlignVertical: "top" },
}));
