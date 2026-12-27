import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";

import TripsScreen from "../app/(tabs)/trips";
import { resetRouter } from "../test-utils/routerMock";

jest.mock("@/auth/AuthContext", () => ({ useAuth: () => ({ user: { id: 1 } }) }));
const mockList = jest.fn();
const mockTodo = jest.fn();
const mockMine = jest.fn();
jest.mock("@/api/vrc", () => ({
  ...jest.requireActual("@/api/vrc"),
  me: { todo: (...a: unknown[]) => mockTodo(...a) },
  bookings: { list: (...a: unknown[]) => mockList(...a) },
  cars: { mine: (...a: unknown[]) => mockMine(...a) },
}));

const request = {
  id: 2, status: "requested", viewer_role: "owner", vehicle_name: "1977 Cadillac DeVille", city: "Boise", currency: "USD",
  start_at: "2027-06-27T16:00:00Z", end_at: "2027-06-29T16:00:00Z", timezone: "America/Boise", total_amount: "450", can_pay: false,
};

beforeEach(() => {
  resetRouter();
  mockMine.mockReset().mockResolvedValue([]);
  mockList.mockReset().mockImplementation(async (p: { as: string }) => (p.as === "owner" ? [request] : []));
  mockTodo.mockReset().mockResolvedValue({
    items: [
      { kind: "booking_request", count: 1, label: "1 booking request to answer", app_path: "/booking/2" },
      { kind: "payment_due", count: 1, label: "Pay for your Ford trip", app_path: "/booking/41" },
    ],
  });
});

test("Renting shows renting work only; the owner's request waits on the owner tab", async () => {
  render(<TripsScreen />);
  expect(await screen.findByText("No trips yet")).toBeTruthy();
  expect(screen.getByText("Pay for your Ford trip")).toBeTruthy();
  expect(screen.queryByText("1 booking request to answer")).toBeNull();
  expect(screen.queryByText(/waiting for your answer/)).toBeNull();
  expect(screen.queryByRole("button", { name: "See the request" })).toBeNull();
});

test("the owner tab is called Bookings of my cars and holds the request work", async () => {
  render(<TripsScreen />);
  fireEvent.press(await screen.findByText("Bookings of my cars"));
  expect(await screen.findByText("1 booking request to answer")).toBeTruthy();
  await waitFor(() => expect(screen.getByText("Needs your answer")).toBeTruthy());
  expect(screen.queryByText("Pay for your Ford trip")).toBeNull();
});

test("an owner with only owner work opens on Bookings of my cars", async () => {
  mockTodo.mockResolvedValue({ items: [{ kind: "booking_request", count: 1, label: "1 booking request to answer", app_path: "/booking/2" }] });
  render(<TripsScreen />);
  expect(await screen.findByText("1 booking request to answer")).toBeTruthy();
  expect(screen.queryByText("No trips yet")).toBeNull();
});

describe("empty owner tab", () => {
  test("an owner with a car is told there are no bookings, not to list a car", async () => {
    mockMine.mockResolvedValue([{ id: 1 }]);
    mockTodo.mockResolvedValue({ items: [{ kind: "payment_due", count: 1, label: "Pay for your Ford trip", app_path: "/booking/41" }] });
    mockList.mockResolvedValue([]);
    render(<TripsScreen />);
    fireEvent.press(await screen.findByText("Bookings of my cars"));
    expect(await screen.findByText("No bookings of your cars yet.")).toBeTruthy();
    expect(screen.queryByText(/List your car at your own price/)).toBeNull();
  });

  test("someone with no car still gets the invitation to list one", async () => {
    mockMine.mockResolvedValue([]);
    mockTodo.mockResolvedValue({ items: [{ kind: "payment_due", count: 1, label: "Pay for your Ford trip", app_path: "/booking/41" }] });
    mockList.mockResolvedValue([]);
    render(<TripsScreen />);
    fireEvent.press(await screen.findByText("Bookings of my cars"));
    expect(await screen.findByText(/List your car at your own price/)).toBeTruthy();
  });
});
