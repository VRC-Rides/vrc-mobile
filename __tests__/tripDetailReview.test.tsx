import { render, screen, waitFor } from "@testing-library/react-native";
import { StyleSheet } from "react-native";

import TripScreen from "../app/booking/[id]";
import { ChecksPanel } from "@/components/TripActions";
import { tripStages } from "@/lib/tripStages";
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
  inbox: { list: async () => [], start: jest.fn() },
}));

// At normal text size; the one-line-per-step layout for large text is tested in bigWords.test.tsx.
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: 411, height: 900, scale: 2.6, fontScale: 1 }),
}));

const hoursFromNow = (h: number): string => new Date(Date.now() + h * 3600 * 1000).toISOString();
const booking = (over: Record<string, unknown> = {}) => ({
  id: 12, status: "confirmed", viewer_role: "renter", instant_book: false, vehicle_name: "1977 Cadillac DeVille",
  renter_name: "Riley D", city: "Boise", start_at: hoursFromNow(11 * 24), end_at: hoursFromNow(13 * 24), timezone: "America/Boise",
  currency: "USD", days: 2, subtotal: "450.00", total_amount: "450.00", deposit_amount: "500.00", addon_amount: "0",
  service_fee: "0", tax_amount: "0", refund_amount: "0", cancelled_by: "", can_pay: false, pickup: null, ...over,
});

beforeEach(() => {
  resetRouter();
  setRoute("/booking/12", { id: "12" });
});

describe("check-in only when it is open", () => {
  test("11 days out: no form, no button, and it says when it opens", async () => {
    render(<ChecksPanel b={booking() as never} onDone={jest.fn()} />);
    await screen.findByText(/Check-in opens/);
    expect(screen.getByText(/24 hours before pickup/)).toBeTruthy();
    expect(screen.queryByLabelText("Odometer reading")).toBeNull();
    expect(screen.queryByRole("button", { name: "Check in" })).toBeNull();
  });

  test("within 24 hours of pickup the form and button are there", async () => {
    render(<ChecksPanel b={booking({ start_at: hoursFromNow(5) }) as never} onDone={jest.fn()} />);
    expect(await screen.findByLabelText("Odometer reading")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Check in" })).toBeTruthy();
  });
});

describe("pickup address on a confirmed trip", () => {
  test("renter with no address is told to message the owner", async () => {
    mockBooking = booking({ pickup: {} });
    render(<TripScreen />);
    expect(await screen.findByText("The owner has not added the pickup address yet. Message them.")).toBeTruthy();
  });

  test("renter with an address sees the address block", async () => {
    mockBooking = booking({ pickup: { address_line: "12 Main St", postal_code: "83702" } });
    render(<TripScreen />);
    expect(await screen.findByText(/12 Main St/)).toBeTruthy();
    expect(screen.queryByText(/has not added the pickup address/)).toBeNull();
  });

  test("owner is told to add it on the car's page", async () => {
    mockBooking = booking({ viewer_role: "owner", pickup: {} });
    render(<TripScreen />);
    await waitFor(() => expect(screen.getByText(/You have not added a pickup address to this car/)).toBeTruthy());
  });
});

describe("trip steps use the badge and website words", () => {
  test("a confirmed trip that has not started is at Pickup, Payment is done", () => {
    const s = tripStages({ status: "confirmed", instant_book: false });
    expect(s.find((x) => x.state === "current")?.label).toBe("Pickup");
    expect(s.find((x) => x.label === "Payment")?.state).toBe("done");
  });

  test("the steps and the badge never disagree on screen", async () => {
    mockBooking = booking();
    render(<TripScreen />);
    await screen.findByText("Confirmed");
    expect(screen.getByLabelText(/Now: Pickup/)).toBeTruthy();
  });
});

test("pickup instructions from the API (field name instructions) are shown", async () => {
  mockBooking = booking({ pickup: { address_line: "12 Main St", postal_code: "83702", instructions: "Gate code 4411" } });
  render(<TripScreen />);
  expect(await screen.findByText("Gate code 4411")).toBeTruthy();
});

test("the steps wrap in even columns, not one word alone on a line", async () => {
  mockBooking = booking({ status: "requested" });
  render(<TripScreen />);
  const step = await screen.findByText("Requested");
  const style = StyleSheet.flatten(step.props.style) as { width?: string; flexBasis?: string };
  expect(style.width ?? style.flexBasis).toBe("25%");
});
