import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";

import { CardStep } from "@/components/CardStep";

const mockPresent = jest.fn();
jest.mock("@stripe/stripe-react-native", () => ({
  useStripe: () => ({ initPaymentSheet: jest.fn(async () => ({})), presentPaymentSheet: (...a: unknown[]) => mockPresent(...a) }),
}));

const mockCreate = jest.fn();
const mockStatus = jest.fn();
const mockTestPay = jest.fn();
const mockGet = jest.fn();
jest.mock("@/api/vrc", () => ({
  ...jest.requireActual("@/api/vrc"),
  payments: {
    create: (...a: unknown[]) => mockCreate(...a),
    status: (...a: unknown[]) => mockStatus(...a),
    testPay: (...a: unknown[]) => mockTestPay(...a),
  },
  bookings: { get: (...a: unknown[]) => mockGet(...a) },
}));

const inMinutes = (m: number): string => new Date(Date.now() + m * 60000).toISOString();
const booking = (over: Record<string, unknown> = {}) =>
  ({ id: 5, status: "awaiting_payment", can_pay: true, expires_at: inMinutes(18), hold_text: "We hold $690.00 now. You are charged only when your booking is approved.", ...over }) as never;
const testPayment = (id = 1) => ({ id, status: "pending", provider_data: { test_mode: true } });

beforeEach(() => {
  for (const m of [mockPresent, mockCreate, mockStatus, mockTestPay, mockGet]) m.mockReset();
  mockStatus.mockResolvedValue({});
  mockGet.mockResolvedValue({ id: 5, status: "held" });
  process.env.EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY = "pk_test_x";
});
afterEach(() => {
  delete process.env.EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY;
});

test("the hold text sits above the pay button, and the time left is shown", async () => {
  mockCreate.mockResolvedValue({ id: 1, status: "pending", provider_data: { client_secret: "s" } });
  render(<CardStep booking={booking()} onDone={jest.fn()} />);
  const pay = await screen.findByRole("button", { name: "Pay securely" });
  await waitFor(() => expect(pay.props.accessibilityState.disabled).toBe(false));
  expect(screen.getByText(/We hold \$690\.00 now/)).toBeTruthy();
  expect(screen.getByText(/Time left to give your card: 1[78]:/)).toBeTruthy();
  expect(screen.queryByText("Test payment, no real money")).toBeNull();
  expect(screen.queryByRole("button", { name: "Pay (test)" })).toBeNull();
});

test("test mode shows the test box with Pay (test) and Decline (test), never Stripe", async () => {
  mockCreate.mockResolvedValue(testPayment());
  render(<CardStep booking={booking()} onDone={jest.fn()} />);
  expect(await screen.findByText("Test payment, no real money")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Pay (test)" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "Decline (test)" })).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Pay securely" })).toBeNull();
});

test("Pay (test) calls test_pay with success, syncs, and finishes with the held booking", async () => {
  mockCreate.mockResolvedValue(testPayment(7));
  mockTestPay.mockResolvedValue({ id: 7, status: "authorized" });
  const done = jest.fn();
  render(<CardStep booking={booking()} tripToken="tok" onDone={done} />);
  const pay = await screen.findByRole("button", { name: "Pay (test)" });
  await waitFor(() => expect(pay.props.accessibilityState.disabled).toBe(false));
  fireEvent.press(pay);
  await waitFor(() => expect(done).toHaveBeenCalledWith({ id: 5, status: "held" }));
  expect(mockTestPay).toHaveBeenCalledWith(7, "success", "tok");
  expect(mockStatus).toHaveBeenCalledWith(7, "tok");
});

test("double taps run the card action once", async () => {
  mockCreate.mockResolvedValue(testPayment(7));
  let release!: () => void;
  mockTestPay.mockReturnValue(new Promise((r) => (release = () => r({ id: 7, status: "authorized" }))));
  render(<CardStep booking={booking()} onDone={jest.fn()} />);
  const pay = await screen.findByRole("button", { name: "Pay (test)" });
  await waitFor(() => expect(pay.props.accessibilityState.disabled).toBe(false));
  fireEvent.press(pay);
  fireEvent.press(pay);
  fireEvent.press(pay);
  expect(mockTestPay).toHaveBeenCalledTimes(1);
  await act(async () => release());
});

test("a declined test card says so and gets a new payment with a new Idempotency-Key", async () => {
  mockCreate.mockResolvedValueOnce(testPayment(1)).mockResolvedValueOnce(testPayment(2));
  mockTestPay.mockResolvedValue({ id: 1, status: "failed" });
  const done = jest.fn();
  render(<CardStep booking={booking()} onDone={done} />);
  const decline = await screen.findByRole("button", { name: "Decline (test)" });
  await waitFor(() => expect(decline.props.accessibilityState.disabled).toBe(false));
  fireEvent.press(decline);
  expect(await screen.findByText("Your card was declined, so nothing was charged. Your dates are kept while the time lasts: try another card.")).toBeTruthy();
  expect(mockTestPay).toHaveBeenCalledWith(1, "decline", undefined);
  await waitFor(() => expect(mockCreate).toHaveBeenCalledTimes(2));
  expect(mockCreate.mock.calls[0][1]).toBe("pay-5-0");
  expect(mockCreate.mock.calls[1][1]).toBe("pay-5-1");
  expect(done).not.toHaveBeenCalled();
});

test("a Stripe card that is declined gets another try", async () => {
  mockCreate.mockResolvedValue({ id: 1, status: "pending", provider_data: { client_secret: "s" } });
  mockPresent.mockResolvedValue({ error: { code: "Failed", message: "Your card was declined." } });
  render(<CardStep booking={booking()} onDone={jest.fn()} />);
  const pay = await screen.findByRole("button", { name: "Pay securely" });
  await waitFor(() => expect(pay.props.accessibilityState.disabled).toBe(false));
  fireEvent.press(pay);
  expect(await screen.findByText(/Your card was declined\. Try another card\./)).toBeTruthy();
  await waitFor(() => expect(mockCreate).toHaveBeenCalledTimes(2));
});

test("when the card-step timer runs out the card form is replaced by a plain message", async () => {
  mockCreate.mockResolvedValue(testPayment());
  render(<CardStep booking={booking({ expires_at: inMinutes(-1) })} onDone={jest.fn()} />);
  expect(await screen.findByText(/The time to give your card ran out/)).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Pay (test)" })).toBeNull();
  expect(mockCreate).not.toHaveBeenCalled();
});
