/** Pickup and return: the words and the checks for the record form. Mirrors vrc-web TripSteps. */
import type { TripStep } from "@/api/vrc";

export type Party = "renter" | "owner";
export type StepKey = "pickup" | "return";

/** The API starts an early-return refusal with this; the app asks, then sends again with early_return_ok. */
export const EARLY = "early_return:";

const FUEL_LABELS = ["Empty", "1/8", "1/4", "3/8", "1/2", "5/8", "3/4", "7/8", "Full"];
/** Fuel in eighths of a tank, as percent. The person always picks one; nothing is preselected. */
export const FUEL_CHOICES = FUEL_LABELS.map((label, i) => ({ label, value: String(Math.round(i * 12.5)) }));

export const KIND = { pickup: "check_in", return: "check_out" } as const;
export const STEP_NAME = { pickup: "pickup", return: "return" } as const;

export function otherParty(p: Party): Party {
  return p === "renter" ? "owner" : "renter";
}

/** What is still missing, in plain words, for the person looking. */
export function missingText(item: string, role: Party | null, key: StepKey, step: Pick<TripStep, "renter" | "owner" | "deposit_note">): string | null {
  const name = STEP_NAME[key];
  if (item === "deposit") return step.deposit_note || "Deposit not held yet. The trip cannot start.";
  if (item === "renter" || item === "owner") {
    const who = item as Party;
    if (who === role) return `Waiting for you to record the ${name}.`;
    const verb = step[otherParty(who)] ? "confirm" : "record";
    return `Waiting for the ${who} to ${verb} the ${name}.`;
  }
  const m = /^(renter|owner)_accepts_difference$/.exec(item);
  if (m) {
    const who = m[1] as Party;
    return who === role
      ? "The readings differ. Waiting for you to accept them."
      : `The readings differ. Waiting for the ${who} to accept them.`;
  }
  return null;
}

export interface RecordDraft {
  mileage: string;
  fuel: string;
  cars: number;
  dials: number;
}

/** The first thing wrong with a record, or null. The fuel level must be chosen, and both photo kinds are needed. */
export function recordProblem(d: RecordDraft, need: { car: number; odometer: number }): string | null {
  const plural = (n: number): string => (n === 1 ? "" : "s");
  if (d.mileage.trim() === "" || !/^\d+$/.test(d.mileage.trim())) return "Enter the mileage.";
  if (d.fuel === "") return "Choose the fuel level.";
  if (d.cars < need.car) return `Add at least ${need.car} photo${plural(need.car)} of the car.`;
  if (d.dials < need.odometer) return `Add at least ${need.odometer} photo${plural(need.odometer)} of the mileage reading.`;
  return null;
}
