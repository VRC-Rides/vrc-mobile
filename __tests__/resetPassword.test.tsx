import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";

import { ApiError } from "@/api/client";
import LoginScreen from "../app/(auth)/login";
import ResetPasswordScreen from "../app/(auth)/reset-password";
import { resetRouter, router, setRoute } from "../test-utils/routerMock";

const mockReset = jest.fn();
jest.mock("@/api/account", () => ({
  ...jest.requireActual("@/api/account"),
  resetPassword: (...a: unknown[]) => mockReset(...a),
}));
jest.mock("@/auth/AuthContext", () => ({ useAuth: () => ({ user: null, login: jest.fn() }) }));

beforeEach(() => {
  resetRouter();
  mockReset.mockReset();
  setRoute("/reset-password", { uid: "Mw", token: "abc-123" });
});

function fill(first: string, second: string): void {
  fireEvent.changeText(screen.getByLabelText("New password"), first);
  fireEvent.changeText(screen.getByLabelText("New password again"), second);
}

test("sends the uid, token and new password, then goes to login with a success note", async () => {
  mockReset.mockResolvedValue({ detail: "ok" });
  render(<ResetPasswordScreen />);
  fill("Brand-new-pass-77", "Brand-new-pass-77");
  fireEvent.press(screen.getByRole("button", { name: "Change password" }));
  await waitFor(() => expect(mockReset).toHaveBeenCalledWith("Mw", "abc-123", "Brand-new-pass-77"));
  await waitFor(() =>
    expect(router.replace).toHaveBeenCalledWith({ pathname: "/(auth)/login", params: { reason: "reset" } }),
  );
});

test("passwords that do not match are stopped on the field, nothing is sent", async () => {
  render(<ResetPasswordScreen />);
  fill("Brand-new-pass-77", "other");
  fireEvent.press(screen.getByRole("button", { name: "Change password" }));
  expect(await screen.findByText("The two passwords do not match.")).toBeTruthy();
  expect(mockReset).not.toHaveBeenCalled();
});

test("a short or weak password shows the server's message on the field", async () => {
  mockReset.mockRejectedValue(new ApiError(400, "weak", { new_password: ["This password is too common."] }));
  render(<ResetPasswordScreen />);
  fill("password1", "password1");
  fireEvent.press(screen.getByRole("button", { name: "Change password" }));
  expect(await screen.findByText("This password is too common.")).toBeTruthy();
  expect(router.replace).not.toHaveBeenCalled();
});

test("an expired or used link says so and offers a new link", async () => {
  mockReset.mockRejectedValue(
    new ApiError(400, "This link is invalid or has expired. Ask for a new one.", { code: "invalid_link", detail: "x" }),
  );
  render(<ResetPasswordScreen />);
  fill("Brand-new-pass-77", "Brand-new-pass-77");
  fireEvent.press(screen.getByRole("button", { name: "Change password" }));
  expect(await screen.findByText("This link no longer works")).toBeTruthy();
  fireEvent.press(screen.getByRole("button", { name: "Send a new link" }));
  expect(router.replace).toHaveBeenCalledWith("/(auth)/forgot-password");
});

test("a link with no uid or token is treated as a bad link at once", () => {
  setRoute("/reset-password", {});
  render(<ResetPasswordScreen />);
  expect(screen.getByText("This link no longer works")).toBeTruthy();
  expect(screen.queryByLabelText("New password")).toBeNull();
});

test("login shows the success note after a reset", () => {
  setRoute("/login", { reason: "reset" });
  render(<LoginScreen />);
  expect(screen.getByText("Your password was changed. Log in with the new password.")).toBeTruthy();
});

test("login says the session ended when you were sent back after it expired", () => {
  setRoute("/login", { reason: "expired" });
  render(<LoginScreen />);
  expect(screen.getByText("Your session ended. Please log in again.")).toBeTruthy();
});
