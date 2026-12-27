import { render, screen, waitFor } from "@testing-library/react-native";

import PaymentScreen from "../app/booking/payment";
import { resetRouter, setRoute } from "../test-utils/routerMock";

const mockInit = jest.fn(async () => ({}));
const mockPresent = jest.fn(async () => ({}));
jest.mock("@stripe/stripe-react-native", () => ({
  useStripe: () => ({ initPaymentSheet: mockInit, presentPaymentSheet: mockPresent }),
}));

const mockCreate = jest.fn();
jest.mock("@/api/vrc", () => ({
  ...jest.requireActual("@/api/vrc"),
  bookings: {
    get: jest.fn(async () => ({
      id: 5, can_pay: true, vehicle_name: "Dodge", start_at: "2027-01-03T10:00:00Z", end_at: "2027-01-05T10:00:00Z",
      timezone: "America/Boise", currency: "USD", days: 2, subtotal: "300", addon_amount: "0", service_fee: "0",
      tax_amount: "0", total_amount: "300", deposit_amount: "0", cancellation_policy: "flexible", status: "awaiting_payment",
    })),
  },
  payments: { create: (...a: unknown[]) => mockCreate(...a) },
}));

beforeEach(() => {
  resetRouter();
  setRoute("/booking/payment", { bookingId: "5" });
  mockInit.mockClear();
  mockPresent.mockClear();
  mockCreate.mockReset();
  mockCreate.mockResolvedValue({ provider_data: { client_secret: "pi_1_secret_x" } });
});

test("a build without a Stripe key says so and never opens the payment sheet", async () => {
  delete process.env.EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY;
  render(<PaymentScreen />);
  await waitFor(() => expect(screen.getByText(/Payments are not set up in this version of the app/)).toBeTruthy());
  expect(screen.queryByRole("button", { name: "Pay securely" })).toBeNull();
  expect(mockInit).not.toHaveBeenCalled();
  expect(mockPresent).not.toHaveBeenCalled();
});

test("with a Stripe key the pay button works as before", async () => {
  process.env.EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY = "pk_test_x";
  render(<PaymentScreen />);
  await waitFor(() => expect(mockInit).toHaveBeenCalled());
  expect(screen.getByRole("button", { name: "Pay securely" })).toBeTruthy();
  delete process.env.EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY;
});
