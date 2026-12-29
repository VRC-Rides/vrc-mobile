import { fireEvent, render, screen, waitFor, within } from "@testing-library/react-native";
import { Alert } from "react-native";

import TripScreen from "../app/booking/[id]";
import { otherCarsFilters, outcomeText, showsDueMoney } from "@/lib/bookingWords";
import { tripStages } from "@/lib/tripStages";
import { resetRouter, router, setRoute } from "../test-utils/routerMock";

jest.mock("@/auth/AuthContext", () => ({ useAuth: () => ({ user: { id: 1 } }) }));
let mockBooking: Record<string, unknown> = {};
const mockDepositCard = jest.fn();
const mockAccept = jest.fn(async () => ({}));
jest.mock("@/api/vrc", () => ({
  ...jest.requireActual("@/api/vrc"),
  bookings: {
    get: async () => mockBooking,
    requirements: async () => ({ blockers: [] }),
    reviews: async () => [],
    accept: (...a: unknown[]) => mockAccept(...(a as [])),
    decline: jest.fn(),
    depositCard: (...a: unknown[]) => mockDepositCard(...a),
  },
  cars: { get: async () => ({ id: 7, owner: { id: 3, name: "Sam Rivera" } }) },
  inbox: { list: async () => [], start: jest.fn() },
}));

const booking = (over: Record<string, unknown> = {}) => ({
  id: 12, status: "requested", viewer_role: "renter", instant_book: false, vehicle: 7, vehicle_name: "1965 Ford Mustang",
  renter_name: "Riley D", city: "Boise", start_at: "2031-03-10T16:00:00Z", end_at: "2031-03-12T16:00:00Z",
  timezone: "America/Boise", expires_at: "2031-03-09T16:00:00Z", expires_text: "", currency: "USD", days: 2, subtotal: "600",
  total_amount: "690", deposit_amount: "300", addon_amount: "0", service_fee: "0", tax_amount: "0", refund_amount: "0",
  owner_payout_amount: "560.00", cancelled_by: "", can_pay: false, pickup: null, money_state: "due", outcome_text: "", ...over,
});

beforeEach(() => {
  resetRouter();
  setRoute("/booking/12", { id: "12" });
  [mockAccept, mockDepositCard].forEach((m) => m.mockClear());
  jest.spyOn(Alert, "alert").mockImplementation(() => undefined);
});
afterEach(() => jest.restoreAllMocks());

describe("a booking that ended says so in the API's words", () => {
  const declined = "The owner did not approve this booking. Reason: Car is in the shop. You were not charged: the hold on your card is released (your bank may take a few days to show it).";

  test("declined: the renter reads the decline reason and the released hold, with no payment line", async () => {
    mockBooking = booking({ status: "declined", outcome_text: declined, money_state: "ended" });
    render(<TripScreen />);
    expect(await screen.findByText(declined)).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Pay/ })).toBeNull();
    expect(screen.getByText("Nothing is due for this booking.")).toBeTruthy();
  });

  test("declined: the renter is offered other free cars with the same dates", async () => {
    mockBooking = booking({ status: "declined", outcome_text: declined, money_state: "ended" });
    render(<TripScreen />);
    fireEvent.press(await screen.findByRole("button", { name: "See other free cars for these dates" }));
    const [{ pathname, params }] = router.push.mock.calls[0] as [{ pathname: string; params: { f: string } }];
    expect(pathname).toBe("/search");
    expect(JSON.parse(params.f)).toEqual(expect.objectContaining({ city: "Boise", start: "2031-03-10", end: "2031-03-12" }));
  });

  test("canceled and expired show their sentence; an ended booking never shows Your payout", async () => {
    mockBooking = booking({ status: "cancelled", viewer_role: "owner", outcome_text: "This booking was canceled by the renter. No payout for this booking.", money_state: "ended" });
    render(<TripScreen />);
    expect(await screen.findByText("This booking was canceled by the renter. No payout for this booking.")).toBeTruthy();
    expect(screen.queryByText(/Your payout/)).toBeNull();
    expect(screen.queryByRole("button", { name: "See other free cars for these dates" })).toBeNull();
  });

  test("a booking that is still due shows the owner's payout", async () => {
    mockBooking = booking({ status: "confirmed", viewer_role: "owner" });
    render(<TripScreen />);
    expect(await screen.findByText("Your payout (after commission)")).toBeTruthy();
  });

  test("the pure rules", () => {
    expect(showsDueMoney({ money_state: "ended", status: "declined" })).toBe(false);
    expect(showsDueMoney({ money_state: "due", status: "confirmed" })).toBe(true);
    expect(outcomeText({ status: "declined", outcome_text: "From the API.", viewer_role: "renter" } as never)).toBe("From the API.");
    expect(otherCarsFilters({ status: "confirmed", viewer_role: "renter" } as never)).toBeNull();
    expect(otherCarsFilters({ status: "declined", viewer_role: "owner" } as never)).toBeNull();
  });
});

