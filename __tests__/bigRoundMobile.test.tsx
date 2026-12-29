import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { Alert } from "react-native";

import EarningsScreen from "../app/earnings";
import { OfferCard } from "@/components/OfferCard";
import { ReviewPanel } from "@/components/TripActions";
import { TodoList } from "@/components/TodoList";
import { payoutWords } from "@/lib/earnings";
import { memberMenu } from "@/lib/memberMenu";
import { isSuspendedRefusal } from "@/lib/suspension";
import { tradeBlockFor } from "@/lib/tradeBlock";
import { nextTrips } from "@/lib/tripStages";
import { resetRouter, router } from "../test-utils/routerMock";

jest.mock("@/auth/AuthContext", () => ({ useAuth: () => ({ user: { id: 1 } }) }));
const mockEarnings = jest.fn();
const mockReview = jest.fn();
const mockRespond = jest.fn();
jest.mock("@/api/vrc", () => ({
  ...jest.requireActual("@/api/vrc"),
  payments: { earnings: (...a: unknown[]) => mockEarnings(...a) },
  bookings: { reviews: async () => [], review: (...a: unknown[]) => mockReview(...a) },
  market: { get: async () => ({ asking_price: "99999.00", images: [] }), respond: (...a: unknown[]) => mockRespond(...a) },
}));

beforeEach(() => {
  resetRouter();
  [mockEarnings, mockReview, mockRespond].forEach((m) => m.mockReset());
  jest.spyOn(Alert, "alert").mockImplementation(() => undefined);
});
afterEach(() => jest.restoreAllMocks());

const labels = (m: ReturnType<typeof memberMenu>): string[] => m.groups.flatMap((g) => g.items.map((i) => i.label));

describe("menus", () => {
  test("a renter with no cars", () => {
    const m = memberMenu({ isOwner: false, hasTrips: false, hasListings: false });
    expect(labels(m)).toEqual(["Trips", "Messages", "Saved", "Driver's license", "Settings"]);
    expect(m.cta?.label).toBe("Rent out or sell your car");
  });
  test("an owner", () => {
    const m = memberMenu({ isOwner: true, hasTrips: false, hasListings: false });
    expect(labels(m)).toEqual(["Requests and bookings", "Calendar", "My cars", "Earnings", "Messages", "Settings"]);
    expect(m.cta).toBeNull();
  });
  test("someone who is both gets clear groups", () => {
    const m = memberMenu({ isOwner: true, hasTrips: true, hasListings: false });
    expect(m.groups.map((g) => g.title)).toEqual(["Renting", "Hosting", "Account"]);
  });
  test("an admin has only settings", () => {
    expect(labels(memberMenu({ isAdmin: true, isOwner: false, hasTrips: false, hasListings: false }))).toEqual(["Settings"]);
  });
});

describe("earnings", () => {
  const pay = (over: Record<string, unknown>) => ({
    id: 1, booking: 3, amount: "300.00", currency: "USD", status: "succeeded", vehicle_name: "1977 Bronco",
    trip_start: "2031-03-10T16:00:00Z", trip_end: "2031-03-12T16:00:00Z",
    payout: { state: "upcoming", amount: "255.00", text: "Sent after the trip ends", charged: "300.00" }, ...over,
  });

  test("each state reads in words, and a released hold is never shown as a charge", () => {
    expect(payoutWords(pay({}) as never).state).toBe("Upcoming");
    expect(payoutWords(pay({ payout: { state: "on_hold", amount: "255.00", text: "On hold: Payment disputed", charged: "300.00" } }) as never).state).toBe("On hold");
    expect(payoutWords(pay({ payout: { state: "paid", amount: "255.00", text: "Paid", charged: "300.00" } }) as never).amount).toBe("$255");
    const released = payoutWords(pay({ status: "canceled", payout: { state: "none", amount: "0.00", text: "No payout. No charge: the card hold was released.", charged: "0.00" } }) as never);
    expect(released.amount).toBe("No payout");
    expect(released.charged).toBe("");
    const stillSaysCharged = payoutWords(pay({ status: "canceled", payout: { state: "none", amount: "0.00", text: "x", charged: "300.00" } }) as never);
    expect(stillSaysCharged.charged).toBe("");
  });

  test("the screen shows totals, each payment, and filters by state", async () => {
    mockEarnings.mockResolvedValue({
      totals: { upcoming: "255.00", on_hold: "100.00", paid: "800.00" },
      results: [
        pay({}),
        pay({ id: 2, status: "canceled", vehicle_name: "1979 Cougar", payout: { state: "none", amount: "0.00", text: "No payout. No charge: the card hold was released.", charged: "0.00" } }),
      ],
    });
    render(<EarningsScreen />);
    expect(await screen.findByText("1977 Bronco")).toBeTruthy();
    expect(screen.getByText("$800")).toBeTruthy();
    expect(screen.getByText("$100")).toBeTruthy();
    expect(screen.getAllByText("No payout").length).toBeGreaterThan(0);
    expect(screen.getByText("No payout. No charge: the card hold was released.")).toBeTruthy();
    expect(screen.getByText("Renter charged $300")).toBeTruthy();
    expect(screen.getAllByText(/Renter charged/)).toHaveLength(1);
    fireEvent.press(screen.getByRole("button", { name: "On hold" }));
    await waitFor(() => expect(mockEarnings).toHaveBeenLastCalledWith("on_hold"));
    expect(mockEarnings).toHaveBeenCalledWith(undefined);
  });
});

