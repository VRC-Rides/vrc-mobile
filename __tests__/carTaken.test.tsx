import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";

import VehicleScreen from "../app/vehicle/[id]";
import { resetRouter, router, setRoute } from "../test-utils/routerMock";

jest.mock("@/auth/AuthContext", () => ({ useAuth: () => ({ user: null }) }));
jest.mock("@/hooks/useSaved", () => ({ useSaved: () => ({ saved: false, toggle: jest.fn(), message: null }) }));
const mockCheckout = jest.fn();
jest.mock("@/api/vrc", () => ({
  ...jest.requireActual("@/api/vrc"),
  cars: {
    get: jest.fn(async () => ({
      id: 7, year: 1965, make: "Ford", model: "Mustang", name: "Mustang", city: "San Diego", state: "CA", country: "US", neighborhood: "Hillcrest",
      timezone: "America/Los_Angeles", instant_book: true, min_days: 1, cancellation_policy: "flexible", daily_rate: "300", currency: "USD",
      seats: 4, transmission: "manual", security_deposit: "0", images: [], addons: [], owner: null,
    })),
  },
  checkout: { get: (...a: unknown[]) => mockCheckout(...a) },
}));

const q = { currency: "USD", days: 2, total: "690" };
beforeEach(() => {
  resetRouter();
  mockCheckout.mockReset();
  setRoute("/vehicle/7", { id: "7", start: "2031-03-10", end: "2031-03-12", startTime: "09:00", endTime: "09:00" });
});

test("free dates: the bar holds the total and Book now, and the city line has no state", async () => {
  mockCheckout.mockResolvedValue({ available: true, quote: q, problems: [] });
  render(<VehicleScreen />);
  expect(await screen.findByRole("button", { name: "Book now" })).toBeTruthy();
  expect(screen.getByText("$690")).toBeTruthy();
  expect(screen.getByText("Hillcrest, San Diego")).toBeTruthy();
});

test("taken dates: nearest free dates and other cars show on the car page, one tap applies", async () => {
  mockCheckout.mockResolvedValue({
    available: false, quote: q, problems: ["This car is taken at that time."],
    nearest: [{ start_date: "2031-03-14", start_time: "09:00", end_date: "2031-03-16", end_time: "09:00", text: "", when: "after" }],
    alternatives: [],
  });
  render(<VehicleScreen />);
  expect(await screen.findByText("Closest free dates for this car")).toBeTruthy();
  expect(screen.getByText("No other cars are free at these times close by.")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Choose other dates" })).toBeTruthy();
  fireEvent.press(screen.getByRole("button", { name: /Mar 14, 2031/ }));
  await waitFor(() => expect(router.setParams).toHaveBeenCalledWith({ start: "2031-03-14", end: "2031-03-16", startTime: "09:00", endTime: "09:00" }));
});