describe("deadlines and progress", () => {
  test("the deadline comes with its time zone from expires_text", async () => {
    mockBooking = booking({ expires_text: "Mar 9, 2031, 10:00 AM, Mountain time" });
    render(<TripScreen />);
    expect(await screen.findByText("The owner must answer by Mar 9, 2031, 10:00 AM, Mountain time")).toBeTruthy();
  });

  test("the progress says Waiting for owner while a request waits", () => {
    const current = (s: { label: string; state: string }[]) => s.find((x) => x.state === "current")?.label;
    expect(current(tripStages({ status: "requested", instant_book: false, viewer_role: "renter" }))).toBe("Waiting for owner");
    expect(current(tripStages({ status: "held", instant_book: false, viewer_role: "renter", awaiting: ["owner"] }))).toBe("Waiting for owner");
    expect(current(tripStages({ status: "held", instant_book: false, viewer_role: "renter", awaiting: ["license"] }))).toBe("Approval");
  });
});

describe("the owner answers a request", () => {
  const owner = () =>
    booking({
      viewer_role: "owner", expires_text: "Mar 9, 2031, 10:00 AM, Mountain time",
      renter_profile: { first_name: "Riley", is_guest: false, license_approved: true, past_trips: 3, rating: 4.8, reviews: 5, member_since: 2029 },
    });

  test("before answering the owner sees the renter's first name, license, past trips, rating and member since", async () => {
    mockBooking = owner();
    render(<TripScreen />);
    expect(await screen.findByTestId("renter-profile")).toBeTruthy();
    for (const line of ["Riley", "Driver's license approved", "3 past trips", "4.8 from 5 reviews", "Member since 2029"]) expect(within(screen.getByTestId("renter-profile")).getByText(line)).toBeTruthy();
  });

  test("accepting says the card is charged now if the documents are approved", async () => {
    mockBooking = owner();
    render(<TripScreen />);
    expect(await screen.findAllByText("Accepting charges the renter's card now if their documents are approved.")).not.toHaveLength(0);
    fireEvent.press(screen.getByRole("button", { name: "Accept" }));
    expect((Alert.alert as jest.Mock).mock.calls[0][1]).toContain("Accepting charges the renter's card now if their documents are approved.");
  });
});

describe("the deposit", () => {
  const failed = {
    status: "confirmed", deposit_state: "failed", test_payments: true, start_at: "2031-03-10T16:00:00Z",
    deposit_text: "We could not hold the $300 deposit on your card. Add another card before pickup: the trip cannot start without the deposit hold.",
  };

  test("the renter reads deposit_text and adds another card with the test outcome when the server takes test cards", async () => {
    mockBooking = booking(failed);
    mockDepositCard.mockResolvedValueOnce({ deposit_status: "failed" }).mockResolvedValue({ deposit_status: "authorized" });
    render(<TripScreen />);
    expect(await screen.findByText(failed.deposit_text)).toBeTruthy();
    fireEvent.press(screen.getByRole("button", { name: "Add another card" }));
    fireEvent.press(screen.getByRole("button", { name: "Decline (test)" }));
    await waitFor(() => expect(mockDepositCard).toHaveBeenCalledWith(12, { test_outcome: "decline" }));
    fireEvent.press(screen.getByRole("button", { name: "Hold deposit (test)" }));
    await waitFor(() => expect(mockDepositCard).toHaveBeenCalledWith(12, { test_outcome: "approve" }));
  });

  test("the owner is told not to hand over the car yet", async () => {
    mockBooking = booking({ ...failed, viewer_role: "owner", deposit_missing_at_pickup: true });
    render(<TripScreen />);
    expect(await screen.findByText(/Do not hand over the car yet/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Add another card" })).toBeNull();
  });
});
