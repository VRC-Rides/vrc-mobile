import { fireEvent, render, screen } from "@testing-library/react-native";
import { Linking } from "react-native";

import GuestTripScreen from "../app/trip/[token]";
import { AreaMap, areaLayout } from "@/components/AreaMap";
import { PickupCard } from "@/components/PickupCard";
import { CarCard } from "@/components/Cards";
import { documentStatusWord } from "@/lib/format";
import { filterQuery, NO_FILTERS } from "@/lib/filters";
import { nextStep, tripStages } from "@/lib/tripStages";
import { resetRouter, setRoute } from "../test-utils/routerMock";
import type { Booking, Vehicle } from "@/api/vrc";

jest.mock("@/auth/AuthContext", () => ({ useAuth: () => ({ user: null, refresh: jest.fn() }) }));
jest.mock("@/hooks/useSaved", () => ({ useSaved: () => ({ saved: false, toggle: jest.fn() }) }));
jest.mock("@/lib/tripToken", () => ({ saveTripToken: jest.fn(async () => undefined) }));
jest.mock("@stripe/stripe-react-native", () => ({
  useStripe: () => ({ initPaymentSheet: jest.fn(async () => ({})), presentPaymentSheet: jest.fn(async () => ({})) }),
}));
const mockTrip = jest.fn();
jest.mock("@/api/vrc", () => ({
  ...jest.requireActual("@/api/vrc"),
  guest: { trip: (...a: unknown[]) => mockTrip(...a) },
  bookings: { requirements: jest.fn(async () => ({ blockers: [] })) },
  inbox: { messages: jest.fn(async () => []) },
}));

const trip = (booking: Record<string, unknown> = {}, over: Record<string, unknown> = {}) => ({
  booking: {
    id: 9, status: "confirmed", vehicle_name: "1965 Ford Mustang", city: "Boise", currency: "USD", days: 2, subtotal: "600",
    total_amount: "690", deposit_amount: "500", addon_amount: "0", service_fee: "0", tax_amount: "0", timezone: "America/Boise",
    start_at: "2099-03-10T16:00:00Z", end_at: "2099-03-12T16:00:00Z", expires_at: null, awaiting: [], instant_book: false,
    can_pay: false, refund_amount: "0", cancelled_by: "", pickup: null, ...booking,
  },
  payment: null, license_status: "verified", insurance_status: "verified", conversation_id: null, can_cancel: true,
  can_add_password: false, link_proven: true, qa_tools: false, email_hint: "", ...over,
});

beforeEach(() => {
  resetRouter();
  setRoute("/trip/tok", { token: "tok" });
  mockTrip.mockReset();
});

describe("guest trip", () => {
  test("a document the server calls verified reads Approved", async () => {
    mockTrip.mockResolvedValue(trip());
    render(<GuestTripScreen />);
    await screen.findByText("Documents");
    expect(screen.getAllByText("Approved").length).toBe(2);
    expect(screen.queryByText("verified")).toBeNull();
    expect(documentStatusWord("verified")).toBe("Approved");
    expect(documentStatusWord("pending")).toBe("Being checked");
  });

  test("the pickup address, a maps link, notes and the owner's contact show only when the trip carries them", async () => {
    mockTrip.mockResolvedValue(trip({ pickup: { address: "12 Main St, Boise, ID", map_url: "https://maps.example/x", notes: "Gate code 4411", owner_name: "Sam", owner_phone: "+12085550100" } }));
    const open = jest.spyOn(Linking, "openURL").mockImplementation(async () => undefined);
    render(<GuestTripScreen />);
    expect(await screen.findByText("12 Main St, Boise, ID")).toBeTruthy();
    expect(screen.getByText("Gate code 4411")).toBeTruthy();
    expect(screen.getByText("Owner: Sam")).toBeTruthy();
    fireEvent.press(screen.getByRole("button", { name: "Open in maps" }));
    expect(open).toHaveBeenCalledWith("https://maps.example/x");
    fireEvent.press(screen.getByRole("button", { name: "Call +12085550100" }));
    expect(open).toHaveBeenCalledWith("tel:+12085550100");
  });

  test("no pickup block while the server sends none", async () => {
    mockTrip.mockResolvedValue(trip({ status: "held", pickup: null, awaiting: ["owner"] }));
    render(<GuestTripScreen />);
    await screen.findByText("Documents");
    expect(screen.queryByRole("button", { name: "Open in maps" })).toBeNull();
  });

  test("the deposit sentence from the server is shown", async () => {
    mockTrip.mockResolvedValue(trip({ deposit_text: "We hold the $500 deposit on your card 24 hours before pickup and release it after the car is returned." }));
    render(<GuestTripScreen />);
    expect(await screen.findByText(/We hold the \$500 deposit/)).toBeTruthy();
  });

  test("the guest sees the held text and the next step together, like a signed-in renter", async () => {
    mockTrip.mockResolvedValue(trip({ status: "held", awaiting: ["owner"] }));
    render(<GuestTripScreen />);
    expect(await screen.findByText("Next step")).toBeTruthy();
    expect(screen.getByText(/Card held, waiting for approval/)).toBeTruthy();
  });
});

