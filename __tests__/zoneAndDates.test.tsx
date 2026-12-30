import { render, screen, waitFor } from "@testing-library/react-native";

import BookingDatesScreen from "../app/booking/new";
import { boxDay } from "@/lib/filters";
import { localDate, zoneName } from "@/lib/format";
import { resetRouter, setRoute } from "../test-utils/routerMock";

jest.mock("@/auth/AuthContext", () => ({ useAuth: () => ({ user: { id: 1 } }) }));
let mockInstant = false;
jest.mock("@/api/vrc", () => ({
  ...jest.requireActual("@/api/vrc"),
  cars: {
    get: jest.fn(async () => ({
      id: 7, year: 1964, make: "Ford", model: "Falcon", name: "Falcon", city: "San Diego", state: "CA",
      timezone: "America/Los_Angeles", instant_book: mockInstant, min_days: 1, cancellation_policy: "flexible",
    })),
    quote: jest.fn(async () => ({
      currency: "USD", days: 2, subtotal: "100", addon_amount: "0", service_fee: "5", tax: "5", total: "110", deposit: "0",
      cancellation_policy: "flexible", instant_book: false, lines: [],
    })),
  },
  bookings: { create: jest.fn() },
}));

beforeEach(() => {
  resetRouter();
  setRoute("/booking/new", { vehicle: "7", start: "2031-03-10", end: "2031-03-12" });
});

test("zone names are plain words", () => {
  expect(zoneName("America/Los_Angeles")).toBe("Pacific time");
  expect(zoneName("America/Chicago")).toBe("Central time");
  expect(zoneName("America/Denver")).toBe("Mountain time");
  expect(zoneName("America/Boise")).toBe("Mountain time");
  expect(zoneName("America/New_York")).toBe("Eastern time");
  expect(zoneName("America/Toronto")).toBe("Eastern time");
  expect(zoneName("America/Phoenix")).toBe("Mountain time");
  expect(zoneName("Europe/Oslo")).toBe("Oslo time");
});

test("the date box shows the year only when it is not this year", () => {
  const now = new Date("2026-12-27T12:00:00Z");
  expect(boxDay("2026-12-30", now)).toBe("Dec 30");
  expect(boxDay("2027-01-04", now)).toBe("Jan 4, 2027");
});

test("choose dates says Pacific time, not the raw zone, and Request to book for a car that is not instant book", async () => {
  mockInstant = false;
  render(<BookingDatesScreen />);
  await screen.findByRole("button", { name: "Request to book" });
  expect(screen.getByText(/local time \(Pacific time\)/)).toBeTruthy();
  expect(screen.queryByText(/America\/Los_Angeles/)).toBeNull();
  expect(screen.queryByRole("button", { name: "Book now" })).toBeNull();
});

test("Book now only for an instant-book car", async () => {
  mockInstant = true;
  render(<BookingDatesScreen />);
  await waitFor(() => expect(screen.getByRole("button", { name: "Book now" })).toBeTruthy());
  expect(screen.queryByRole("button", { name: "Request to book" })).toBeNull();
});

test("the real date boxes show the year when it is not this year", () => {
  const { DateRangeFields } = jest.requireActual("@/components/DateRangeFields") as typeof import("@/components/DateRangeFields");
  const thisYear = new Date().getFullYear();
  render(<DateRangeFields start={`${thisYear}-03-10`} end={`${thisYear + 1}-01-04`} onChange={jest.fn()} />);
  expect(screen.getByText("Mar 10")).toBeTruthy();
  expect(screen.getByText(`Jan 4, ${thisYear + 1}`)).toBeTruthy();
});

test("choose dates says the pickup and return time", async () => {
  mockInstant = false;
  render(<BookingDatesScreen />);
  await screen.findByRole("button", { name: "Request to book" });
  expect(screen.getByText(/Pickup and return between 9:00 AM and 6:00 PM/)).toBeTruthy();
});

test("every US and Canadian place reads in its own named zone, never UTC", () => {
  const at = "2026-12-30T17:13:00Z";
  const cases: [string, string][] = [
    ["America/Los_Angeles", "9:13 AM, Pacific time"],
    ["America/Boise", "10:13 AM, Mountain time"],
    ["America/Phoenix", "10:13 AM, Mountain time"],
    ["America/Indiana/Knox", "11:13 AM, Central time"],
    ["America/Regina", "11:13 AM, Central time"],
    ["America/Kentucky/Louisville", "12:13 PM, Eastern time"],
    ["America/Halifax", "1:13 PM, Atlantic time"],
    ["America/St_Johns", "1:43 PM, Newfoundland time"],
    ["America/Anchorage", "8:13 AM, Alaska time"],
    ["America/Adak", "7:13 AM, Hawaii-Aleutian time"],
    ["Pacific/Honolulu", "7:13 AM, Hawaii time"],
  ];
  for (const [zone, text] of cases) expect(localDate(at, zone, true)).toBe(`Dec 30, 2026, ${text}`);
  expect(localDate("2026-12-31T11:31:00Z", "America/Boise", true)).not.toMatch(/UTC|Eastern/);
});
