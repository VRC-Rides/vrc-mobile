import { fireEvent, render, screen } from "@testing-library/react-native";
import { Alert } from "react-native";

import TripScreen from "../app/booking/[id]";
import { bookingBadgeLabel, heldText } from "@/lib/format";
import { nextStep, tripGroup } from "@/lib/tripStages";
import { resetRouter, setRoute } from "../test-utils/routerMock";

jest.mock("@/auth/AuthContext", () => ({ useAuth: () => ({ user: { id: 1 } }) }));
let mockBooking: Record<string, unknown> = {};
const mockAccept = jest.fn(async () => ({}));
jest.mock("@/api/vrc", () => ({
  ...jest.requireActual("@/api/vrc"),
  bookings: {
    get: async () => mockBooking,
    requirements: async () => ({ blockers: [] }),
    checks: async () => [],
    reviews: async () => [],
    accept: (...a: unknown[]) => mockAccept(...(a as [])),
    decline: jest.fn(),
  },
  cars: { get: async () => ({ id: 7, owner: { id: 3, name: "Sam Rivera" } }) },
  inbox: { list: async () => [], start: jest.fn() },
}));

const booking = (over: Record<string, unknown> = {}) => ({
  id: 12, status: "held", viewer_role: "renter", instant_book: true, vehicle: 7, vehicle_name: "1965 Ford Mustang",
  renter_name: "Riley D", city: "Boise", start_at: "2031-03-10T16:00:00Z", end_at: "2031-03-12T16:00:00Z",
  pickup_text: "Mar 10, 2031, 10:00 AM, Mountain time", return_text: "Mar 12, 2031, 10:00 AM, Mountain time",
  timezone: "America/Boise", expires_at: "2031-03-09T16:00:00Z", expires_text: "Mar 9, 2031, 10:00 AM, Mountain time", currency: "USD", days: 2, subtotal: "600",
  total_amount: "690", deposit_amount: "0", addon_amount: "0", service_fee: "0", tax_amount: "0", refund_amount: "0",
  cancelled_by: "", can_pay: false, pickup: null, awaiting: ["owner", "license"], can_accept: false, ...over,
});

beforeEach(() => {
  resetRouter();
  setRoute("/booking/12", { id: "12" });
  mockAccept.mockClear();
});

test("held text names what the booking waits for", () => {
  expect(heldText({ status: "held", awaiting: ["owner", "license"] })).toBe(
    "Card held, waiting for approval: the owner and your driver's license check.",
  );
  expect(heldText({ status: "held", awaiting: ["insurance"] })).toBe("Card held, waiting for approval: your insurance check.");
  expect(heldText({ status: "confirmed", awaiting: [] })).toBe("");
});

test("a renter sees the held card, what it waits for, the deadline and the plain-words times", async () => {
  mockBooking = booking();
  render(<TripScreen />);
  expect(await screen.findByText("Card held, waiting for approval: the owner and your driver's license check.")).toBeTruthy();
  expect(screen.getByText(/The owner must answer by Mar 9, 2031, 10:00 AM, Mountain time/)).toBeTruthy();
  expect(screen.getByText("Mar 10, 2031, 10:00 AM, Mountain time")).toBeTruthy();
  expect(screen.queryByText(/America\/|MST|MDT/)).toBeNull();
  expect(screen.queryByRole("button", { name: "Accept" })).toBeNull();
});

test("an owner with a held booking waiting for them can accept or decline, with the deadline", async () => {
  mockBooking = booking({ viewer_role: "owner", can_accept: true, awaiting: ["owner"] });
  render(<TripScreen />);
  expect(await screen.findByText(/Please answer by Mar 9, 2031, 10:00 AM, Mountain time/)).toBeTruthy();
  expect(screen.getByRole("button", { name: "Decline" })).toBeTruthy();
  const alert = jest.spyOn(Alert, "alert").mockImplementation(() => undefined);
  fireEvent.press(screen.getByRole("button", { name: "Accept" }));
  expect(alert).toHaveBeenCalled();
  const buttons = alert.mock.calls[0]?.[2] ?? [];
  await buttons.find((b) => b.text === "Accept request")?.onPress?.();
  expect(mockAccept).toHaveBeenCalledWith(12);
  alert.mockRestore();
});

test("an owner whose held booking waits for the license, not for them, has no Accept button", async () => {
  mockBooking = booking({ viewer_role: "owner", can_accept: false, awaiting: ["license"] });
  render(<TripScreen />);
  await screen.findByText(/Card held, waiting for approval/);
  expect(screen.queryByRole("button", { name: "Accept" })).toBeNull();
});

test("held bookings are grouped, labelled and described for the right person", () => {
  const held = { status: "held", can_accept: true, viewer_role: "owner", start_at: "2031-03-10T16:00:00Z", can_pay: false } as never;
  expect(bookingBadgeLabel(held)).toBe("Needs your answer");
  expect(tripGroup(held)).toBe("action");
  expect(tripGroup({ ...(held as object), can_accept: false } as never)).toBe("upcoming");
  expect(nextStep({ ...(held as object), start_at: "2031-03-10T16:00:00Z", end_at: "2031-03-12T16:00:00Z", timezone: "America/Boise" } as never, "Riley").kind).toBe("answer");
});
