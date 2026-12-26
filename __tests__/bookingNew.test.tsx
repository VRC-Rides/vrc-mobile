import { act, fireEvent, render, screen } from "@testing-library/react-native";

import BookingDatesScreen from "../app/booking/new";
import { resetRouter, setRoute } from "../test-utils/routerMock";

jest.mock("@/auth/AuthContext", () => ({ useAuth: () => ({ user: { id: 1 } }) }));

const mockQuote = jest.fn();
jest.mock("@/api/vrc", () => ({
  ...jest.requireActual("@/api/vrc"),
  cars: {
    get: jest.fn(async () => ({
      id: 7, year: 2020, make: "Ford", model: "Mustang", name: "Mustang", city: "Austin", state: "TX",
      timezone: "America/Chicago", instant_book: true, min_days: 1, cancellation_policy: "flexible",
    })),
    quote: (...a: unknown[]) => mockQuote(...a),
  },
  bookings: { create: jest.fn() },
}));

function quoteFor(total: string) {
  return {
    currency: "USD", days: 2, daily_rate: "50", weekend_rate: null, weekday_days: 2, weekend_days: 0,
    subtotal: "100", addon_amount: "0", service_fee: "5", tax: "5", tax_percent: "5", total, deposit: "0",
    cancellation_policy: "flexible", instant_book: true, lines: [],
  };
}

function deferred<T>() {
  let resolve!: (v: T) => void;
  const promise = new Promise<T>((r) => (resolve = r));
  return { promise, resolve };
}

beforeEach(() => {
  resetRouter();
  setRoute("/booking/new", { vehicle: "7", start: "2031-03-10", end: "2031-03-12" });
  mockQuote.mockReset();
});

const bookButton = () => screen.getByRole("button", { name: "Book now" });

test("a slow quote after a date change: old price goes at once, Book now waits for the new quote", async () => {
  const first = deferred<ReturnType<typeof quoteFor>>();
  const second = deferred<ReturnType<typeof quoteFor>>();
  mockQuote.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);

  render(<BookingDatesScreen />);
  await act(async () => first.resolve(quoteFor("111")));
  expect(screen.getAllByText("$111").length).toBeGreaterThan(0);
  expect(bookButton().props.accessibilityState.disabled).toBe(false);

  fireEvent.press(screen.getByTestId("date-Return"), { date: "2031-03-14" });
  expect(screen.queryAllByText("$111")).toHaveLength(0);
  expect(screen.getByText("Updating price")).toBeTruthy();
  expect(bookButton().props.accessibilityState.disabled).toBe(true);

  await act(async () => second.resolve(quoteFor("222")));
  expect(screen.queryByText("Updating price")).toBeNull();
  expect(screen.getAllByText("$222").length).toBeGreaterThan(0);
  expect(bookButton().props.accessibilityState.disabled).toBe(false);
});

test("a late answer for older dates never replaces the newer quote", async () => {
  const a = deferred<ReturnType<typeof quoteFor>>();
  const b = deferred<ReturnType<typeof quoteFor>>();
  const c = deferred<ReturnType<typeof quoteFor>>();
  mockQuote.mockReturnValueOnce(a.promise).mockReturnValueOnce(b.promise).mockReturnValueOnce(c.promise);

  render(<BookingDatesScreen />);
  await act(async () => a.resolve(quoteFor("111")));
  fireEvent.press(screen.getByTestId("date-Return"), { date: "2031-03-14" });
  fireEvent.press(screen.getByTestId("date-Return"), { date: "2031-03-16" });

  await act(async () => c.resolve(quoteFor("333")));
  await act(async () => b.resolve(quoteFor("222")));
  expect(screen.getAllByText("$333").length).toBeGreaterThan(0);
  expect(screen.queryAllByText("$222")).toHaveLength(0);
});
