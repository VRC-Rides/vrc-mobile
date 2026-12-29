import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";

import BookingDatesScreen from "../app/booking/new";
import CheckoutScreen, { forgetKept } from "../app/booking/checkout";
import SignupScreen from "../app/(auth)/signup";
import { localDate } from "@/lib/format";
import { resetRouter, router, setRoute } from "../test-utils/routerMock";

// A tall window with normal text: every group of questions fits one page, so each step is one group.
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: 411, height: 2000, scale: 2.6, fontScale: 1 }),
}));

let mockUser: Record<string, unknown> | null = null;
const mockRegister = jest.fn();
jest.mock("@/auth/AuthContext", () => ({
  useAuth: () => ({ user: mockUser, register: mockRegister, refresh: jest.fn() }),
}));
jest.mock("@/lib/tripToken", () => ({ saveTripToken: jest.fn(async () => undefined) }));
jest.mock("@stripe/stripe-react-native", () => ({
  useStripe: () => ({ initPaymentSheet: jest.fn(async () => ({})), presentPaymentSheet: jest.fn(async () => ({})) }),
}));

const mockCheckout = jest.fn();
const mockGuestBook = jest.fn();
const mockCreate = jest.fn();
jest.mock("@/api/vrc", () => ({
  ...jest.requireActual("@/api/vrc"),
  cars: {
    get: jest.fn(async () => ({
      id: 7, year: 1965, make: "Ford", model: "Mustang", name: "Mustang", city: "Boise", state: "ID",
      timezone: "America/Boise", instant_book: true, min_days: 1, cancellation_policy: "flexible",
    })),
    quote: jest.fn(async () => ({
      currency: "USD", days: 2, subtotal: "600", addon_amount: "0", service_fee: "60", tax: "30", total: "690", deposit: "0",
      cancellation_policy: "flexible", instant_book: true, lines: [],
    })),
  },
  checkout: { get: (...a: unknown[]) => mockCheckout(...a) },
  guest: { book: (...a: unknown[]) => mockGuestBook(...a), sampleLicense: jest.fn() },
  bookings: { create: (...a: unknown[]) => mockCreate(...a), sampleInsurance: jest.fn(), uploadInsurance: jest.fn(), get: jest.fn() },
  payments: { create: jest.fn(async () => ({ id: 1, status: "pending", provider_data: { test_mode: true } })) },
}));

const quote = {
  currency: "USD", days: 2, daily_rate: "300", weekend_rate: null, weekday_days: 2, weekend_days: 0, subtotal: "600",
  addon_amount: "0", service_fee: "60", tax: "30", tax_percent: "5", total: "690", deposit: "0",
  cancellation_policy: "flexible", instant_book: true, min_days: 1, timezone: "America/Boise",
};
const checkoutReply = (needs: Record<string, boolean>, extra: Record<string, unknown> = {}) => ({
  vehicle: { id: 7, name: "1965 Ford Mustang", image: null, city: "Boise", instant_book: true, drive_mode: "self_drive", min_renter_age: 25 },
  start_at: "2031-03-10T16:00:00Z", end_at: "2031-03-12T16:00:00Z",
  pickup_text: "Mar 10, 2031, 10:00 AM, Mountain time", return_text: "Mar 12, 2031, 10:00 AM, Mountain time",
  timezone_label: "Mountain time", quote, available: true, problems: [],
  needs: { license: false, insurance: false, phone: true, name: true, ...needs },
  have: { license_status: null, phone: false, name: false },
  hold_text: "We hold $690.00 now. You are charged only when your booking is approved.",
  approval_text: "", qa_tools: false, ...extra,
});

beforeEach(() => {
  resetRouter();
  forgetKept();
  mockUser = null;
  mockRegister.mockReset();
  mockCheckout.mockReset();
  mockGuestBook.mockReset();
  mockCreate.mockReset();
});

describe("short sign-up", () => {
  test("asks only first name, last name, email, password and Terms, and sends no phone or country", async () => {
    mockRegister.mockResolvedValue({});
    render(<SignupScreen />);
    expect(screen.queryByLabelText(/phone/i)).toBeNull();
    expect(screen.queryByText("Country")).toBeNull();
    expect(screen.queryByText("United States")).toBeNull();
    fireEvent.changeText(screen.getByLabelText("First name"), "Riley");
    fireEvent.changeText(screen.getByLabelText("Last name"), "Stone");
    fireEvent.changeText(screen.getByLabelText("Email"), "r@example.com");
    fireEvent.changeText(screen.getByLabelText("Password"), "longenough1");
    fireEvent(screen.getByLabelText("I accept the Terms and Privacy Policy"), "valueChange", true);
    fireEvent.press(screen.getByRole("button", { name: "Create account" }));
    await waitFor(() => expect(mockRegister).toHaveBeenCalled());
    const sent = mockRegister.mock.calls[0][0];
    expect(sent).toEqual({ email: "r@example.com", password: "longenough1", first_name: "Riley", last_name: "Stone", accept_terms: true });
  });
});

