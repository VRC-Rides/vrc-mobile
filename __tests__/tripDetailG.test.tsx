import { render, screen } from "@testing-library/react-native";

import TripScreen from "../app/booking/[id]";
import { resetRouter, setRoute } from "../test-utils/routerMock";

jest.mock("@/auth/AuthContext", () => ({ useAuth: () => ({ user: { id: 1 } }) }));
let mockBooking: Record<string, unknown> = {};
jest.mock("@/api/vrc", () => ({
  ...jest.requireActual("@/api/vrc"),
  bookings: {
    get: async () => mockBooking,
    requirements: async () => ({ blockers: [] }),
    checks: async () => [],
    reviews: async () => [],
  },
  cars: { get: async () => ({ id: 7, owner: { id: 3, name: "Sam Rivera" } }) },
  inbox: { list: async () => [], start: jest.fn() },
}));

const hoursFromNow = (h: number): string => new Date(Date.now() + h * 3600 * 1000).toISOString();
const booking = (over: Record<string, unknown> = {}) => ({
  id: 12, status: "confirmed", viewer_role: "renter", instant_book: false, vehicle: 7, vehicle_name: "1977 Cadillac DeVille",
  renter_name: "Riley D", city: "Boise", start_at: hoursFromNow(11 * 24), end_at: hoursFromNow(13 * 24), timezone: "America/Boise",
  currency: "USD", days: 2, subtotal: "450.00", total_amount: "450.00", deposit_amount: "500.00", addon_amount: "0",
  service_fee: "0", tax_amount: "0", refund_amount: "0", cancelled_by: "", can_pay: false, pickup: null, ...over,
});

beforeEach(() => {
  resetRouter();
  setRoute("/booking/12", { id: "12" });
});

const address = { address_line: "540 Maple Street", city: "Boise", state: "ID", postal_code: "83720", instructions: "Gate code 12" };

test("with the address shown, Next step says the address and notes are below", async () => {
  mockBooking = booking({ pickup: address });
  render(<TripScreen />);
  expect(await screen.findByText(/The pickup address and notes are below\./)).toBeTruthy();
  expect(screen.queryByText(/once it is shared/)).toBeNull();
});

test("without an address Next step keeps the shared wording", async () => {
  mockBooking = booking({ pickup: {} });
  render(<TripScreen />);
  expect(await screen.findByText(/The pickup address is below once it is shared\./)).toBeTruthy();
});

test("the pickup address reads street, city, state and postal code", async () => {
  mockBooking = booking({ pickup: address });
  render(<TripScreen />);
  expect(await screen.findByText("540 Maple Street, Boise, Idaho 83720")).toBeTruthy();
});

test("a trip waiting for the owner names the owner like a confirmed one", async () => {
  mockBooking = booking({ status: "requested" });
  render(<TripScreen />);
  expect(await screen.findByText("Owner")).toBeTruthy();
  expect(await screen.findByText("Sam")).toBeTruthy();
});

test("an owner's booking request shows the payout after commission", async () => {
  mockBooking = booking({ status: "requested", viewer_role: "owner", owner_payout_amount: "382.50" });
  render(<TripScreen />);
  expect(await screen.findByText("Your payout (after commission)")).toBeTruthy();
  expect(screen.getByText("$382.50")).toBeTruthy();
});
