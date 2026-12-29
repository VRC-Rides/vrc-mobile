import { fireEvent, render, screen } from "@testing-library/react-native";

import { TimeFields } from "@/components/TimeFields";
import { carDistance } from "@/lib/format";
import { notPast, nowIn } from "@/lib/times";
import { missingText } from "@/lib/tripSteps";
import { nextNotNow } from "@/lib/tripStages";

describe("late booking and trip wording", () => {
  test("a trip days away reads Next, a trip whose pickup check is open reads Now", () => {
    const away = { status: "confirmed", trip_steps: { pickup: { open: false } } } as never;
    const open = { status: "confirmed", trip_steps: { pickup: { open: true } } } as never;
    expect(nextNotNow(away)).toBe(true);
    expect(nextNotNow(open)).toBe(false);
    expect(nextNotNow({ status: "in_progress" } as never)).toBe(false);
  });

  test("a missing deposit says when it is held, and only a failed hold says the trip cannot start", () => {
    const step = { renter: null, owner: null, deposit_note: "We hold the deposit on Mar 7, 2026, 10:00 AM, Mountain time." };
    expect(missingText("deposit", "renter", "pickup", step)).toBe(step.deposit_note);
    expect(missingText("deposit", "renter", "pickup", { renter: null, owner: null })).toBe("Deposit not held yet. The trip cannot start.");
  });

  test("a car page uses one unit, the unit of the car's country", () => {
    expect(carDistance({ country: "US", distance_unit: "mi" }, 670)).toBe("670 mi");
    expect(carDistance({ country: "US", distance_unit: "km" }, 823)).toBe("511 mi");
    expect(carDistance({ country: "CA", distance_unit: "km" }, 823)).toBe("823 km");
  });

  test("today's list drops passed times in the car's zone; other days are whole", () => {
    const slots = ["09:00", "12:00", "17:45", "18:00"];
    const now = nowIn("America/Boise", new Date("2027-06-03T20:30:00Z"));
    expect(now).toEqual({ date: "2027-06-03", time: "14:30" });
    expect(notPast(slots, "2027-06-03", now)).toEqual(["17:45", "18:00"]);
    expect(notPast(slots, "2027-06-04", now)).toEqual(slots);
    expect(notPast(slots, "2027-06-02", now)).toEqual([]);
  });

  test("the pickup time sheet does not offer times that have passed today", () => {
    jest.useFakeTimers().setSystemTime(new Date("2027-06-03T20:30:00Z")); // 14:30 in Boise
    try {
      const props = { startDay: "2027-06-03", endDay: "2027-06-04", startTime: "17:00", endTime: "10:00", timezone: "America/Boise", onChange: jest.fn() };
      render(<TimeFields {...props} />);
      fireEvent.press(screen.getByLabelText(/^Pickup time:/));
      expect(screen.queryByLabelText("9:00 AM")).toBeNull();
      expect(screen.queryByLabelText("2:15 PM")).toBeNull();
      expect(screen.getByLabelText("2:45 PM")).toBeTruthy();
      expect(screen.getByLabelText("6:00 PM")).toBeTruthy();
    } finally {
      jest.useRealTimers();
    }
  });
});

import { PickupCard } from "@/components/PickupCard";

describe("owner name once", () => {
  const pickup = { address: "12 Main St, Boise, ID", address_line: "12 Main St", owner_name: "Sam C", owner_phone: "208-555-0100" } as never;
  test("the pickup card shows the name when nothing else does, and only the phone when the trip screen already names the owner", () => {
    const { rerender } = render(<PickupCard pickup={pickup} role="renter" />);
    expect(screen.getByText("Owner: Sam C")).toBeTruthy();
    rerender(<PickupCard pickup={pickup} role="renter" showOwnerName={false} />);
    expect(screen.queryByText("Owner: Sam C")).toBeNull();
    expect(screen.getByText(/Call 208-555-0100/)).toBeTruthy();
  });
});
