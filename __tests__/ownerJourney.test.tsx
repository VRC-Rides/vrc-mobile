import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { Alert } from "react-native";

import BookingScreen from "../app/booking/[id]";
import OwnerCarScreen from "../app/car/[id]";
import SellScreen from "../app/(tabs)/sell";
import TripsScreen from "../app/(tabs)/trips";
import { CarForm, EMPTY_CAR } from "@/components/CarForm";
import { OfferCard } from "@/components/OfferCard";
import { EMPTY_SALE, SaleForm } from "@/components/SaleForm";
import { resetRouter, router, setRoute } from "../test-utils/routerMock";

jest.mock("@/auth/AuthContext", () => ({ useAuth: () => ({ user: { id: 1, email: "owner@example.com" } }) }));

const mockCounter = jest.fn(async () => ({ id: 2 }));
const mockRespond = jest.fn(async () => ({ id: 2 }));
const mockAccept = jest.fn(async () => ({ id: 3 }));
const mockDecline = jest.fn(async () => ({ id: 3 }));
const mockList = jest.fn();
const mockSuggest = jest.fn();
const mockPublish = jest.fn(async () => ({ id: 1 }));
const mockMarketMine = jest.fn(async () => [] as unknown[]);
const mockMyOffers = jest.fn(async () => [] as unknown[]);
const mockCarsMine = jest.fn(async () => [] as unknown[]);
let mockBooking: Record<string, unknown> = {};
let mockOwnerCar: Record<string, unknown> = {};

jest.mock("@/api/vrc", () => ({
  ...jest.requireActual("@/api/vrc"),
  market: {
    counter: (...a: unknown[]) => (mockCounter as (...x: unknown[]) => unknown)(...a),
    respond: (...a: unknown[]) => (mockRespond as (...x: unknown[]) => unknown)(...a),
    mine: () => mockMarketMine(),
    myOffers: () => mockMyOffers(),
    create: jest.fn(),
    update: jest.fn(),
  },
  cars: {
    mine: () => mockCarsMine(),
    mineOne: async () => mockOwnerCar,
    regions: async () => ({ US: [{ code: "ID", name: "Idaho" }], CA: [] }),
    create: jest.fn(),
    update: jest.fn(),
    publish: (...a: unknown[]) => (mockPublish as (...x: unknown[]) => unknown)(...a),
  },
  placesApi: { suggest: (...a: unknown[]) => (mockSuggest as (...x: unknown[]) => unknown)(...a) },
  bookings: {
    list: (...a: unknown[]) => (mockList as (...x: unknown[]) => unknown)(...a),
    get: async () => mockBooking,
    accept: (...a: unknown[]) => (mockAccept as (...x: unknown[]) => unknown)(...a),
    decline: (...a: unknown[]) => (mockDecline as (...x: unknown[]) => unknown)(...a),
    checks: async () => [],
    reviews: async () => [],
    requirements: async () => ({ blockers: [] }),
  },
  inbox: { start: jest.fn(async () => ({ id: 5 })) },
}));

/** Every visible string on screen, top to bottom, to check what comes before what. */
function screenText(): string {
  const out: string[] = [];
  const walk = (n: unknown): void => {
    if (typeof n === "string") out.push(n);
    else if (Array.isArray(n)) n.forEach(walk);
    else if (n && typeof n === "object") walk((n as { children?: unknown }).children);
  };
  walk(screen.toJSON());
  return out.join("|");
}

const offer = (over: Record<string, unknown> = {}) => ({
  id: 4,
  listing: 1,
  listing_title: "1977 Cadillac DeVille Coupe",
  listing_status: "active",
  made_by: "buyer",
  amount: "13500.00",
  currency: "USD",
  message: "",
  status: "pending",
  expires_at: "2026-12-29T16:26:09Z",
  viewer_party: "seller",
  can_respond: true,
  contacts: null,
  buyer_name: "Riley",
  ...over,
});

