import { useState } from "react";
import { Text, View } from "react-native";

import { cars, type CarPayload, type OwnerVehicle } from "@/api/vrc";
import { Button } from "@/components/Button";
import { Field } from "@/components/Field";
import { TextField } from "@/components/TextField";
import { TownSuggest } from "@/components/TownSuggest";
import { Choice, ErrorText, Segmented, useUi } from "@/components/UI";
import { useForm, type FieldErrors } from "@/hooks/useForm";
import { useAction, useLoad } from "@/hooks/useLoad";
import { DEFAULT_HOURS, timeLabel } from "@/lib/times";
import { makeStyles } from "@/theme/tokens";

/** Text-field draft of a car: everything is a string until it is sent. */
export interface CarDraft {
  year: string;
  make: string;
  model: string;
  trim: string;
  description: string;
  transmission: string;
  seats: string;
  mileage: string;
  registration_number: string;
  country: "US" | "CA";
  state: string;
  city: string;
  postal_code: string;
  address_line: string;
  pickup_instructions: string;
  daily_rate: string;
  weekend_rate: string;
  min_days: string;
  security_deposit: string;
  cancellation_policy: "flexible" | "strict";
  instant_book: boolean;
  drive_mode: "self_drive" | "chauffeur_only";
  min_renter_age: string;
  daily_distance_limit: string;
  /** "HH:MM", the car's local time. */
  pickup_hours_start: string;
  pickup_hours_end: string;
  turnaround_hours: string;
  show_exact_address: boolean;
}

/** Whole hours an owner can open and close at. */
const HOURS = Array.from({ length: 19 }, (_, i) => {
  const v = `${String(i + 5).padStart(2, "0")}:00`;
  return { value: v, label: timeLabel(v) };
});

const SEATS = ["1", "2", "3", "4", "5", "6", "7", "8"].map((n) => ({ value: n, label: n }));

export const EMPTY_CAR: CarDraft = {
  year: "",
  make: "",
  model: "",
  trim: "",
  description: "",
  transmission: "",
  seats: "",
  mileage: "",
  registration_number: "",
  country: "US",
  state: "",
  city: "",
  postal_code: "",
  address_line: "",
  pickup_instructions: "",
  daily_rate: "",
  weekend_rate: "",
  min_days: "1",
  security_deposit: "0",
  cancellation_policy: "flexible",
  instant_book: false,
  drive_mode: "chauffeur_only",
  min_renter_age: "25",
  daily_distance_limit: "",
  pickup_hours_start: DEFAULT_HOURS.start,
  pickup_hours_end: DEFAULT_HOURS.end,
  turnaround_hours: "2",
  show_exact_address: false,
};

export function draftFromCar(c: OwnerVehicle): CarDraft {
  return {
    year: String(c.year ?? ""),
    make: c.make ?? "",
    model: c.model ?? "",
    trim: c.trim ?? "",
    description: c.description ?? "",
    transmission: c.transmission ?? "",
    seats: c.seats != null ? String(c.seats) : "",
    mileage: c.mileage != null ? String(c.mileage) : "",
    registration_number: c.registration_number ?? "",
    country: c.country,
    state: c.state ?? "",
    city: c.city ?? "",
    postal_code: c.postal_code ?? "",
    address_line: c.address_line ?? "",
    pickup_instructions: c.pickup_instructions ?? "",
    daily_rate: c.daily_rate ?? "",
    weekend_rate: c.weekend_rate ?? "",
    min_days: String(c.min_days ?? 1),
    security_deposit: c.security_deposit ?? "0",
    cancellation_policy: c.cancellation_policy ?? "flexible",
    instant_book: !!c.instant_book,
    drive_mode: c.drive_mode ?? "chauffeur_only",
    min_renter_age: String(c.min_renter_age ?? 25),
    daily_distance_limit: c.daily_distance_limit != null ? String(c.daily_distance_limit) : "",
    pickup_hours_start: c.pickup_hours?.start ?? DEFAULT_HOURS.start,
    pickup_hours_end: c.pickup_hours?.end ?? DEFAULT_HOURS.end,
    turnaround_hours: String(c.turnaround_hours ?? 2),
    show_exact_address: !!c.show_exact_address,
  };
}