describe("times read in plain words", () => {
  test("a time in the car's zone says Mountain time, never the zone name or an abbreviation", () => {
    const text = localDate("2031-03-10T16:00:00Z", "America/Boise", true);
    expect(text).toBe("Mar 10, 2031, 10:00 AM, Mountain time");
    expect(text).not.toMatch(/Boise|MST|MDT|America/);
  });
});

describe("choosing dates needs no account", () => {
  beforeEach(() => setRoute("/booking/new", { vehicle: "7", start: "2031-03-10", end: "2031-03-12", package: "3" }));

  test("logged out: Book now shows car, dates and total with three choices that keep car, dates and package", async () => {
    render(<BookingDatesScreen />);
    await waitFor(() => expect(screen.getAllByText("$690").length).toBeGreaterThan(0));
    fireEvent.press(screen.getByRole("button", { name: "Book now" }));
    expect(await screen.findByText("How would you like to book?")).toBeTruthy();
    expect(screen.getByText("1965 Ford Mustang")).toBeTruthy();
    expect(screen.getByText("$690")).toBeTruthy();
    expect(screen.getByText(/Mar 10, 2031, 9:00 AM to Mar 12, 2031, 9:00 AM/)).toBeTruthy();
    const path = "/booking/checkout?vehicle=7&start=2031-03-10&end=2031-03-12&startTime=09:00&endTime=09:00&package=3";

    fireEvent.press(screen.getByRole("button", { name: "Continue as guest" }));
    expect(router.push).toHaveBeenLastCalledWith(path);
    fireEvent.press(screen.getByRole("button", { name: "Log in" }));
    expect(router.push).toHaveBeenLastCalledWith({ pathname: "/(auth)/login", params: { next: path } });
    fireEvent.press(screen.getByRole("button", { name: "Sign up" }));
    expect(router.push).toHaveBeenLastCalledWith({ pathname: "/(auth)/signup", params: { next: path } });
  });

  test("logged in: Book now goes straight to checkout", async () => {
    mockUser = { id: 1 };
    render(<BookingDatesScreen />);
    await waitFor(() => expect(screen.getAllByText("$690").length).toBeGreaterThan(0));
    fireEvent.press(screen.getByRole("button", { name: "Book now" }));
    expect(router.push).toHaveBeenCalledWith("/booking/checkout?vehicle=7&start=2031-03-10&end=2031-03-12&startTime=09:00&endTime=09:00&package=3");
    expect(screen.queryByText("How would you like to book?")).toBeNull();
  });
});

const fillDetails = (): void => {
  fireEvent.changeText(screen.getByLabelText("First name"), "Riley");
  fireEvent.changeText(screen.getByLabelText("Last name"), "Stone");
  fireEvent.changeText(screen.getByLabelText("Email"), "r@example.com");
  fireEvent.changeText(screen.getByLabelText("Mobile phone"), "2085550100");
};