describe("suspended members and admins", () => {
  test("a 403 that says suspended is recognized, and then Book, List and Offer are hidden", () => {
    expect(isSuspendedRefusal(403, "Your account is suspended. You can still see your trips.")).toBe(true);
    expect(isSuspendedRefusal(403, "Not allowed.")).toBe(false);
    expect(isSuspendedRefusal(400, "suspended")).toBe(false);
    expect(tradeBlockFor(false, "Your account is suspended.")).toEqual({ kind: "suspended", text: "Your account is suspended." });
    expect(tradeBlockFor(false, null)).toBeNull();
  });
  test("an admin is always blocked, with the API's wording", () => {
    expect(tradeBlockFor(true, null)).toEqual({ kind: "admin", text: "Admin accounts cannot rent, list, buy or sell. Use a member account for that." });
  });
});

describe("needs you now and next trips", () => {
  test("the new kinds each have a button to their screen", () => {
    const items = [
      { kind: "difference_to_accept", count: 1, label: "The readings differ: Ford", app_path: "/booking/4" },
      { kind: "deposit_card_needed", count: 1, label: "Add another card for the deposit: Ford", app_path: "/booking/4" },
      { kind: "claim_to_answer", count: 1, label: "Answer the damage claim: Ford", app_path: "/booking/4" },
      { kind: "check_in_needed", count: 1, label: "Record or confirm the pickup: Ford", app_path: "/booking/4" },
      { kind: "check_out_needed", count: 1, label: "Record or confirm the return: Ford", app_path: "/booking/4" },
    ];
    render(<TodoList items={items} />);
    fireEvent.press(screen.getByRole("button", { name: "Add card: Add another card for the deposit: Ford" }));
    expect(router.push).toHaveBeenCalledWith("/booking/4");
    expect(screen.getByRole("button", { name: /^Review:/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /^Check in:/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /^Check out:/ })).toBeTruthy();
  });

  test("next trips never include finished, canceled, declined or expired ones", () => {
    const at = (status: string, day: number) => ({ status: status as never, start_at: `2031-03-${10 + day}T10:00:00Z` });
    const list = nextTrips([at("completed", 0), at("confirmed", 3), at("cancelled", 1), at("declined", 2), at("expired", 2), at("requested", 1)]);
    expect(list.map((b) => b.status)).toEqual(["requested", "confirmed"]);
  });
});

describe("reviews", () => {
  test("no star is chosen to begin with, and a review needs one", async () => {
    mockReview.mockResolvedValue({});
    render(<ReviewPanel b={{ id: 12, status: "completed", viewer_role: "renter" } as never} />);
    const stars = await screen.findAllByRole("radio");
    expect(stars).toHaveLength(5);
    for (const s of stars) expect(s.props.accessibilityState.checked).toBe(false);
    fireEvent.press(screen.getByRole("button", { name: "Post review" }));
    expect(await screen.findByText("Choose a rating from 1 to 5 stars.")).toBeTruthy();
    expect(mockReview).not.toHaveBeenCalled();
    fireEvent.press(screen.getByRole("radio", { name: "4 stars" }));
    fireEvent.press(screen.getByRole("button", { name: "Post review" }));
    await waitFor(() => expect(mockReview).toHaveBeenCalledWith(12, 4, ""));
  });
});

describe("sale offers", () => {
  const offer = (over: Record<string, unknown> = {}) =>
    ({
      id: 5, listing: 31, listing_title: "1964 Ford Falcon", listing_status: "active", made_by: "buyer", amount: "14200", currency: "USD",
      message: "", status: "pending", expires_at: "2099-01-01T00:00:00Z", viewer_party: "seller", can_respond: true, contacts: null,
      buyer_name: "Sam", asking_price: "14900.00", ...over,
    }) as never;

  test("the listing's asking price sits beside the offer, from the offer itself", async () => {
    render(<OfferCard o={offer()} onChange={jest.fn()} />);
    expect(await screen.findByText("Asking $14,900")).toBeTruthy();
  });

  test("accepting first says contact details are shared and the other offers close", async () => {
    render(<OfferCard o={offer()} onChange={jest.fn()} />);
    fireEvent.press(await screen.findByRole("button", { name: "Accept" }));
    const [, message] = (Alert.alert as jest.Mock).mock.calls[0] as [string, string];
    expect(message).toMatch(/shares your contact details with the buyer/);
    expect(message).toMatch(/closes the other offers/);
    expect(mockRespond).not.toHaveBeenCalled();
  });

  test("the buyer reads why an accepted deal was reopened", async () => {
    render(<OfferCard o={offer({ viewer_party: "buyer", can_respond: false, status: "cancelled", closed_reason: "The car failed inspection." })} onChange={jest.fn()} />);
    expect(await screen.findByText("The seller reopened the listing: The car failed inspection.")).toBeTruthy();
  });
});