/** Field errors in the order the fields appear. Empty when the draft can be saved. */
export function validateCar(d: CarDraft, regionCodes?: string[]): FieldErrors {
  const e: FieldErrors = {};
  const year = Number(d.year);
  if (!year) e.year = "Enter the year.";
  else if (year < 1885 || year > new Date().getFullYear() + 1) e.year = "Check the year.";
  if (!d.make.trim()) e.make = "Enter the make.";
  if (!d.model.trim()) e.model = "Enter the model.";
  if (!d.transmission) e.transmission = "Choose the transmission.";
  if (!Number(d.seats)) e.seats = "Choose the number of seats.";
  if (!d.registration_number.trim()) e.registration_number = "Add the license plate (it stays private).";
  if (!d.state.trim()) e.state = "Enter the state or province.";
  else if (regionCodes?.length && !regionCodes.includes(d.state.trim().toUpperCase()))
    e.state = d.country === "CA" ? "Use the two-letter province code, like ON." : "Use the two-letter state code, like ID.";
  if (!d.city.trim()) e.city = "Choose the city.";
  if (!(Number(d.daily_rate) > 0)) e.daily_rate = "Set a daily rate.";
  if (d.pickup_hours_end <= d.pickup_hours_start) e.pickup_hours_end = "Pickup and return hours must end after they start.";
  const gap = Number(d.turnaround_hours);
  if (d.turnaround_hours.trim() === "" || !Number.isInteger(gap) || gap < 0 || gap > 24) e.turnaround_hours = "Enter a whole number of hours between 0 and 24.";
  return e;
}

/** What a draft needs before it can be kept: enough to recognise the car. The rest can wait. */
export function validateDraft(d: CarDraft): FieldErrors {
  const all = validateCar(d);
  const e: FieldErrors = {};
  for (const k of ["year", "make", "model", "registration_number"]) if (all[k]) e[k] = all[k];
  return e;
}

export function carPayload(d: CarDraft): CarPayload {
  const num = (s: string): number | null => (s.trim() === "" ? null : Number(s));
  return {
    year: Number(d.year),
    make: d.make.trim(),
    model: d.model.trim(),
    trim: d.trim.trim(),
    description: d.description,
    transmission: d.transmission,
    capacity: Number(d.seats),
    mileage: num(d.mileage),
    registration_number: d.registration_number.trim(),
    country: d.country,
    distance_unit: d.country === "CA" ? "km" : "mi",
    state: d.state.trim().toUpperCase(),
    city: d.city.trim(),
    postal_code: d.postal_code.trim(),
    address_line: d.address_line.trim(),
    pickup_instructions: d.pickup_instructions,
    daily_rate: d.daily_rate,
    weekend_rate: d.weekend_rate.trim() || null,
    min_days: Number(d.min_days) || 1,
    security_deposit: d.security_deposit || "0",
    cancellation_policy: d.cancellation_policy,
    instant_book: d.instant_book,
    drive_mode: d.drive_mode,
    min_renter_age: Number(d.min_renter_age) || 25,
    daily_distance_limit: num(d.daily_distance_limit),
    pickup_hours_start: d.pickup_hours_start,
    pickup_hours_end: d.pickup_hours_end,
    turnaround_hours: Number(d.turnaround_hours) || 0,
    show_exact_address: d.show_exact_address,
  };
}

interface Props {
  initial: CarDraft;
  submitLabel: string;
  onSaved: (car: OwnerVehicle) => void;
  carId?: number;
  /** Shows a second button that keeps what is filled in so far, without the full checks. */
  draftLabel?: string;
  onDraftSaved?: (car: OwnerVehicle) => void;
}

