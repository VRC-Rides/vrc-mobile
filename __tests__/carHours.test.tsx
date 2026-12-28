import { fireEvent, render, screen } from "@testing-library/react-native";

import type { OwnerVehicle } from "@/api/vrc";
import { CarForm, carPayload, draftFromCar, EMPTY_CAR, validateCar } from "@/components/CarForm";

const car = {
  id: 1, year: 1977, make: "Cadillac", model: "DeVille", country: "US", state: "ID", city: "Boise", daily_rate: "210.00",
  pickup_hours: { start: "08:30", end: "17:00" }, turnaround_hours: 4, show_exact_address: true, checklist: [],
} as unknown as OwnerVehicle;

describe("owner car form: pickup hours, gap and address", () => {
  test("a new car starts with the default hours, a two hour gap and a private address", () => {
    expect(EMPTY_CAR.pickup_hours_start).toBe("09:00");
    expect(EMPTY_CAR.pickup_hours_end).toBe("18:00");
    expect(EMPTY_CAR.turnaround_hours).toBe("2");
    expect(EMPTY_CAR.show_exact_address).toBe(false);
  });

  test("the saved hours, gap and address choice come back into the form and go out again", () => {
    const d = draftFromCar(car);
    expect(d).toMatchObject({ pickup_hours_start: "08:30", pickup_hours_end: "17:00", turnaround_hours: "4", show_exact_address: true });
    expect(carPayload(d)).toMatchObject({ pickup_hours_start: "08:30", pickup_hours_end: "17:00", turnaround_hours: 4, show_exact_address: true });
  });

  test("hours must end after they start and the gap stays within a day", () => {
    const d = draftFromCar(car);
    expect(validateCar({ ...d, pickup_hours_end: "08:00" }).pickup_hours_end).toMatch(/after/);
    expect(validateCar({ ...d, turnaround_hours: "30" }).turnaround_hours).toMatch(/0 and 24/);
    expect(validateCar(d).pickup_hours_end).toBeUndefined();
  });

  test("the form shows the three settings and warns about the exact address", () => {
    render(<CarForm initial={draftFromCar(car)} submitLabel="Save" onSaved={jest.fn()} />);
    expect(screen.getByText("Pickup and return from")).toBeTruthy();
    expect(screen.getByText("Pickup and return until")).toBeTruthy();
    expect(screen.getByLabelText("Hours kept free between trips")).toBeTruthy();
    fireEvent.press(screen.getByText("Keep private"));
    expect(screen.getByText(/Leave it private for a home address/)).toBeTruthy();
  });
});
