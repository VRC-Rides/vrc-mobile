import type { Booking } from "@/api/vrc";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { Alert } from "react-native";

import NewCarScreen from "../app/car/new";
import TripScreen from "../app/booking/[id]";
import AccountTab from "../app/(tabs)/account";
import { CarForm, EMPTY_CAR, validateDraft } from "@/components/CarForm";
import { CarPreview } from "@/components/CarPreview";
import { OwnerCalendar } from "@/components/OwnerCalendar";
import { PhotoManager } from "@/components/PhotoManager";
import { TodoList, visibleTodo } from "@/components/TodoList";
import { dayMap, kindsPresent, monthGrid } from "@/lib/ownerCalendar";
import { liveFirst, nextStep, tripStages } from "@/lib/tripStages";
import { resetRouter, router, setRoute } from "../test-utils/routerMock";

jest.mock("@/auth/AuthContext", () => ({
  useAuth: () => ({ user: { id: 1, email: "owner@example.com", first_name: "Sam", last_name: "O" }, logout: jest.fn() }),
}));

const mockCreate = jest.fn();
const mockReorder = jest.fn();
const mockTodo = jest.fn();
const mockOwnerCal = jest.fn();
const mockInboxList = jest.fn();
let mockBooking: Record<string, unknown> = {};

jest.mock("@/api/vrc", () => ({
  ...jest.requireActual("@/api/vrc"),
  me: { todo: (...a: unknown[]) => mockTodo(...a) },
  cars: {
    create: (...a: unknown[]) => mockCreate(...a),
    update: jest.fn(),
    regions: async () => ({ US: [{ code: "ID", name: "Idaho" }], CA: [] }),
    ownerCalendar: (...a: unknown[]) => mockOwnerCal(...a),
    reorderImages: (...a: unknown[]) => mockReorder(...a),
    addBlockedDate: jest.fn(),
    removeBlockedDate: jest.fn(),
  },
  placesApi: { suggest: async () => [] },
  identity: { myLicence: async () => null, myVerification: async () => null },
  bookings: {
    get: async () => mockBooking,
    requirements: async () => ({ blockers: [] }),
    checks: async () => [],
    reviews: async () => [],
  },
  inbox: { list: (...a: unknown[]) => mockInboxList(...a), start: jest.fn() },
}));

function text(): string {
  const out: string[] = [];
  const walk = (n: unknown): void => {
    if (typeof n === "string") out.push(n);
    else if (Array.isArray(n)) n.forEach(walk);
    else if (n && typeof n === "object") walk((n as { children?: unknown }).children);
  };
  walk(screen.toJSON());
  return out.join("|");
}

const booking = (over: Record<string, unknown> = {}) => ({
  id: 12,
  status: "confirmed",
  viewer_role: "renter",
  instant_book: false,
  vehicle_name: "1977 Cadillac DeVille",
  renter_name: "Riley D",
  city: "Boise",
  start_at: "2099-06-27T16:00:00Z",
  end_at: "2099-06-29T16:00:00Z",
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
  cancelled_by: "",
  can_pay: false,
  pickup: null,
  ...over,
});

beforeEach(() => {
  resetRouter();
  [mockCreate, mockReorder, mockTodo, mockOwnerCal, mockInboxList].forEach((m) => m.mockReset());
  mockTodo.mockResolvedValue({ items: [] });
  mockInboxList.mockResolvedValue([]);
  jest.spyOn(Alert, "alert").mockImplementation(() => undefined);
});
afterEach(() => jest.restoreAllMocks());

const items = [
  { kind: "booking_request", count: 2, label: "2 booking requests to answer", app_path: "/(tabs)/trips" },
  { kind: "review_to_write", count: 0, label: "0 reviews", app_path: "/booking/3" },
  { kind: "payment_due", count: 1, label: "Pay for your Ford trip", app_path: "/booking/41" },
];

describe("what needs me now", () => {
  test("rows with a zero count are not shown", () => {
    expect(visibleTodo(items).map((i) => i.kind)).toEqual(["booking_request", "payment_due"]);
    expect(visibleTodo(items, ["payment_due"]).length).toBe(1);
  });

  test("each row has a button to its screen; nothing at all when empty", () => {
    const { rerender } = render(<TodoList items={items} />);
    expect(screen.queryByText("0 reviews")).toBeNull();
    fireEvent.press(screen.getByRole("button", { name: "Pay: Pay for your Ford trip" }));
    expect(router.push).toHaveBeenCalledWith("/booking/41");
    rerender(<TodoList items={[]} />);
    expect(screen.queryByText("Needs you now")).toBeNull();
  });

  test("the account overview shows the list on top, or says nothing needs you", async () => {
    mockTodo.mockResolvedValue({ items });
    const first = render(<AccountTab />);
    await waitFor(() => expect(screen.getByText("2 booking requests to answer")).toBeTruthy());
    expect(text().indexOf("Needs you now")).toBeLessThan(text().indexOf("Trips"));
    first.unmount();
    mockTodo.mockResolvedValue({ items: [] });
    render(<AccountTab />);
    await waitFor(() => expect(screen.getByText(/Nothing needs you right now/)).toBeTruthy());
  });
});

