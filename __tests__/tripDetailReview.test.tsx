import { render, screen, waitFor } from "@testing-library/react-native";
import { StyleSheet } from "react-native";

import TripScreen from "../app/booking/[id]";
import { ChecksPanel } from "@/components/TripSteps";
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

describe("pickup only when it is open", () => {
  const steps = (open: boolean) => ({
    pickup: { renter: null, owner: null, differ: false, missing: ["renter", "owner"], open, opens_at: "x", opens_text: "Mar 9, 2031, 10:00 AM, Mountain time" },
    return: { renter: null, owner: null, differ: false, missing: [], open: false, early: false },
    photos_needed: { car: 2, odometer: 1 },
  });

  test("not open yet: no form, no button, and it says when it opens", () => {
    render(<ChecksPanel b={booking({ trip_steps: steps(false) }) as never} onDone={jest.fn()} />);
    expect(screen.getByText("Pickup check opens at Mar 9, 2031, 10:00 AM, Mountain time.")).toBeTruthy();
    expect(screen.queryByLabelText("Mileage")).toBeNull();
    expect(screen.queryByRole("button", { name: "Record the pickup" })).toBeNull();
  });

  test("once it is open the form and button are there", () => {
    render(<ChecksPanel b={booking({ trip_steps: steps(true) }) as never} onDone={jest.fn()} />);
    expect(screen.getByLabelText("Mileage")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Record the pickup" })).toBeTruthy();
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
    // Pickup is what comes next while the pickup check has not opened (it used to say "Now").
    expect(screen.getByLabelText(/Next: Pickup/)).toBeTruthy();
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
  const step = await screen.findByText("Accepted");
  const style = StyleSheet.flatten(step.props.style) as { width?: string; flexBasis?: string };
  expect(style.width ?? style.flexBasis).toBe("25%");
});