const booking = (over: Record<string, unknown> = {}) => ({
  id: 12,
  status: "requested",
  viewer_role: "owner",
  vehicle_name: "1977 Cadillac DeVille",
  renter_name: "Riley D",
  start_at: "2027-06-27T16:00:00Z",
  end_at: "2027-06-29T16:00:00Z",
  timezone: "America/Boise",
  currency: "USD",
  days: 2,
  subtotal: "450.00",
  total_amount: "450.00",
  deposit_amount: "500.00",
  addon_amount: "0",
  service_fee: "0",
  tax_amount: "0",
  refund_amount: "0",
  owner_payout_amount: "382.50",
  expires_at: "2026-12-27T10:22:00Z",
  can_pay: false,
  ...over,
});

beforeEach(() => {
  resetRouter();
  [mockCounter, mockRespond, mockAccept, mockDecline, mockList, mockSuggest].forEach((m) => m.mockReset());
  mockCounter.mockResolvedValue({ id: 2 });
  mockRespond.mockResolvedValue({ id: 2 });
  mockAccept.mockResolvedValue({ id: 3 });
  mockDecline.mockResolvedValue({ id: 3 });
  mockMarketMine.mockResolvedValue([]);
  mockMyOffers.mockResolvedValue([]);
  mockCarsMine.mockResolvedValue([]);
  jest.spyOn(Alert, "alert").mockImplementation(() => undefined);
});

afterEach(() => jest.restoreAllMocks());

describe("answering an offer", () => {
  test("a counter-offer needs a real amount and says so under the box, without calling the server", async () => {
    render(<OfferCard o={offer() as never} onChange={jest.fn()} />);
    for (const bad of ["", "0", "-5", "abc"]) {
      fireEvent.changeText(screen.getByLabelText("Counter-offer"), bad);
      fireEvent.press(screen.getByRole("button", { name: "Counter" }));
    }
    expect(mockCounter).not.toHaveBeenCalled();
    expect(screen.getByText("Enter an amount in dollars, like 14200.")).toBeTruthy();
  });

  test("a valid counter-offer is sent", async () => {
    const onChange = jest.fn();
    render(<OfferCard o={offer() as never} onChange={onChange} />);
    fireEvent.changeText(screen.getByLabelText("Counter-offer"), "14200");
    fireEvent.press(screen.getByRole("button", { name: "Counter" }));
    // The counter is confirmed first.
    const buttons = (Alert.alert as jest.Mock).mock.calls.at(-1)[2] as { text: string; onPress?: () => void }[];
    buttons.find((b) => b.text === "Send counter-offer")?.onPress?.();
    await waitFor(() => expect(mockCounter).toHaveBeenCalledWith(4, "14200", ""));
    await waitFor(() => expect(onChange).toHaveBeenCalled());
  });

  test("Accept asks first, because it cannot be undone", async () => {
    render(<OfferCard o={offer() as never} onChange={jest.fn()} />);
    fireEvent.press(screen.getByRole("button", { name: "Accept" }));
    expect(mockRespond).not.toHaveBeenCalled();
    const buttons = (Alert.alert as jest.Mock).mock.calls[0][2] as { text: string; onPress?: () => void }[];
    buttons.find((b) => b.text === "Accept offer")?.onPress?.();
    await waitFor(() => expect(mockRespond).toHaveBeenCalledWith(4, "accept"));
  });

  test("the seller's own pending counter is withdrawn with a name that says what it is", () => {
    render(
      <OfferCard o={offer({ made_by: "seller", can_respond: false, amount: "14200.00" }) as never} onChange={jest.fn()} />,
    );
    expect(screen.getByRole("button", { name: "Withdraw counter-offer" })).toBeTruthy();
  });
});