describe("trip stages", () => {
  const at = (status: string, extra: Record<string, unknown> = {}) =>
    tripStages({ status, instant_book: false, start_at: "2099-01-01T00:00:00Z", ...extra } as never);
  const current = (s: { label: string; state: string }[]) => s.find((x) => x.state === "current")?.label;

  test("each status lands on its step", () => {
    expect(current(at("requested"))).toBe("Waiting for owner");
    expect(current(at("awaiting_payment"))).toBe("Payment");
    // Deliberate wording change: a confirmed trip is at Pickup (Payment is done), as the badge and the website say.
    expect(current(at("confirmed"))).toBe("Pickup");
    expect(current(at("confirmed", { start_at: "2000-01-01T00:00:00Z" }))).toBe("Pickup");
    expect(current(at("in_progress"))).toBe("On trip");
    expect(at("completed").every((s) => s.state === "done")).toBe(true);
    expect(at("cancelled")).toEqual([]);
  });

  test("an instant booking has no request steps", () => {
    const s = at("confirmed", { instant_book: true });
    expect(s.map((x) => x.label)).toEqual(["Payment", "Pickup", "On trip", "Returned", "Closed"]);
    expect(current(s)).toBe("Pickup");
    expect(s[0]?.state).toBe("done");
  });

  test("without a first name the next step says 'the owner' in lower case mid-sentence", () => {
    expect(nextStep(booking({ status: "requested" }) as never, "").text).toBe("Waiting for the owner to answer. You pay only after they accept.");
    expect(nextStep(booking({ status: "awaiting_payment", viewer_role: "owner" }) as never, "").text).toBe("Waiting for the renter to pay. Nothing to do yet.");
    expect(nextStep(booking({ status: "requested", viewer_role: "owner" }) as never, "").text).toBe("Answer this request. The renter is waiting.");
  });

  test("the next step differs for owner and renter", () => {
    const o = nextStep(booking({ status: "requested", viewer_role: "owner" }) as never, "Riley");
    expect(o).toEqual({ text: "Answer this request. Riley is waiting.", kind: "answer" });
    expect(nextStep(booking({ status: "awaiting_payment", can_pay: true }) as never, "Sam").kind).toBe("pay");
    expect(nextStep(booking({ status: "awaiting_payment", viewer_role: "owner" }) as never, "Riley").text).toMatch(/Waiting for Riley to pay/);
  });

  test("the trip page shows steps, the other person, price and the latest message", async () => {
    setRoute("/booking/12", { id: "12" });
    mockBooking = booking({ status: "awaiting_payment", can_pay: true });
    mockInboxList.mockResolvedValue([
      { id: 9, subject: { type: "booking", id: 12, title: "x" }, other_party: { id: 2, first_name: "Sam" }, unread_count: 1, last_message: "See you at 10" },
    ]);
    render(<TripScreen />);
    await waitFor(() => expect(screen.getByText("See you at 10")).toBeTruthy());
    const t = text();
    expect(t).toContain("Requested (done)");
    expect(t).toContain("Accepted (done)");
    expect(t).not.toContain("Payment (done)");
    expect(t).toContain("Pay to confirm the trip.");
    expect(t).toContain("Owner|Sam");
    expect(t).toContain("Total|$450");
    fireEvent.press(screen.getByRole("button", { name: "Open conversation (1 new)" }));
    expect(router.push).toHaveBeenCalledWith({ pathname: "/messages/[id]", params: { id: "9" } });
  });

  test("a canceled trip says who canceled, with no steps", async () => {
    setRoute("/booking/12", { id: "12" });
    mockBooking = booking({ status: "cancelled", cancelled_by: "owner" });
    render(<TripScreen />);
    await waitFor(() => expect(screen.getByText(/^The owner canceled this trip\./)).toBeTruthy());
    expect(text()).not.toContain("Requested");
  });
});