describe("trip stages", () => {
  test("before payment the step reads Payment and is not done", () => {
    const s = tripStages({ status: "awaiting_payment", instant_book: false });
    expect(s.find((x) => x.state === "current")?.label).toBe("Payment");
    expect(s.find((x) => x.label === "Payment")?.state).not.toBe("done");
    expect(tripStages({ status: "confirmed", instant_book: false }).find((x) => x.label === "Payment")?.state).toBe("done");
  });

  test("an instant approval has no request steps, and the owner approved only when an owner did", () => {
    expect(tripStages({ status: "confirmed", instant_book: false, approved_by: "instant" }).map((x) => x.label)[0]).toBe("Payment");
    const b = (approved_by: Booking["approved_by"]) => ({ status: "awaiting_payment", can_pay: true, viewer_role: "renter", approved_by, start_at: "2099-01-01T00:00:00Z", end_at: "2099-01-02T00:00:00Z" }) as unknown as Booking;
    expect(nextStep(b("owner"), "Sam").text).toBe("The owner approved. Pay to confirm the trip.");
    expect(nextStep(b("instant"), "Sam").text).toBe("Pay to confirm the trip.");
    expect(nextStep(b(null), "Sam").text).toBe("Pay to confirm the trip.");
  });
});

describe("location", () => {
  const car = { id: 3, year: 1966, make: "Ford", model: "Mustang", name: "x", city: "Milwaukee", state: "WI", country: "US", neighborhood: "Bay View", transmission: "manual", seats: 4, currency: "USD", daily_rate: "120", images: [] } as unknown as Vehicle;

  test("cards show neighborhood, city and how far away, in the API's own words", () => {
    render(<CarCard car={{ ...car, distance_text: "12 miles from you" }} onPress={jest.fn()} />);
    expect(screen.getByText(/Bay View, Milwaukee/)).toBeTruthy();
    expect(screen.getByText("12 miles from you")).toBeTruthy();
  });

  test("a car with no distance shows only where it is", () => {
    render(<CarCard car={car} onPress={jest.fn()} />);
    expect(screen.getByText(/Bay View, Milwaukee/)).toBeTruthy();
    expect(screen.queryByText(/from you/)).toBeNull();
  });

  test("nearest sorts by distance; a remembered place only adds distances and never narrows the list", () => {
    const q = filterQuery({ ...NO_FILTERS, sort: "nearest" }, "53207");
    expect(q.ordering).toBe("nearest");
    expect(q.sort).toBeUndefined();
    // Sent as from_near: the API gives distances from it without filtering (near would narrow to a radius).
    expect(q.from_near).toBe("53207");
    expect(q.near).toBeUndefined();
    expect(q.radius_km).toBeUndefined();
    // A searched place wins and keeps its radius.
    const typed = filterQuery({ ...NO_FILTERS, city: "Boise, ID" }, "53207");
    expect(typed.near).toBe("Boise, ID");
    expect(typed.radius_km).toBeDefined();
    // Nothing remembered, nothing sent.
    expect(filterQuery(NO_FILTERS).near).toBeUndefined();
    expect(filterQuery({ ...NO_FILTERS, mode: "buy", sort: "nearest" }).ordering).toBeUndefined();
  });

  test("the map is an area circle with the privacy words, never a pin, and shows no address", () => {
    render(<AreaMap area={{ lat: 43.01, lng: -87.9, radius_m: 1500, exact: false }} address={null} />);
    expect(screen.getByText("Exact address after your booking is confirmed.")).toBeTruthy();
    expect(screen.getByLabelText("Map of the area the car is in")).toBeTruthy();
  });

  test("when the owner shows a business address the map is a point and the address is written", () => {
    render(<AreaMap area={{ lat: 43.01, lng: -87.9, radius_m: 0, exact: true }} address="123 Main St, Milwaukee, WI" />);
    expect(screen.getByText("123 Main St, Milwaukee, WI")).toBeTruthy();
    expect(screen.queryByText("Exact address after your booking is confirmed.")).toBeNull();
  });

  test("the circle is drawn to scale for any map width and covers the area", () => {
    for (const w of [240, 330, 600, 900]) {
      const m = areaLayout({ lat: 43.01, lng: -87.9, radius_m: 1500, exact: false }, w);
      expect(m.circle).toBeGreaterThan(0);
      expect(m.circle).toBeLessThanOrEqual(w * 0.7);
      expect(m.tiles.length).toBe(9);
      // The middle tile always lies under the middle of the map.
      const mid = m.tiles.find((t) => t.left <= w / 2 && w / 2 <= t.left + m.tile && t.top <= m.height / 2 && m.height / 2 <= t.top + m.tile);
      expect(mid).toBeTruthy();
    }
  });
});

describe("pickup card", () => {
  test("with no address it says whose job it is", () => {
    render(<PickupCard pickup={{}} role="renter" />);
    expect(screen.getByText("The owner has not added the pickup address yet. Message them.")).toBeTruthy();
  });
});
