import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";

import BookingDatesScreen from "../app/booking/new";
import { TimeFields } from "@/components/TimeFields";
import { runStepBack } from "@/lib/stepBack";
import { resetRouter, router, setRoute } from "../test-utils/routerMock";

jest.mock("@/auth/AuthContext", () => ({ useAuth: () => ({ user: null }) }));
const mockQuote = jest.fn();
const mockAvail = jest.fn();
const mockCheckout = jest.fn();
jest.mock("@/api/vrc", () => ({
  ...jest.requireActual("@/api/vrc"),
  cars: {
    get: jest.fn(async () => ({
      id: 7, year: 1965, make: "Ford", model: "Mustang", name: "Mustang", city: "Boise", state: "ID", country: "US",
      timezone: "America/Boise", instant_book: true, min_days: 1, cancellation_policy: "flexible", pickup_hours: { start: "10:00", end: "16:00" },
    })),
    quote: (...a: unknown[]) => mockQuote(...a),
    availability: (...a: unknown[]) => mockAvail(...a),
  },
  checkout: { get: (...a: unknown[]) => mockCheckout(...a) },
}));

const quote = {
  currency: "USD", days: 2, daily_rate: "300", weekend_rate: null, weekday_days: 2, weekend_days: 0, subtotal: "600",
  addon_amount: "0", service_fee: "60", tax: "30", tax_percent: "5", total: "690", deposit: "0",
  cancellation_policy: "flexible", instant_book: true, min_days: 1, timezone: "America/Boise",
  day_rule_text: "Each started 24 hours counts as one day.",
};

beforeEach(() => {
  resetRouter();
  mockQuote.mockReset().mockResolvedValue(quote);
  mockAvail.mockReset().mockResolvedValue({
    timezone: "America/Boise", timezone_label: "Mountain time", pickup_hours: { start: "10:00", end: "16:00" }, turnaround_hours: 2,
    busy: [{ start: "2031-03-10T10:00:00-06:00", end: "2031-03-10T13:00:00-06:00" }],
    days: { "2031-03-15": "taken" },
  });
  mockCheckout.mockReset().mockResolvedValue({ available: true, problems: [] });
  setRoute("/booking/new", { vehicle: "7", start: "2031-03-10", end: "2031-03-12" });
});

