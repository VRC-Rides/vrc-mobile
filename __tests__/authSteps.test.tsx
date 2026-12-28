import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";

import LoginScreen from "../app/(auth)/login";
import SignupScreen from "../app/(auth)/signup";
import { runStepBack } from "@/lib/stepBack";
import { resetRouter } from "../test-utils/routerMock";

const mockWin = { width: 411, height: 2000, fontScale: 1 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ ...mockWin, scale: 2.6 }),
}));
const mockRegister = jest.fn();
const mockLogin = jest.fn();
jest.mock("@/auth/AuthContext", () => ({ useAuth: () => ({ register: mockRegister, login: mockLogin }) }));

beforeEach(() => {
  resetRouter();
  mockRegister.mockReset().mockResolvedValue({});
  mockLogin.mockReset().mockResolvedValue({});
  mockWin.width = 411;
  mockWin.height = 2000;
  mockWin.fontScale = 1;
});

describe("sign up fits the room it has", () => {
  test("in a tall window it is one step", () => {
    render(<SignupScreen />);
    expect(screen.queryByText(/^Step/)).toBeNull();
    expect(screen.getByRole("button", { name: "Create account" })).toBeTruthy();
    expect(screen.getByLabelText("Password")).toBeTruthy();
  });

  test("in a short window or at large text it is more steps, with every question kept, and Back goes one step at a time", async () => {
    mockWin.height = 420;
    mockWin.fontScale = 1.5;
    render(<SignupScreen />);
    expect(screen.getByText(/^Step 1 of [2-9]/)).toBeTruthy();
    expect(screen.queryByLabelText("Password")).toBeNull();
    fireEvent.changeText(screen.getByLabelText("First name"), "Riley");
    fireEvent.changeText(screen.getByLabelText("Last name"), "Stone");
    fireEvent.press(screen.getByRole("button", { name: "Continue" }));
    fireEvent.changeText(await screen.findByLabelText("Email"), "r@example.com");
    act(() => {
      expect(runStepBack()).toBe(true);
    });
    expect((await screen.findByLabelText("First name")).props.value).toBe("Riley");
    expect(runStepBack()).toBe(false);
    fireEvent.press(screen.getByRole("button", { name: "Continue" }));
    expect((await screen.findByLabelText("Email")).props.value).toBe("r@example.com");
    fireEvent.press(screen.getByRole("button", { name: "Continue" }));
    fireEvent.changeText(await screen.findByLabelText("Password"), "longenough1");
    for (let i = 0; i < 4 && !screen.queryByLabelText("I accept the Terms and Privacy Policy"); i += 1) {
      fireEvent.press(screen.getByRole("button", { name: "Continue" }));
      await act(async () => undefined);
    }
    fireEvent(await screen.findByLabelText("I accept the Terms and Privacy Policy"), "valueChange", true);
    fireEvent.press(screen.getByRole("button", { name: "Create account" }));
    await waitFor(() => expect(mockRegister).toHaveBeenCalledWith({ email: "r@example.com", password: "longenough1", first_name: "Riley", last_name: "Stone", accept_terms: true }));
  });
});

describe("log in fits the room it has", () => {
  test("one step when there is room; the links are kept", () => {
    render(<LoginScreen />);
    expect(screen.queryByText(/^Step/)).toBeNull();
    expect(screen.getByRole("button", { name: "Log in" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Forgot your password?" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Create an account" })).toBeTruthy();
  });

  test("with little room the email and the password are asked on separate steps", async () => {
    mockWin.height = 330;
    mockWin.fontScale = 1.3;
    render(<LoginScreen />);
    expect(screen.getByLabelText("Email")).toBeTruthy();
    expect(screen.queryByLabelText("Password")).toBeNull();
    fireEvent.changeText(screen.getByLabelText("Email"), "a@example.com");
    fireEvent.press(screen.getByRole("button", { name: "Continue" }));
    expect(await screen.findByLabelText("Password")).toBeTruthy();
  });
});