describe("a booking request as the owner", () => {
  beforeEach(() => {
    setRoute("/booking/12", { id: "12" });
    mockBooking = booking();
  });

  test("calls it a request that needs an answer, with no cancel box for a request not yet accepted", async () => {
    render(<BookingScreen />);
    expect(await screen.findByText("Needs your answer")).toBeTruthy();
    expect(screen.queryByText("Waiting for owner")).toBeNull();
    expect(screen.queryByText("See refund and cancel")).toBeNull();
  });

  test("messaging the renter sits with the answer buttons and appears once", async () => {
    render(<BookingScreen />);
    const decline = await screen.findByRole("button", { name: "Decline" });
    const message = screen.getByRole("button", { name: "Message the renter" });
    const text = screenText();
    expect(text.indexOf("Message the renter")).toBeGreaterThan(text.indexOf("Booking request"));
    expect(text.indexOf("Message the renter")).toBeGreaterThan(text.indexOf("Decline"));
    expect(text.split("Message the renter").length - 1).toBe(1);
    expect(decline).toBeTruthy();
    expect(message).toBeTruthy();
  });

  test("Decline and Accept both ask before they act", async () => {
    render(<BookingScreen />);
    fireEvent.press(await screen.findByRole("button", { name: "Decline" }));
    expect(mockDecline).not.toHaveBeenCalled();
    const buttons = (Alert.alert as jest.Mock).mock.calls[0][2] as { text: string; onPress?: () => void }[];
    buttons.find((b) => b.text === "Decline request")?.onPress?.();
    await waitFor(() => expect(mockDecline).toHaveBeenCalledWith(12, ""));

    fireEvent.press(screen.getByRole("button", { name: "Accept" }));
    expect(mockAccept).not.toHaveBeenCalled();
  });
});

describe("Trips for an owner", () => {
  const rowsOf = (...b: Record<string, unknown>[]) => b;

  test("requests waiting for the owner are shown first, ahead of old declined ones", async () => {
    setRoute("/trips");
    mockList.mockImplementation(async (p: { as: string }) =>
      p.as === "owner"
        ? rowsOf(
            booking({ id: 1, status: "declined", start_at: "2027-08-10T16:00:00Z", end_at: "2027-08-12T16:00:00Z" }),
            booking({ id: 2, status: "requested", start_at: "2027-06-27T16:00:00Z", end_at: "2027-06-29T16:00:00Z" }),
          )
        : [],
    );
    render(<TripsScreen />);
    fireEvent.press(await screen.findByText("Bookings of my cars"));
    const rows = await screen.findAllByRole("button", { name: /1977 Cadillac DeVille, / });
    expect(rows[0]!.props.accessibilityLabel).toContain("Jun 27, 2027");
    expect(await screen.findByText("Needs your answer")).toBeTruthy();
  });

  test("trips come as needs action, then upcoming, then past, each with the car photo", async () => {
    setRoute("/trips");
    mockList.mockImplementation(async (p: { as: string }) =>
      p.as === "renter"
        ? rowsOf(
            booking({ id: 1, viewer_role: "renter", status: "cancelled", vehicle_name: "Old Cancelled", start_at: "2027-01-10T16:00:00Z" }),
            booking({ id: 2, viewer_role: "renter", status: "confirmed", vehicle_name: "Later Trip", start_at: "2027-09-10T16:00:00Z", end_at: "2027-09-12T16:00:00Z", vehicle_image: "https://x.test/a.jpg" }),
            booking({ id: 3, viewer_role: "renter", status: "awaiting_payment", can_pay: true, vehicle_name: "Pay This", start_at: "2027-08-10T16:00:00Z", end_at: "2027-08-12T16:00:00Z" }),
            booking({ id: 4, viewer_role: "renter", status: "expired", vehicle_name: "Old Expired" }),
            booking({ id: 5, viewer_role: "renter", status: "declined", vehicle_name: "Old Declined" }),
          )
        : [],
    );
    render(<TripsScreen />);
    fireEvent.press(await screen.findByText("Renting"));
    await screen.findByText("Pay This");
    const text = screenText();
    const at = (s: string): number => text.indexOf(s);
    expect(at("Needs your action")).toBeGreaterThan(-1);
    expect(at("Needs your action")).toBeLessThan(at("Pay This"));
    expect(at("Pay This")).toBeLessThan(at("Upcoming"));
    expect(at("Upcoming")).toBeLessThan(at("Later Trip"));
    expect(at("Later Trip")).toBeLessThan(at("Past"));
    for (const past of ["Old Cancelled", "Old Expired", "Old Declined"]) { expect(at(past)).toBeGreaterThan(at("Past")); }
    expect(screen.getAllByTestId("trip-photo")).toHaveLength(1);
    expect(screen.getAllByTestId("trip-photo-empty")).toHaveLength(4);
  });

  // Deliberate behaviour change: owner work no longer shows on the Renting side (see tripsSides.test.tsx).
  test("on the Renting side the owner's waiting request is not shown; it is under Bookings of my cars", async () => {
    setRoute("/trips");
    mockList.mockImplementation(async (p: { as: string }) => (p.as === "owner" ? rowsOf(booking({ id: 2 })) : []));
    render(<TripsScreen />);
    fireEvent.press(await screen.findByText("Renting"));
    expect(await screen.findByText("No trips yet")).toBeTruthy();
    expect(screen.queryByText(/waiting for your answer/)).toBeNull();
    fireEvent.press(screen.getByText("Bookings of my cars"));
    expect(await screen.findByText(/1 request waiting for your answer/)).toBeTruthy();
    expect(await screen.findByText("Needs your answer")).toBeTruthy();
  });
});

