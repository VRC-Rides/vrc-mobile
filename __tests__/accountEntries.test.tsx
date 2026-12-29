import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { Linking, StyleSheet } from "react-native";

import AccountTab from "../app/(tabs)/account";
import { reviewsLine } from "@/lib/format";
import { resetRouter, router } from "../test-utils/routerMock";

let mockUser: Record<string, unknown> = {};
jest.mock("@/auth/AuthContext", () => ({ useAuth: () => ({ user: mockUser, logout: jest.fn() }) }));
const mockTodo = jest.fn();
const mockMine = jest.fn();
const mockTrips = jest.fn();
jest.mock("@/api/vrc", () => ({
  ...jest.requireActual("@/api/vrc"),
  me: { todo: (...a: unknown[]) => mockTodo(...a) },
  cars: { mine: (...a: unknown[]) => mockMine(...a) },
  bookings: { list: (...a: unknown[]) => mockTrips(...a) },
  market: { mine: async () => [] },
  identity: { myLicence: async () => null, myVerification: async () => null },
}));

beforeEach(() => {
  resetRouter();
  mockUser = { id: 1, email: "a@example.com", first_name: "Sam", last_name: "O", is_admin: false };
  mockTodo.mockReset().mockResolvedValue({ items: [] });
  mockMine.mockReset().mockResolvedValue([]);
  mockTrips.mockReset().mockResolvedValue([]);
  jest.spyOn(Linking, "openURL").mockImplementation(async () => undefined);
});
afterEach(() => jest.restoreAllMocks());

test("a renter with no cars: Trips, Messages, Saved, Driver's license, Settings and one way to rent out or sell", async () => {
  render(<AccountTab />);
  expect(await screen.findByText("Trips")).toBeTruthy();
  for (const row of ["Messages", "Saved", "Driver's license", "Settings"]) expect(screen.getByText(row)).toBeTruthy();
  expect(screen.getByRole("button", { name: "Rent out or sell your car" })).toBeTruthy();
  for (const row of ["My cars", "Calendar", "Earnings", "Requests and bookings"]) expect(screen.queryByText(row)).toBeNull();
});

test("an owner: Requests and bookings, Calendar, My cars, Earnings, Messages, Settings", async () => {
  mockUser = { ...mockUser, is_owner: true };
  mockMine.mockResolvedValue([{ id: 1 }]);
  mockTrips.mockResolvedValue([]);
  render(<AccountTab />);
  expect(await screen.findByText("Requests and bookings")).toBeTruthy();
  for (const row of ["Calendar", "My cars", "Earnings", "Messages", "Settings"]) expect(screen.getByText(row)).toBeTruthy();
  for (const row of ["Trips", "Saved", "Driver's license"]) expect(screen.queryByText(row)).toBeNull();
  expect(screen.queryByRole("button", { name: "Rent out or sell your car" })).toBeNull();
  fireEvent.press(screen.getByText("Earnings"));
  expect(router.push).toHaveBeenCalledWith({ pathname: "/earnings" });
});

test("someone who rents and hosts sees clear groups", async () => {
  mockUser = { ...mockUser, is_owner: true };
  mockMine.mockResolvedValue([{ id: 1 }]);
  mockTrips.mockResolvedValue([{ id: 5 }]);
  render(<AccountTab />);
  expect(await screen.findByText("Hosting")).toBeTruthy();
  expect(screen.getByText("Renting")).toBeTruthy();
  expect(screen.getAllByText("Account").length).toBeGreaterThan(0);
});

test("an admin is told admin work is on the website, with a link to it, and has no renting or hosting", async () => {
  mockUser = { ...mockUser, is_admin: true };
  render(<AccountTab />);
  expect(await screen.findByText("Admin work is on the website")).toBeTruthy();
  fireEvent.press(screen.getByRole("button", { name: /Open the admin/ }));
  expect(Linking.openURL).toHaveBeenCalledWith(expect.stringMatching(/\/admin$/));
  expect(screen.queryByText("Trips")).toBeNull();
  expect(screen.queryByRole("button", { name: "Rent out or sell your car" })).toBeNull();
});

test("a member sees no admin line", async () => {
  render(<AccountTab />);
  await screen.findByText("Trips");
  expect(screen.queryByText("Admin work is on the website")).toBeNull();
});

test("after Needs you now there is one rule, not two with a gap", async () => {
  mockTodo.mockResolvedValue({ items: [{ kind: "payment_due", count: 1, label: "Pay for your Ford trip", app_path: "/booking/41" }] });
  render(<AccountTab />);
  await screen.findByText("Pay for your Ford trip");
  await waitFor(() => expect(screen.getByTestId("account-list")).toBeTruthy());
  const style = StyleSheet.flatten(screen.getByTestId("account-list").props.style);
  expect(style.borderTopWidth ?? 0).toBe(0);
  expect(style.marginTop ?? 0).toBe(0);
});

test("reviews read 1 review, 2 reviews", () => {
  expect(reviewsLine(5, 1)).toBe("5.0 from 1 review");
  expect(reviewsLine(4.5, 12)).toBe("4.5 from 12 reviews");
});

describe("when nothing needs you", () => {
  test("a member is told so", async () => {
    render(<AccountTab />);
    expect(await screen.findByText("Nothing needs you right now.")).toBeTruthy();
  });
});
