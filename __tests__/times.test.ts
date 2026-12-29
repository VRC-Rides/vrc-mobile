import {
  busyKeys,
  DEFAULT_HOURS,
  firstFree,
  momentTaken,
  pickupChoices,
  returnChoices,
  takenDays,
  timeLabel,
  timeSlots,
  tripTaken,
} from "@/lib/times";

// One trip from Jun 3, 8:00 to Jun 6, 12:00 (the gap before and after is already inside), as the API sends it.
const busy = busyKeys([
  { start: "2027-06-03T08:00:00-05:00", end: "2027-06-06T12:00:00-05:00" },
]);

test("times are offered every 15 minutes inside the owner's hours, 9 AM to 6 PM by default", () => {
  const slots = timeSlots();
  expect(slots[0]).toBe("09:00");
  expect(slots[slots.length - 1]).toBe("18:00");
  expect(slots).toContain("14:15");
  expect(slots).not.toContain("08:45");
  expect(timeSlots({ start: "07:00", end: "08:00" })).toEqual([
    "07:00",
    "07:15",
    "07:30",
    "07:45",
    "08:00",
  ]);
  expect(DEFAULT_HOURS).toEqual({ start: "09:00", end: "18:00" });
});

test("times read as 9:00 AM and 6:00 PM", () => {
  expect(timeLabel("09:00")).toBe("9:00 AM");
  expect(timeLabel("12:30")).toBe("12:30 PM");
  expect(timeLabel("00:00")).toBe("12:00 AM");
  expect(timeLabel("18:00")).toBe("6:00 PM");
});

test("taken hours cannot be picked as pickup", () => {
  expect(pickupChoices("2027-06-04", undefined, busy)).toEqual([]);
  // On the day the trip starts only the hours before 8:00 would be free, and the hours are 9 to 6: none.
  expect(pickupChoices("2027-06-03", undefined, busy)).toEqual([]);
  // The end of the trip frees the car at 12:00 on Jun 6.
  const free = pickupChoices("2027-06-06", undefined, busy);
  expect(free[0]).toBe("12:00");
  expect(free).not.toContain("11:45");
  expect(pickupChoices("2027-06-07", undefined, busy)).toHaveLength(
    timeSlots().length,
  );
});

test("a return time cannot land inside another trip or make the trip run through one", () => {
  expect(
    returnChoices("2027-06-01", "10:00", "2027-06-02", undefined, busy),
  ).toContain("10:00");
  // A trip from Jun 1 that returns on Jun 4 would run through the busy stretch.
  expect(
    returnChoices("2027-06-01", "10:00", "2027-06-04", undefined, busy),
  ).toEqual([]);
  // The return must be after the pickup on the same day.
  expect(
    returnChoices("2027-06-01", "10:00", "2027-06-01", undefined, busy).every(
      (t) => t > "10:00",
    ),
  ).toBe(true);
});

test("a trip that overlaps a busy stretch is told apart from one that only touches it", () => {
  expect(tripTaken("2027-06-01", "10:00", "2027-06-03", "08:00", busy)).toBe(
    false,
  );
  expect(tripTaken("2027-06-01", "10:00", "2027-06-03", "08:15", busy)).toBe(
    true,
  );
  expect(tripTaken("2027-06-06", "12:00", "2027-06-08", "10:00", busy)).toBe(
    false,
  );
  expect(momentTaken("2027-06-06", "12:00", busy)).toBe(false);
  expect(momentTaken("2027-06-06", "11:45", busy)).toBe(true);
});

test("the first free time of a day, and taken days for the calendar", () => {
  expect(firstFree("2027-06-06", undefined, busy)).toBe("12:00");
  expect(firstFree("2027-06-10", undefined, busy)).toBe("09:00");
  expect(
    takenDays({
      "2027-06-04": "taken",
      "2027-06-03": "partial",
      "2027-06-05": "taken",
    }).map((r) => r.start_date),
  ).toEqual(["2027-06-04", "2027-06-05"]);
  expect(takenDays(undefined)).toEqual([]);
});

test("a day whose pickup hours are over is not offered, and is not called booked", () => {
  expect(takenDays({ "2027-06-02": "closed", "2027-06-04": "taken" })).toEqual([
    { start_date: "2027-06-02", end_date: "2027-06-02", kind: "blocked" },
    { start_date: "2027-06-04", end_date: "2027-06-04", kind: "booked" },
  ]);
});