describe("drafts", () => {
  test("a draft needs only year, make, model and plate", () => {
    expect(Object.keys(validateDraft(EMPTY_CAR))).toEqual(["year", "make", "model", "registration_number"]);
    expect(validateDraft({ ...EMPTY_CAR, year: "1966", make: "Ford", model: "Falcon", registration_number: "ABC1" })).toEqual({});
  });

  test("Save and finish later keeps the partial car, sending only what is filled in", async () => {
    mockCreate.mockResolvedValue({ id: 5 });
    render(<NewCarScreen />);
    fireEvent.changeText(screen.getByLabelText("Year"), "1966");
    fireEvent.changeText(screen.getByLabelText("Make"), "Ford");
    fireEvent.changeText(screen.getByLabelText("Model"), "Falcon");
    fireEvent.changeText(screen.getByLabelText("License plate"), "FAL 66");
    fireEvent.press(screen.getByRole("button", { name: "Save and finish later" }));
    await waitFor(() => expect(mockCreate).toHaveBeenCalled());
    const body = mockCreate.mock.calls[0][0];
    expect(body).toMatchObject({ year: 1966, make: "Ford", model: "Falcon", registration_number: "FAL 66" });
    expect(body).not.toHaveProperty("daily_rate");
    expect(body).not.toHaveProperty("transmission");
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/(tabs)/sell"));
  });

  test("an empty draft shows the errors on the fields instead of saving", async () => {
    render(<CarForm initial={EMPTY_CAR} submitLabel="Save" draftLabel="Later" onSaved={jest.fn()} />);
    fireEvent.press(screen.getByRole("button", { name: "Later" }));
    await waitFor(() => expect(screen.getByText("Enter the make.")).toBeTruthy());
    expect(mockCreate).not.toHaveBeenCalled();
  });

  test("the preview says exactly what is missing", () => {
    const car = {
      id: 1, year: 1966, make: "Ford", model: "Falcon", city: "Boise", state: "ID", images: [], daily_rate: null, currency: "USD",
      is_listed: false, distance_unit: "mi", description: "",
      checklist: [{ code: "photos", label: "3 photos", done: false, todo: "Add 2 more photos" }, { code: "price", label: "Price", done: false, todo: "Set a daily price" }],
    };
    render(<CarPreview car={car as never} />);
    expect(text()).toContain("Still missing: |Add 2 more photos; Set a daily price|.");
    expect(text()).toContain("No price yet");
  });
});