describe("Sell tab for an owner who already has cars", () => {
  test("the two ways to list a car are at the top, not below every list", async () => {
    mockCarsMine.mockResolvedValue([{ id: 1, year: 1964, make: "Ford", model: "Falcon", daily_rate: "95", currency: "USD", is_listed: true }]);
    render(<SellScreen />);
    const rent = await screen.findByRole("button", { name: "List another car for rent" });
    const sale = screen.getByRole("button", { name: "List another car for sale" });
    const text = screenText();
    expect(text.indexOf("List another car for rent")).toBeLessThan(text.indexOf("Your cars"));
    fireEvent.press(rent);
    expect(router.push).toHaveBeenCalledWith("/car/new");
    fireEvent.press(sale);
    expect(router.push).toHaveBeenCalledWith("/sell/new");
  });
});

describe("choosing the town when listing a car", () => {
  test("typing a town offers real towns and picking one fills the city and the state", async () => {
    mockSuggest.mockResolvedValue([
      { label: "Meridian, ID", near: "Meridian, ID", country: "US", count: 0, kind: "town" },
      { label: "Meridian, MS", near: "Meridian, MS", country: "US", count: 0, kind: "town" },
      { label: "Idaho", near: "Idaho", country: "US", count: 3, kind: "state" },
    ]);
    render(<CarForm initial={EMPTY_CAR} submitLabel="Save" onSaved={jest.fn()} />);
    fireEvent.changeText(screen.getByLabelText("City"), "Meri");
    fireEvent.press(await screen.findByText("Meridian, ID"));
    expect(screen.getByLabelText("City").props.value).toBe("Meridian");
    expect(screen.getByLabelText("State (2 letters)").props.value).toBe("ID");
    expect(screen.queryByText("Meridian, MS")).toBeNull();
  });

  test("the sale form does the same", async () => {
    mockSuggest.mockResolvedValue([{ label: "Meridian, ID", near: "Meridian, ID", country: "US", count: 0, kind: "town" }]);
    render(<SaleForm initial={EMPTY_SALE} submitLabel="Save" onSaved={jest.fn()} />);
    fireEvent.changeText(screen.getByLabelText("City"), "Meri");
    fireEvent.press(await screen.findByText("Meridian, ID"));
    expect(screen.getByLabelText("City").props.value).toBe("Meridian");
    expect(screen.getByLabelText("State / province (2 letters)").props.value).toBe("ID");
  });

  test("a ZIP code in the city box finds the town too", async () => {
    mockSuggest.mockResolvedValue([{ label: "83642, Meridian, ID", near: "83642", country: "US", count: 0, kind: "postal" }]);
    render(<CarForm initial={EMPTY_CAR} submitLabel="Save" onSaved={jest.fn()} />);
    fireEvent.changeText(screen.getByLabelText("ZIP code"), "83642");
    fireEvent.press(await screen.findByText("83642, Meridian, ID"));
    expect(screen.getByLabelText("City").props.value).toBe("Meridian");
    expect(screen.getByLabelText("State (2 letters)").props.value).toBe("ID");
  });
});