describe("times on the dates screen", () => {
  test("the owner's hours, the day rule and the quote with times", async () => {
    render(<BookingDatesScreen />);
    expect(await screen.findByText(/Pickup and return between 10:00 AM and 4:00 PM/)).toBeTruthy();
    expect(await screen.findByText("Each started 24 hours counts as one day.")).toBeTruthy();
    await waitFor(() => expect(mockQuote).toHaveBeenCalledWith(expect.objectContaining({ start_time: "10:00", end_time: "10:00" })));
    expect(screen.getByLabelText("Pickup time: 10:00 AM")).toBeTruthy();
  });

  test("the time list shows taken hours as not available and they cannot be chosen", async () => {
    render(<BookingDatesScreen />);
    await screen.findByText("Each started 24 hours counts as one day.");
    await waitFor(() => expect(mockAvail).toHaveBeenCalled());
    fireEvent.press(screen.getByLabelText(/Pickup time/));
    const taken = await screen.findByLabelText("11:00 AM, not available");
    expect(taken.props.accessibilityState).toMatchObject({ disabled: true });
    fireEvent.press(taken);
    expect(screen.getByLabelText(/Pickup time: 10:00 AM/)).toBeTruthy();
    // 1:00 PM is free again, and choosing it changes the time.
    fireEvent.press(screen.getByLabelText("1:00 PM"));
    await waitFor(() => expect(screen.getByLabelText(/Pickup time: 1:00 PM/)).toBeTruthy());
  });

  test("when the chosen time is taken, the closest free dates and other cars are shown, and one tap takes them", async () => {
    mockCheckout.mockResolvedValue({
      available: false, problems: ["This car is taken at that time."], needs: {}, quote,
      nearest: [{ start_date: "2031-03-08", start_time: "10:00", end_date: "2031-03-10", end_time: "10:00", text: "Mar 8 to Mar 10", when: "before" }],
      alternatives: [{ id: 9, name: "Camaro", year: 1969, make: "Chevrolet", model: "Camaro", city: "Boise", state: "ID", currency: "USD", daily_rate: "250", distance_text: "5 miles from you", images: [] }],
    });
    render(<BookingDatesScreen />);
    // The default pickup (10:00) falls inside the busy stretch, so the screen asks for options at once.
    expect(await screen.findByText("This car is taken at that time.")).toBeTruthy();
    expect(mockCheckout).toHaveBeenCalledWith(expect.objectContaining({ vehicle: 7, start_date: "2031-03-10", start_time: "10:00" }));
    fireEvent.press(screen.getByRole("button", { name: /Mar 8, 2031, 10:00 AM to Mar 10, 2031, 10:00 AM/ }));
    await waitFor(() => expect(mockQuote).toHaveBeenLastCalledWith(expect.objectContaining({ start_date: "2031-03-08", end_date: "2031-03-10" })));
    expect(screen.queryByText("This car is taken at that time.")).toBeNull();
  });

  test("another car keeps the dates and times when opened", async () => {
    mockCheckout.mockResolvedValue({
      available: false, problems: ["Taken."], needs: {}, quote, nearest: [],
      alternatives: [{ id: 9, name: "Camaro", year: 1969, make: "Chevrolet", model: "Camaro", city: "Boise", state: "ID", currency: "USD", daily_rate: "250", distance_text: "5 miles from you", images: [] }],
    });
    render(<BookingDatesScreen />);
    fireEvent.press(await screen.findByRole("button", { name: /1969 Chevrolet Camaro/ }));
    expect(router.push).toHaveBeenCalledWith({ pathname: "/vehicle/[id]", params: { id: "9", start: "2031-03-10", end: "2031-03-12", startTime: "10:00", endTime: "10:00" } });
  });

  test("Back from the guest choice returns to the dates, with the dates and times still filled in", async () => {
    setRoute("/booking/new", { vehicle: "7", start: "2031-03-20", end: "2031-03-22", startTime: "11:30", endTime: "14:00" });
    render(<BookingDatesScreen />);
    await waitFor(() => expect(screen.getAllByText("$690").length).toBeGreaterThan(0));
    fireEvent.press(screen.getByRole("button", { name: "Book now" }));
    expect(await screen.findByText("How would you like to book?")).toBeTruthy();
    expect(screen.getByText(/11:30 AM/)).toBeTruthy();
    act(() => {
      expect(runStepBack()).toBe(true);
    });
    expect(screen.getByLabelText("Pickup time: 11:30 AM")).toBeTruthy();
    expect(screen.getByLabelText("Return time: 2:00 PM")).toBeTruthy();
    // On the dates screen Back is not taken, so the app goes back to the car.
    expect(runStepBack()).toBe(false);
  });
});

describe("time list", () => {
  test("the return list has no time before the pickup and none inside another trip", () => {
    const onChange = jest.fn();
    render(
      <TimeFields
        startDay="2031-03-10" endDay="2031-03-10" startTime="14:00" endTime="15:00"
        hours={{ start: "09:00", end: "18:00" }} busy={[{ start: "2031-03-10T16:00:00-06:00", end: "2031-03-10T17:00:00-06:00" }]}
        onChange={onChange}
      />,
    );
    fireEvent.press(screen.getByLabelText(/Return time/));
    expect(screen.getByLabelText("9:00 AM, not available")).toBeTruthy();
    expect(screen.getByLabelText("2:00 PM, not available")).toBeTruthy();
    expect(screen.getByLabelText("3:45 PM")).toBeTruthy();
    expect(screen.getByLabelText("4:30 PM, not available")).toBeTruthy();
    fireEvent.press(screen.getByLabelText("3:45 PM"));
    expect(onChange).toHaveBeenCalledWith("14:00", "15:45");
  });
});