describe("photo order", () => {
  const photos = [{ id: 12, url: "/a.jpg" }, { id: 9, url: "/b.jpg" }, { id: 15, url: "/c.jpg" }];
  test("Earlier and Later send the new order, cover first", async () => {
    mockReorder.mockResolvedValue([]);
    const onChange = jest.fn();
    render(<PhotoManager photos={photos} upload={jest.fn()} remove={jest.fn()} reorder={mockReorder} onChange={onChange} />);
    expect(screen.getByText("Cover photo")).toBeTruthy();
    fireEvent.press(screen.getByRole("button", { name: "Move photo 3 earlier" }));
    await waitFor(() => expect(mockReorder).toHaveBeenCalledWith([12, 15, 9]));
    expect(onChange).toHaveBeenCalled();
    // the move buttons stay off until the first save has finished
    await waitFor(() => expect(screen.getByRole("button", { name: "Move photo 1 later" }).props.accessibilityState?.disabled).toBeFalsy());
    fireEvent.press(screen.getByRole("button", { name: "Move photo 1 later" }));
    await waitFor(() => expect(mockReorder).toHaveBeenLastCalledWith([9, 12, 15]));
  });
  test("the first photo has no Earlier and the last no Later", () => {
    render(<PhotoManager photos={photos} upload={jest.fn()} remove={jest.fn()} reorder={mockReorder} onChange={jest.fn()} />);
    expect(screen.queryByRole("button", { name: "Move photo 1 earlier" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Move photo 3 later" })).toBeNull();
  });
});

describe("owner calendar", () => {
  const entries = [
    { vehicle_id: 3, kind: "booking", start_date: "2027-01-04", end_date: "2027-01-06", status: "confirmed", booking_id: 41, renter_first_name: "Riley" },
    { vehicle_id: 3, kind: "blocked", start_date: "2027-01-10", end_date: "2027-01-11", block_id: 7 },
    { vehicle_id: 4, kind: "blocked", start_date: "2027-01-20", end_date: "2027-01-20", block_id: 8 },
  ] as never[];

  test("days, key kinds and month grid", () => {
    const days = dayMap(entries, 3);
    expect(Object.keys(days)).toEqual(["2027-01-04", "2027-01-05", "2027-01-06", "2027-01-10", "2027-01-11"]);
    expect(kindsPresent(entries, 4)).toEqual(["blocked"]);
    expect(kindsPresent(entries, 9)).toEqual([]);
    const g = monthGrid(2027, 0);
    expect([g.first, g.last, g.cells.filter((c) => c === null).length]).toEqual(["2027-01-01", "2027-01-31", 5]);
  });

  test("an empty month points to the next booking and can jump to it", async () => {
    jest.useFakeTimers({ now: new Date("2027-01-15T12:00:00Z"), doNotFake: ["nextTick", "setImmediate", "queueMicrotask"] });
    const car = { id: 3, name: "1977 Chevrolet Caprice", timezone: "America/Boise" };
    const march = { kind: "booking", vehicle_id: 3, booking_id: 50, start_date: "2027-03-04", end_date: "2027-03-06", status: "confirmed", renter_first_name: "Riley" };
    mockOwnerCal.mockImplementation(async (start: string) => ({ cars: [car], entries: start === "2027-01-01" ? [] : [march] }));
    render(<OwnerCalendar carId={3} />);
    expect(await screen.findByText(/Next booking: Mar 4, 2027/)).toBeTruthy();
    expect(mockOwnerCal).toHaveBeenCalledWith("2027-02-01", "2027-07-30");
    fireEvent.press(screen.getByRole("button", { name: "Go to that month" }));
    await waitFor(() => expect(mockOwnerCal).toHaveBeenCalledWith("2027-03-01", "2027-03-31"));
    await act(async () => { jest.useRealTimers(); });
  });

  test("past days are pale and the month arrows are icons, not text", async () => {
    jest.useFakeTimers({ now: new Date("2027-01-15T12:00:00Z"), doNotFake: ["nextTick", "setImmediate", "queueMicrotask"] });
    mockOwnerCal.mockResolvedValue({ cars: [{ id: 3, name: "1977 Chevrolet Caprice", timezone: "America/Boise" }], entries: [] });
    render(<OwnerCalendar carId={3} />);
    const past = await screen.findByLabelText("2027-01-10, past");
    const colorOf = (node: { props: { style?: unknown } }): unknown =>
      ([] as { color?: string }[]).concat(node.props.style as never).flat(3).reduce((c, s) => (s?.color ? s.color : c), undefined as unknown);
    expect(colorOf(screen.getByText("10"))).toBe("#B9B2AD");
    expect(screen.getByLabelText("2027-01-20")).toBeTruthy();
    expect(colorOf(screen.getByText("20"))).not.toBe("#B9B2AD");
    expect(past).toBeTruthy();
    expect(screen.queryByText("<")).toBeNull();
    expect(screen.queryByText(">")).toBeNull();
    expect(screen.UNSAFE_getAllByProps({ name: "chevron-back-outline" }).length).toBeGreaterThan(0);
    expect(screen.UNSAFE_getAllByProps({ name: "chevron-forward-outline" }).length).toBeGreaterThan(0);
    await act(async () => { jest.useRealTimers(); });
  });

  test("the screen lists bookings and blocks for the car and keys only what appears", async () => {
    jest.useFakeTimers({ now: new Date("2027-01-15T12:00:00Z"), doNotFake: ["nextTick", "setImmediate", "queueMicrotask"] });
    mockOwnerCal.mockResolvedValue({
      cars: [{ id: 3, name: "1977 Chevrolet Caprice", timezone: "America/Boise" }],
      entries: entries.slice(0, 1),
    });
    render(<OwnerCalendar carId={3} />);
    await waitFor(() => expect(screen.getByText(/Riley: Jan 4, 2027 to Jan 6, 2027 \(Confirmed\)/)).toBeTruthy());
    expect(screen.getByText("Booked")).toBeTruthy();
    expect(screen.queryByText("Blocked by you")).toBeNull();
    expect(mockOwnerCal).toHaveBeenCalledWith("2027-01-01", "2027-01-31");
    fireEvent.press(screen.getByRole("button", { name: "See trip" }));
    expect(router.push).toHaveBeenCalledWith({ pathname: "/booking/[id]", params: { id: "41" } });
    await act(async () => { jest.useRealTimers(); });
  });
});

test("trips that are still going come before ended ones, otherwise in the server's order", () => {
  const list = [
    { id: 1, status: "cancelled" }, { id: 2, status: "requested" }, { id: 3, status: "declined" },
    { id: 4, status: "confirmed" }, { id: 5, status: "completed" }, { id: 6, status: "in_progress" },
  ];
  expect(liveFirst(list as Booking[]).map((b) => b.id)).toEqual([2, 4, 6, 1, 3, 5]);
});
