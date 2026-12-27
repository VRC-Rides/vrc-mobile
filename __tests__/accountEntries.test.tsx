import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { Linking, StyleSheet } from "react-native";

import AccountTab from "../app/(tabs)/account";
import { reviewsLine } from "@/lib/format";
import { resetRouter } from "../test-utils/routerMock";

let mockUser: Record<string, unknown> = {};
jest.mock("@/auth/AuthContext", () => ({ useAuth: () => ({ user: mockUser, logout: jest.fn() }) }));
const mockTodo = jest.fn();
const mockMine = jest.fn();
jest.mock("@/api/vrc", () => ({
  ...jest.requireActual("@/api/vrc"),
  me: { todo: (...a: unknown[]) => mockTodo(...a) },
  cars: { mine: (...a: unknown[]) => mockMine(...a) },
  identity: { myLicence: async () => null, myVerification: async () => null },
}));

beforeEach(() => {
  resetRouter();
  mockUser = { id: 1, email: "a@example.com", first_name: "Sam", last_name: "O", is_admin: false };
  mockTodo.mockReset().mockResolvedValue({ items: [] });
  mockMine.mockReset().mockResolvedValue([]);
  jest.spyOn(Linking, "openURL").mockImplementation(async () => undefined);
});
afterEach(() => jest.restoreAllMocks());

test("someone with no cars gets one List your car entry, not My cars, Calendar and Payouts", async () => {
  render(<AccountTab />);
  expect(await screen.findByText("List your car")).toBeTruthy();
  expect(screen.queryByText("My cars")).toBeNull();
  expect(screen.queryByText("Calendar")).toBeNull();
  expect(screen.queryByText("Payouts")).toBeNull();
});

test("someone with cars gets My cars, Calendar and Payouts, and no List your car", async () => {
  mockMine.mockResolvedValue([{ id: 1 }]);
  render(<AccountTab />);
  expect(await screen.findByText("My cars")).toBeTruthy();
  expect(screen.getByText("Calendar")).toBeTruthy();
  expect(screen.getByText("Payouts")).toBeTruthy();
  expect(screen.queryByText("List your car")).toBeNull();
});

test("an admin is told admin work is on the website, with a link to it", async () => {
  mockUser = { ...mockUser, is_admin: true };
  render(<AccountTab />);
  expect(await screen.findByText("Admin work is on the website.")).toBeTruthy();
  fireEvent.press(screen.getByRole("button", { name: /Open the admin/ }));
  expect(Linking.openURL).toHaveBeenCalledWith(expect.stringMatching(/\/admin$/));
});

test("a member sees no admin line", async () => {
  render(<AccountTab />);
  await screen.findByText("List your car");
  expect(screen.queryByText("Admin work is on the website.")).toBeNull();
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
  test("a member is invited to rent or list", async () => {
    render(<AccountTab />);
    expect(await screen.findByText("Nothing needs you right now. Find a car to rent, or list yours.")).toBeTruthy();
  });

  test("an owner is not told to list a car", async () => {
    mockMine.mockResolvedValue([{ id: 1 }]);
    render(<AccountTab />);
    expect(await screen.findByText("Nothing needs you right now. Find a car to rent.")).toBeTruthy();
  });

  test("an admin just hears that nothing needs them", async () => {
    mockUser = { ...mockUser, is_admin: true };
    render(<AccountTab />);
    expect(await screen.findByText("Nothing needs you right now.")).toBeTruthy();
  });
});