describe("guest checkout", () => {
  beforeEach(() => setRoute("/booking/checkout", { vehicle: "7", start: "2031-03-10", end: "2031-03-12" }));

  test("a booking that needs no documents asks only name, email, phone, message and Terms", async () => {
    mockCheckout.mockResolvedValue(checkoutReply({}));
    render(<CheckoutScreen />);
    await screen.findByLabelText("First name");
    expect(screen.getByText("Step 1 of 3")).toBeTruthy();
    expect(screen.getByLabelText("Email")).toBeTruthy();
    expect(screen.getByLabelText("Mobile phone")).toBeTruthy();
    expect(screen.queryByLabelText("License number")).toBeNull();
    expect(screen.queryByLabelText("Insurer")).toBeNull();
    expect(screen.queryByRole("button", { name: "Use sample documents" })).toBeNull();
    // The car, the dates and the total stay on every step.
    expect(screen.getByText(/Mar 10, 2031, 10:00 AM to Mar 12, 2031, 10:00 AM, Mountain time/)).toBeTruthy();
    expect(screen.getByText("$690")).toBeTruthy();
    fillDetails();
    fireEvent.press(screen.getByRole("button", { name: "Continue" }));
    expect(await screen.findByLabelText("I accept the Terms and Privacy Policy")).toBeTruthy();
    expect(screen.getByText("Step 2 of 3")).toBeTruthy();
    expect(screen.getByText("$690")).toBeTruthy();
    // The hold text sits right above the button that goes on to the card.
    expect(screen.getByText(/We hold \$690\.00 now/)).toBeTruthy();
  });

  test("self-drive adds license fields and date of birth; insurance only when the owner's policy does not cover", async () => {
    mockCheckout.mockResolvedValue(checkoutReply({ license: true, insurance: true }));
    render(<CheckoutScreen />);
    await screen.findByLabelText("First name");
    expect(screen.getByText("Step 1 of 5")).toBeTruthy();
    fillDetails();
    fireEvent.press(screen.getByRole("button", { name: "Continue" }));
    await screen.findByLabelText("License number");
    expect(screen.getByText("Date of birth")).toBeTruthy();
    expect(screen.getByText(/Needed to drive this car \(age 25 or older\)/)).toBeTruthy();
    // Insurance is its own step, and only because the owner's policy does not cover.
    expect(screen.queryByLabelText("Insurer")).toBeNull();
    expect(screen.queryByText("Policy number")).toBeNull();
  });

  test("the sample documents button shows only on QA and replaces the license and insurance fields", async () => {
    mockCheckout.mockResolvedValue(checkoutReply({ license: true, insurance: true }, { qa_tools: true }));
    render(<CheckoutScreen />);
    await screen.findByLabelText("First name");
    fillDetails();
    fireEvent.press(screen.getByRole("button", { name: "Continue" }));
    fireEvent.press(await screen.findByRole("button", { name: "Use sample documents" }));
    // The sample replaces the license and insurance steps and goes straight to the message and Terms.
    expect(screen.queryByLabelText("License number")).toBeNull();
    expect(screen.queryByLabelText("Insurer")).toBeNull();
    fireEvent(await screen.findByLabelText("I accept the Terms and Privacy Policy"), "valueChange", true);
    mockGuestBook.mockResolvedValue({
      booking: { id: 9, status: "awaiting_payment", can_pay: true, expires_at: new Date(Date.now() + 1200000).toISOString(), hold_text: "We hold $690.00 now." },
      trip_token: "tok123", trip_link: "/trip/tok123", payment_window_minutes: 20,
    });
    fireEvent.press(screen.getByRole("button", { name: "Continue to card" }));
    await waitFor(() => expect(mockGuestBook).toHaveBeenCalled());
    const fd = mockGuestBook.mock.calls[0][0] as FormData;
    const got = Object.fromEntries([...(fd as unknown as { entries(): Iterable<[string, string]> }).entries()]);
    expect(got).toMatchObject({
      vehicle: "7", start_date: "2031-03-10", end_date: "2031-03-12", first_name: "Riley", last_name: "Stone",
      email: "r@example.com", phone: "2085550100", accept_terms: "true", use_sample_documents: "true",
    });
    expect(got).not.toHaveProperty("license_number");
    // QA shows the private link with the contract's note, then the card step with the hold text.
    expect(await screen.findByText("Test site: most emails stay in the test mailbox, so here is the private link the guest gets by email.")).toBeTruthy();
    expect(screen.getByText(/\/trip\/tok123/)).toBeTruthy();
    expect(await screen.findByText("Test payment, no real money")).toBeTruthy();
    expect(screen.getByText("We hold $690.00 now.")).toBeTruthy();
  });

  test("it names missing fields and does not send until Terms are accepted", async () => {
    mockCheckout.mockResolvedValue(checkoutReply({}));
    render(<CheckoutScreen />);
    fireEvent.press(await screen.findByRole("button", { name: "Continue" }));
    for (const m of ["Enter your first name.", "Enter your last name.", "Enter your email address.", "Enter your mobile phone number."]) {
      expect(await screen.findByText(m)).toBeTruthy();
    }
    // Terms are on a later step; filling the details lets us reach it, and it will not send until accepted.
    fillDetails();
    fireEvent.press(screen.getByRole("button", { name: "Continue" }));
    fireEvent.press(await screen.findByRole("button", { name: "Continue to card" }));
    expect(await screen.findByText("Please accept the Terms and Privacy Policy.")).toBeTruthy();
    expect(mockGuestBook).not.toHaveBeenCalled();
  });

  test("a logged-in renter skips what we have and books with their account", async () => {
    mockUser = { id: 1, first_name: "Riley", last_name: "Stone" };
    mockCheckout.mockResolvedValue(checkoutReply({ phone: false, name: false }));
    mockCreate.mockResolvedValue({ id: 5, status: "awaiting_payment", can_pay: true, expires_at: new Date(Date.now() + 1200000).toISOString() });
    render(<CheckoutScreen />);
    await screen.findByRole("button", { name: "Continue to card" });
    expect(screen.queryByLabelText("First name")).toBeNull();
    expect(screen.queryByLabelText("Email")).toBeNull();
    expect(screen.queryByLabelText("Mobile phone")).toBeNull();
    expect(screen.queryByLabelText("I accept the Terms and Privacy Policy")).toBeNull();
    fireEvent.press(screen.getByRole("button", { name: "Continue to card" }));
    await waitFor(() => expect(mockCreate).toHaveBeenCalledTimes(1));
    expect(mockCreate.mock.calls[0][0]).toMatchObject({ vehicle: 7, start_date: "2031-03-10", end_date: "2031-03-12" });
    expect(mockGuestBook).not.toHaveBeenCalled();
    await act(async () => undefined);
  });
});
