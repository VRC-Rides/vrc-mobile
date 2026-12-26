import { useState } from "react";
import { Text, View } from "react-native";

import { market, type OwnerSaleListing, type SalePayload } from "@/api/vrc";
import { Button } from "@/components/Button";
import { TextField } from "@/components/TextField";
import { TownSuggest } from "@/components/TownSuggest";
import { Choice, ErrorText, Segmented, useUi } from "@/components/UI";
import { useAction } from "@/hooks/useLoad";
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

export function draftFromListing(l: OwnerSaleListing): SaleDraft {
  return {
    year: String(l.year ?? ""),
    make: l.make ?? "",
    model: l.model ?? "",
    asking_price: l.asking_price ?? "",
    negotiable: l.negotiable !== false,
    title_status: l.title_status || "",
    country: l.country,
    state: l.state ?? "",
    city: l.city ?? "",
    mileage: l.mileage != null ? String(l.mileage) : "",
    transmission: l.transmission ?? "",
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
    asking_price: d.asking_price,
    negotiable: d.negotiable,
    title_status: d.title_status,
    country: d.country,
    state: d.state.trim().toUpperCase(),
    city: d.city.trim(),
    mileage: d.mileage.trim() ? Number(d.mileage) : null,
    transmission: d.transmission,
    vin: d.vin.trim(),
    description: d.description,
    condition_report: d.condition_report,
    service_history: d.service_history,
  };
}

const TITLES = [
  { value: "clean", label: "Clean" },
  { value: "rebuilt", label: "Rebuilt" },
  { value: "salvage", label: "Salvage" },
  { value: "bonded", label: "Bonded" },
  { value: "none", label: "No title" },
  { value: "other", label: "Other" },
];

export function validateSale(d: SaleDraft): string | null {
  const year = Number(d.year);
  if (!d.make.trim() || !d.model.trim() || !year) return "Fill in year, make and model.";
  if (year < 1885 || year > new Date().getFullYear() + 1) return "Check the year.";
  if (!(Number(d.asking_price) > 0)) return "Set an asking price.";
  if (!d.title_status) return "Choose the title status.";
  if (!d.transmission) return "Choose the transmission.";
  return null;
}

interface Props {
  initial: SaleDraft;
  listingId?: number;
  submitLabel: string;
  onSaved: (l: OwnerSaleListing) => void;
}

export function SaleForm({ initial, listingId, submitLabel, onSaved }: Props): JSX.Element {
  const ui = useUi();
  const styles = useStyles();
  const [d, setD] = useState<SaleDraft>(initial);
  const set = (patch: Partial<SaleDraft>): void => setD((x) => ({ ...x, ...patch }));
  const [lookup, setLookup] = useState("");
  const action = useAction();
  const currency = d.country === "CA" ? "CAD" : "USD";

  async function save(): Promise<void> {
    const problem = validateSale(d);
    if (problem) return action.setError(problem);
    const body = salePayload(d);
    const saved = await action.run(() => (listingId ? market.update(listingId, body) : market.create(body)));
    if (saved) onSaved(saved);
  }

  return (
    <View style={styles.form}>
      <TextField label="Year" value={d.year} onChangeText={(v) => set({ year: v })} keyboardType="number-pad" maxLength={4} placeholder="1964" />
      <TextField label="Make" value={d.make} onChangeText={(v) => set({ make: v })} />
      <TextField label="Model" value={d.model} onChangeText={(v) => set({ model: v })} />
      <TextField label={`Asking price (${currency})`} value={d.asking_price} onChangeText={(v) => set({ asking_price: v })} keyboardType="decimal-pad" />
      <Segmented
        options={[
          { value: "neg", label: "Open to offers" },
          { value: "fixed", label: "Fixed price" },
        ]}
        value={d.negotiable ? "neg" : "fixed"}
        onChange={(v) => set({ negotiable: v === "neg" })}
      />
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
      <Segmented
        options={[
          { value: "US", label: "United States" },
          { value: "CA", label: "Canada" },
        ]}
        value={d.country}
        onChange={(v) => set({ country: v })}
      />
      <TextField label="State / province (2 letters)" value={d.state} onChangeText={(v) => set({ state: v.toUpperCase() })} maxLength={2} autoCapitalize="characters" />
      <TownSuggest query={lookup} country={d.country} onPick={(t) => set({ city: t.city, state: t.state })} />
      <TextField
        label="City"
        value={d.city}
        onChangeText={(v) => {
          set({ city: v });
          setLookup(v);
        }}
        helper="Start typing and pick your town from the list above."
      />
      <TextField label="Mileage" value={d.mileage} onChangeText={(v) => set({ mileage: v })} keyboardType="number-pad" />
      <Choice
        label="Transmission"
        options={[
          { value: "manual", label: "Manual" },
          { value: "automatic", label: "Automatic" },
        ]}
        value={d.transmission}
        onChange={(v) => set({ transmission: v })}
      />
      <TextField label="VIN" value={d.vin} onChangeText={(v) => set({ vin: v })} autoCapitalize="characters" helper="Only the last 4 characters are shown publicly." />
      <TextField label="Description" value={d.description} onChangeText={(v) => set({ description: v })} multiline style={styles.multiline} />
      <TextField label="Condition report" value={d.condition_report} onChangeText={(v) => set({ condition_report: v })} multiline style={styles.multiline} placeholder="Body, paint, interior, engine, known issues" />
      <TextField label="Service history" value={d.service_history} onChangeText={(v) => set({ service_history: v })} multiline style={styles.multiline} />
      <ErrorText message={action.error} />
      <Button label={submitLabel} onPress={save} loading={action.busy} />
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  form: { gap: t.spacing.md },
  wrapRow: { flexDirection: "row", flexWrap: "wrap", gap: t.spacing.sm },
  multiline: { minHeight: t.multiline, textAlignVertical: "top" },
}));
