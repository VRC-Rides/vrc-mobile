import { act, fireEvent, render, renderHook, screen, waitFor } from "@testing-library/react-native";

import { useAction } from "@/hooks/useLoad";
import LoginScreen from "../app/(auth)/login";
import { resetRouter } from "../test-utils/routerMock";

const mockLogin = jest.fn();
jest.mock("@/auth/AuthContext", () => ({
  useAuth: () => ({ login: (...a: unknown[]) => mockLogin(...a), register: jest.fn(), user: null }),
}));

beforeEach(() => {
  resetRouter();
  mockLogin.mockReset();
});

test("a second press before the screen redraws does not run the action again", async () => {
  const { result } = renderHook(() => useAction());
  let finish: () => void = () => {};
  const fn = jest.fn(() => new Promise<void>((r) => (finish = r)));
  let first: Promise<unknown> = Promise.resolve();
  let second: Promise<unknown> = Promise.resolve();
  act(() => {
    first = result.current.run(fn);
    second = result.current.run(fn);
  });
  expect(fn).toHaveBeenCalledTimes(1);
  await act(async () => {
    finish();
    await Promise.all([first, second]);
  });
  await act(async () => {
    await result.current.run(async () => undefined);
  });
  expect(result.current.busy).toBe(false);
});

test("log in sends one request when the button is pressed twice quickly", async () => {
  let finish: () => void = () => {};
  mockLogin.mockImplementation(() => new Promise<void>((r) => (finish = r)));
  render(<LoginScreen />);
  fireEvent.changeText(screen.getByPlaceholderText("you@example.com"), "a@example.com");
  fireEvent.changeText(screen.getByPlaceholderText("Your password"), "secret-pass");
  const button = screen.getAllByRole("button", { name: "Log in" })[0]!;
  act(() => {
    fireEvent.press(button);
    fireEvent.press(button);
  });
  expect(mockLogin).toHaveBeenCalledTimes(1);
  await act(async () => finish());
  await waitFor(() => expect(mockLogin).toHaveBeenCalledTimes(1));
});