/** Details, location, price and rules in one scrolling form. Create (no carId) or edit. */
export function CarForm({ initial, submitLabel, onSaved, carId, draftLabel, onDraftSaved }: Props): React.JSX.Element {
  const ui = useUi();
  const styles = useStyles();
  const [d, setD] = useState<CarDraft>(initial);
  const form = useForm({ capacity: "seats" });
  const set = (patch: Partial<CarDraft>): void => {
    setD((x) => ({ ...x, ...patch }));
    Object.keys(patch).forEach(form.clear);
  };
  const [lookup, setLookup] = useState<{ field: "city" | "zip"; text: string }>({ field: "city", text: "" });
  const action = useAction(form);
  const regions = useLoad(() => cars.regions(), []);
  const codes = regions.data?.[d.country]?.map((r) => r.code);
  const currency = d.country === "CA" ? "CAD" : "USD";

  async function save(asDraft = false): Promise<void> {
    if (!form.check(asDraft ? validateDraft(d) : validateCar(d, codes))) return;
    const body = carPayload(d);
    // A draft keeps only what is filled in; empty strings would fail the server's checks.
    const send = asDraft
      ? (Object.fromEntries(Object.entries(body).filter(([k, v]) => v !== "" && v !== null && !(k === "capacity" && !v))) as typeof body)
      : body;
    const saved = await action.run(() => (carId ? cars.update(carId, send) : cars.create(send)));
    if (saved) (asDraft ? (onDraftSaved ?? onSaved) : onSaved)(saved);
  }

  return (
    <View style={styles.form}>
      <Text style={ui.h3}>Your car</Text>
      <TextField form={form} name="year" label="Year" value={d.year} onChangeText={(v) => set({ year: v })} keyboardType="number-pad" maxLength={4} placeholder="1964" />
      <TextField form={form} name="make" label="Make" value={d.make} onChangeText={(v) => set({ make: v })} placeholder="Chevrolet" />
      <TextField form={form} name="model" label="Model" value={d.model} onChangeText={(v) => set({ model: v })} placeholder="Corvette" />
      <TextField form={form} name="trim" label="Trim (optional)" value={d.trim} onChangeText={(v) => set({ trim: v })} />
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
      <Field form={form} name="seats">
        <Choice label="Seats" options={SEATS} value={d.seats} onChange={(v) => set({ seats: v })} />
      </Field>
      <TextField form={form} name="mileage" label="Mileage (optional)" value={d.mileage} onChangeText={(v) => set({ mileage: v })} keyboardType="number-pad" />
      <TextField
        form={form}
        name="registration_number"
        label="License plate"
        value={d.registration_number}
        onChangeText={(v) => set({ registration_number: v })}
        autoCapitalize="characters"
        helper="Private: never shown publicly."
      />
      <TextField form={form} name="description" label="Description" value={d.description} onChangeText={(v) => set({ description: v })} multiline style={styles.multiline} placeholder="History, restoration, what makes it special" />

      <Text style={ui.h3}>Location</Text>
      <Segmented
        options={[
          { value: "US", label: "United States" },
          { value: "CA", label: "Canada" },
        ]}
        value={d.country}
        onChange={(v) => set({ country: v, state: "" })}
      />
      <TextField
        form={form}
        name="state"
        label={d.country === "CA" ? "Province (2 letters)" : "State (2 letters)"}
        value={d.state}
        onChangeText={(v) => set({ state: v.toUpperCase() })}
        autoCapitalize="characters"
        maxLength={2}
        placeholder={d.country === "CA" ? "ON" : "ID"}
      />
      {lookup.field === "city" ? (
        <TownSuggest query={lookup.text} country={d.country} onPick={(t) => set({ city: t.city, state: t.state })} />
      ) : null}
      <TextField
        form={form}
        name="city"
        label="City"
        value={d.city}
        onChangeText={(v) => {
          set({ city: v });
          setLookup({ field: "city", text: v });
        }}
        helper="Start typing and pick your town from the list above."
      />
      {lookup.field === "zip" ? (
        <TownSuggest
          query={lookup.text}
          country={d.country}
          onPick={(t) => set({ city: t.city, state: t.state, postal_code: t.postal ?? d.postal_code })}
        />
      ) : null}
      <TextField
        form={form}
        name="postal_code"
        label={d.country === "CA" ? "Postal code" : "ZIP code"}
        value={d.postal_code}
        onChangeText={(v) => {
          set({ postal_code: v });
          setLookup({ field: "zip", text: v });
        }}
        autoCapitalize="characters"
        helper="Private."
      />
      <TextField
        form={form}
        name="address_line"
        label="Pickup address"
        value={d.address_line}
        onChangeText={(v) => set({ address_line: v })}
        helper="Private: shared only with a confirmed renter. Searches show the city only."
      />
      <TextField form={form} name="pickup_instructions" label="Pickup instructions (optional)" value={d.pickup_instructions} onChangeText={(v) => set({ pickup_instructions: v })} multiline style={styles.multiline} />
      <Text style={ui.muted}>Address on the car page</Text>
      <Segmented
        options={[
          { value: "private", label: "Keep private" },
          { value: "shown", label: "Show it (business)" },
        ]}
        value={d.show_exact_address ? "shown" : "private"}
        onChange={(v) => set({ show_exact_address: v === "shown" })}
      />
      <Text style={ui.muted}>
        {d.show_exact_address
          ? "Anyone can see this address and its map pin on the car's page, before any booking. Leave it private for a home address."
          : "Only the area is shown until a booking is confirmed. Leave it private for a home address."}
      </Text>

      <Text style={ui.h3}>Pickup and return hours</Text>
      <Field form={form} name="pickup_hours_start">
        <Choice label="Pickup and return from" options={HOURS} value={d.pickup_hours_start} onChange={(v) => set({ pickup_hours_start: v })} />
      </Field>
      <Field form={form} name="pickup_hours_end">
        <Choice label="Pickup and return until" options={HOURS} value={d.pickup_hours_end} onChange={(v) => set({ pickup_hours_end: v })} />
      </Field>
      <TextField
        form={form}
        name="turnaround_hours"
        label="Hours kept free between trips"
        value={d.turnaround_hours}
        onChangeText={(v) => set({ turnaround_hours: v.replace(/[^0-9]/g, "") })}
        keyboardType="number-pad"
        maxLength={2}
        helper="Time for cleaning and checks. Nobody can book into this gap."
      />

      <Text style={ui.h3}>Price and rules</Text>
      <TextField form={form} name="daily_rate" label={`Daily rate (${currency})`} value={d.daily_rate} onChangeText={(v) => set({ daily_rate: v })} keyboardType="decimal-pad" />
      <TextField form={form} name="weekend_rate" label={`Weekend daily rate (${currency}, optional)`} value={d.weekend_rate} onChangeText={(v) => set({ weekend_rate: v })} keyboardType="decimal-pad" />
      <TextField form={form} name="min_days" label="Minimum days" value={d.min_days} onChangeText={(v) => set({ min_days: v })} keyboardType="number-pad" maxLength={2} />
      <TextField
        form={form}
        name="security_deposit"
        label={`Security deposit hold (${currency})`}
        value={d.security_deposit}
        onChangeText={(v) => set({ security_deposit: v })}
        keyboardType="decimal-pad"
        helper="Held on the renter's card before pickup, released after a clean return."
      />
      <Text style={ui.muted}>Cancellation policy</Text>
      <Segmented
        options={[
          { value: "flexible", label: "Flexible" },
          { value: "strict", label: "Strict" },
        ]}
        value={d.cancellation_policy}
        onChange={(v) => set({ cancellation_policy: v })}
      />
      <Text style={ui.muted}>How renters book</Text>
      <Segmented
        options={[
          { value: "request", label: "I approve each" },
          { value: "instant", label: "Instant book" },
        ]}
        value={d.instant_book ? "instant" : "request"}
        onChange={(v) => set({ instant_book: v === "instant" })}
      />
      <Text style={ui.muted}>Who drives</Text>
      <Segmented
        options={[
          { value: "chauffeur_only", label: "I drive" },
          { value: "self_drive", label: "Renter drives" },
        ]}
        value={d.drive_mode}
        onChange={(v) => set({ drive_mode: v })}
      />
      <Text style={ui.muted}>
        {d.drive_mode === "chauffeur_only" ? "You drive the renter in your car." : "The renter drives your car themselves."}
      </Text>
      {d.drive_mode === "self_drive" ? (
        <TextField form={form} name="min_renter_age" label="Minimum renter age" value={d.min_renter_age} onChangeText={(v) => set({ min_renter_age: v })} keyboardType="number-pad" maxLength={2} />
      ) : null}
      <TextField
        form={form}
        name="daily_distance_limit"
        label={`Daily distance included (${d.country === "CA" ? "km" : "miles"}, optional)`}
        value={d.daily_distance_limit}
        onChangeText={(v) => set({ daily_distance_limit: v })}
        keyboardType="number-pad"
      />
      <Text style={ui.muted}>VRC Rides keeps a 15% commission from each rental; you receive the rest after the trip.</Text>

      <ErrorText message={form.formError ?? action.error} />
      <Button label={submitLabel} onPress={() => void save()} loading={action.busy} />
      {draftLabel ? <Button label={draftLabel} variant="secondary" onPress={() => void save(true)} loading={action.busy} /> : null}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  form: { gap: t.spacing.md },
  multiline: { minHeight: t.multiline, textAlignVertical: "top" },
}));