describe("owner car page", () => {
  const base = { id: 1, year: 1964, make: "Ford", model: "Falcon", images: [], addons: [] };

  test("a car that is not live yet has no Pause button, only what is left to do", async () => {
    mockOwnerCar = { ...base, is_listed: false, is_active: true,
      checklist: [{ code: "photos", label: "Photos added", todo: "Add photos", done: false }] };
    setRoute("/car/1", { id: "1" });
    render(<OwnerCarScreen />);
    expect(await screen.findByText("To go live")).toBeTruthy();
    expect(screen.queryByText("Pause listing")).toBeNull();
  });

  test("a draft shows what is missing and has no on/off control and no Publish", async () => {
    mockOwnerCar = { ...base, is_listed: false, is_active: false, is_draft: true, can_publish: false,
      checklist: [{ code: "photo", label: "Photo added", todo: "Add at least one photo", done: false }] };
    setRoute("/car/1", { id: "1" });
    render(<OwnerCarScreen />);
    expect(await screen.findByText("Add at least one photo")).toBeTruthy();
    expect(screen.queryByText("Pause listing")).toBeNull();
    expect(screen.queryByText("Turn listing on")).toBeNull();
    expect(screen.queryByText("Listing switched on")).toBeNull();
    expect(screen.queryByText("Publish")).toBeNull();
  });

  test("a finished draft goes live only when Publish is pressed", async () => {
    mockPublish.mockClear();
    mockOwnerCar = { ...base, is_listed: false, is_active: false, is_draft: true, can_publish: true,
      checklist: [{ code: "photo", label: "Photo added", todo: "Add at least one photo", done: true }] };
    setRoute("/car/1", { id: "1" });
    render(<OwnerCarScreen />);
    const publish = await screen.findByText("Publish");
    expect(screen.queryByText("Turn listing on")).toBeNull();
    expect(mockPublish).not.toHaveBeenCalled();
    fireEvent.press(publish);
    await waitFor(() => expect(mockPublish).toHaveBeenCalledWith(1));
  });

  test("a live car can be paused and does not repeat the checklist", async () => {
    mockOwnerCar = { ...base, is_listed: true, is_active: true,
      checklist: [{ code: "photos", label: "Photos added", todo: "Add photos", done: true }] };
    setRoute("/car/1", { id: "1" });
    render(<OwnerCarScreen />);
    expect(await screen.findByText("Pause listing")).toBeTruthy();
    expect(screen.queryByText("Photos added")).toBeNull();
  });

  test("a paused car can be turned back on", async () => {
    mockOwnerCar = { ...base, is_listed: false, is_active: false, checklist: [] };
    setRoute("/car/1", { id: "1" });
    render(<OwnerCarScreen />);
    expect(await screen.findByText("Turn listing on")).toBeTruthy();
  });
});

describe("who drives", () => {
  test("each choice says in plain words what it means", () => {
    render(<CarForm initial={EMPTY_CAR} submitLabel="Save" onSaved={jest.fn()} />);
    fireEvent.press(screen.getByText("I drive"));
    expect(screen.getByText("You drive the renter in your car.")).toBeTruthy();
    fireEvent.press(screen.getByText("Renter drives"));
    expect(screen.getByText("The renter drives your car themselves.")).toBeTruthy();
  });
});
