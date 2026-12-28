// The QA test site keeps emails in its test mailbox and must not receive real documents: say so where it matters.
import { render, screen } from "@testing-library/react-native";

import { FileField } from "@/components/FileField";
import SignupScreen from "../app/(auth)/signup";
import ForgotPasswordScreen from "../app/(auth)/forgot-password";

jest.mock("@/auth/AuthContext", () => ({
  useAuth: () => ({ user: null, register: jest.fn(), login: jest.fn() }),
}));

const before = process.env.EXPO_PUBLIC_ENVIRONMENT;
afterEach(() => {
  if (before === undefined) delete process.env.EXPO_PUBLIC_ENVIRONMENT;
  else process.env.EXPO_PUBLIC_ENVIRONMENT = before;
});

const DOCS = "Test site. Please do not upload real documents.";

test("on QA, ID, license and insurance uploads ask for no real documents", () => {
  process.env.EXPO_PUBLIC_ENVIRONMENT = "staging";
  render(<FileField label="Photo ID" file={null} onChange={jest.fn()} personalDocument />);
  expect(screen.getByText(DOCS)).toBeTruthy();
});

test("outside QA, and for ordinary files, there is no such note", () => {
  process.env.EXPO_PUBLIC_ENVIRONMENT = "production";
  render(<FileField label="Photo ID" file={null} onChange={jest.fn()} personalDocument />);
  expect(screen.queryByText(DOCS)).toBeNull();
  process.env.EXPO_PUBLIC_ENVIRONMENT = "staging";
  render(<FileField label="File" file={null} onChange={jest.fn()} />);
  expect(screen.queryByText(DOCS)).toBeNull();
});

test("on QA, sign-up says emails go to the test mailbox", () => {
  process.env.EXPO_PUBLIC_ENVIRONMENT = "staging";
  render(<SignupScreen />);
  expect(screen.getByText(/Test site: emails go to the test mailbox\. Accounts are confirmed automatically\./)).toBeTruthy();
});

test("on QA, forgot password says the reset email will not arrive", () => {
  process.env.EXPO_PUBLIC_ENVIRONMENT = "staging";
  render(<ForgotPasswordScreen />);
  expect(screen.getByText(/the reset email goes to the test mailbox/)).toBeTruthy();
  expect(screen.getByText(/vrcrides@gmail\.com/)).toBeTruthy();
});
