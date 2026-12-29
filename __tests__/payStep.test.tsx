import { fireEvent, render, screen } from "@testing-library/react-native";

import CheckoutScreen, { forgetKept } from "../app/booking/checkout";
import { holdLine, localityText, INSTANT_BOOK_TEXT, REQUEST_BOOK_TEXT } from "@/lib/format";
import { resetRouter, setRoute } from "../test-utils/routerMock";

jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: 411, height: 2000, scale: 2.6, fontScale: 1 }),
}));
jest.mock("@/auth/AuthContext", () => ({ useAuth: () => ({ user: null, refresh: jest.fn() }) }));
jest.mock("@/lib/tripToken", () => ({ saveTripToken: jest.fn(async () => undefined) }));
jest.mock("@stripe/stripe-react-native", () => ({
  useStripe: () => ({ initPaymentSheet: jest.fn(async () => ({})), presentPaymentSheet: jest.fn(async () => ({})) }),
}));

const mockCheckout = jest.fn();
const mockGuestBook = jest.fn();
jest.mock("@/api/vrc", () => ({
  ...jest.requireActual("@/api/vrc"),
  checkout: { get: (...a: unknown[]) => mockCheckout(...a) },
  guest: { book: (...a: unknown[]) => mockGuestBook(...a) },
  payments: { create: jest.fn(async () => ({ id: 1, status: "pending", provider_data: { test_mode: true } })) },
}));

const quote = { currency: "USD", days: 2, subtotal: "600", addon_amount: "0", service_fee: "60", tax: "30", total: "690", deposit: "300" };
const reply = {
  vehicle: { id: 7, name: "1965 Ford Mustang", image: null, city: "Boise", instant_book: true, drive_mode: "self_drive", min_renter_age: 25 },
  pickup_text: "Mar 10, 2031, 10:00 AM", return_text: "Mar 12, 2031, 10:00 AM", quote, available: true, problems: [],
  needs: { license: false, insurance: false, phone: false, name: true }, have: {}, hold_text: "", approval_text: "", qa_tools: false,
};

describe("wording", () => {
  test("an instant-book car never says it is charged only when approved", () => {
    expect(holdLine(true)).toBe(INSTANT_BOOK_TEXT);
    expect(INSTANT_BOOK_TEXT).not.toMatch(/only when/);
    expect(holdLine(false)).toBe(REQUEST_BOOK_TEXT);
    expect(holdLine(true, "Held until your license is checked.")).toBe("Held until your license is checked.");
  });
  test("a car with a neighborhood shows neighborhood and city, without the state", () => {
    expect(localityText({ neighborhood: "Hillcrest", city: "San Diego", state: "CA", country: "US" })).toBe("Hillcrest, San Diego");
    expect(localityText({ neighborhood: "", city: "San Diego", state: "CA", country: "US" })).toBe("San Diego, California");
  });
});

describe("going back from the card", () => {
  beforeEach(() => {
    resetRouter();
    forgetKept();
    mockCheckout.mockReset().mockResolvedValue(reply);
    mockGuestBook.mockReset().mockResolvedValue({
      booking: { id: 9, status: "awaiting_payment", can_pay: true, instant_book: true, expires_at: new Date(Date.now() + 1200000).toISOString() },
      trip_token: "tok", payment_window_minutes: 20,
    });
    setRoute("/booking/checkout", { vehicle: "7", start: "2031-03-10", end: "2031-03-12" });
  });

  test("the card step shows the deposit, and reopening returns to the same booking without a second one", async () => {
    const first = render(<CheckoutScreen />);
    fireEvent.changeText(await screen.findByLabelText("First name"), "Riley");
    fireEvent.changeText(screen.getByLabelText("Last name"), "Stone");
    fireEvent.changeText(screen.getByLabelText("Email"), "r@example.com");
    fireEvent.press(screen.getByRole("button", { name: "Continue" }));
    fireEvent(await screen.findByLabelText("I accept the Terms and Privacy Policy"), "valueChange", true);
    fireEvent.press(screen.getByRole("button", { name: "Continue to card" }));
    expect(await screen.findByText("$300 deposit held on your card")).toBeTruthy();
    expect(screen.getByText(INSTANT_BOOK_TEXT)).toBeTruthy();
    expect(mockGuestBook).toHaveBeenCalledTimes(1);

    first.unmount();
    render(<CheckoutScreen />);
    expect(await screen.findByText("$300 deposit held on your card")).toBeTruthy();
    expect(mockGuestBook).toHaveBeenCalledTimes(1);
  });
});
