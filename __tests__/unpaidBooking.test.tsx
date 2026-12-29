import { fireEvent, render, screen } from "@testing-library/react-native";
import { act } from "react";

import CheckoutScreen, { forgetKept } from "../app/booking/checkout";
import { runStepBack } from "@/lib/stepBack";
import { resetRouter, setRoute } from "../test-utils/routerMock";

// The window is changed per test: no device is named, only a width, a height and a text scale.
const mockWin = { width: 411, height: 2000, fontScale: 1 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ ...mockWin, scale: 2.6 }),
}));

const mockStore = jest.fn();
jest.mock("@/auth/storage", () => ({
  setItem: (...a: unknown[]) => mockStore(...a),
  getItem: jest.fn(async () => null),
  setTokens: jest.fn(),
}));
jest.mock("@/auth/AuthContext", () => ({ useAuth: () => ({ user: null, refresh: jest.fn() }) }));
jest.mock("@/lib/tripToken", () => ({ saveTripToken: jest.fn(async () => undefined) }));
jest.mock("@stripe/stripe-react-native", () => ({
  useStripe: () => ({ initPaymentSheet: jest.fn(async () => ({})), presentPaymentSheet: jest.fn(async () => ({})) }),
}));
const mockCheckout = jest.fn();
const mockGuestBook = jest.fn();
const mockCancel = jest.fn(async () => ({ ok: true, refund_amount: "0" }));
jest.mock("@/api/vrc", () => ({
  ...jest.requireActual("@/api/vrc"),
  checkout: { get: (...a: unknown[]) => mockCheckout(...a) },
  guest: { book: (...a: unknown[]) => mockGuestBook(...a), sampleLicense: jest.fn() },
  bookings: { get: jest.fn(), create: jest.fn(), cancel: (...a: unknown[]) => (mockCancel as (...x: unknown[]) => unknown)(...a) },
  payments: { create: jest.fn(async () => ({ id: 1, status: "pending", provider_data: { test_mode: true } })) },
}));

const quote = { currency: "USD", days: 2, total: "690", subtotal: "600", addon_amount: "0", service_fee: "60", tax: "30", deposit: "0" };
const reply = (needs: Record<string, boolean>) => ({
  vehicle: { id: 7, name: "1965 Ford Mustang", image: null, city: "Boise", instant_book: true, drive_mode: "self_drive", min_renter_age: 25 },
  pickup_text: "Mar 10, 2031, 9:00 AM, Mountain time",
  return_text: "Mar 12, 2031, 9:00 AM, Mountain time",
  quote, available: true, problems: [],
  needs: { license: false, insurance: false, phone: true, name: true, ...needs },
  hold_text: "We hold $690.00 now.", approval_text: "", qa_tools: false,
});

const press = (name: string) => fireEvent.press(screen.getByRole("button", { name }));
const fillDetails = () => {
  fireEvent.changeText(screen.getByLabelText("First name"), "Riley");
  fireEvent.changeText(screen.getByLabelText("Last name"), "Stone");
  fireEvent.changeText(screen.getByLabelText("Email"), "r@example.com");
  fireEvent.changeText(screen.getByLabelText("Mobile phone"), "2085550100");
};


const booked = (id: number, expires = "2099-01-01T00:00:00Z") => ({
  booking: { id, status: "pending_payment", expires_at: expires, vehicle_name: "1965 Ford Mustang" },
  trip_token: `tok${id}`,
  trip_link: "",
});
const toCard = async () => {
  await screen.findByLabelText("First name");
  fillDetails();
  press("Continue");
  fireEvent.changeText(await screen.findByLabelText("Message to the owner (optional)"), "Hello");
  fireEvent(screen.getByRole("switch"), "valueChange", true);
  press("Continue to card");
  await screen.findByText("Your card");
};

beforeEach(() => {
  resetRouter();
  forgetKept();
  mockCheckout.mockReset();
  mockGuestBook.mockReset();
  mockCancel.mockClear();
  setRoute("/booking/checkout", { vehicle: "7", start: "2031-03-10", end: "2031-03-12" });
});

test("Back from the card returns to message and terms with everything kept, and continuing reuses the same booking", async () => {
  mockCheckout.mockResolvedValue(reply({}));
  mockGuestBook.mockResolvedValue(booked(41));
  render(<CheckoutScreen />);
  await toCard();
  act(() => {
    expect(runStepBack()).toBe(true);
  });
  expect((await screen.findByLabelText("Message to the owner (optional)")).props.value).toBe("Hello");
  press("Continue to card");
  await screen.findByText("Your card");
  expect(mockGuestBook).toHaveBeenCalledTimes(1);
  expect(mockCancel).not.toHaveBeenCalled();
});

test("the person's own unpaid booking never shows 'dates are taken' when they come back to the screen", async () => {
  mockCheckout.mockResolvedValue(reply({}));
  mockGuestBook.mockResolvedValue(booked(41));
  const first = render(<CheckoutScreen />);
  await toCard();
  first.unmount();
  // The server now holds the dates for that same booking, so it says they are not available.
  mockCheckout.mockResolvedValue({ ...reply({}), available: false, problems: ["These dates are taken."] });
  render(<CheckoutScreen />);
  expect(await screen.findByText("Your card")).toBeTruthy();
  expect(screen.queryByText(/dates are taken/)).toBeNull();
  expect(mockGuestBook).toHaveBeenCalledTimes(1);
});

test("changed dates cancel the old unpaid booking before the new one is made", async () => {
  mockCheckout.mockResolvedValue(reply({}));
  mockGuestBook.mockResolvedValueOnce(booked(41)).mockResolvedValueOnce(booked(42));
  const first = render(<CheckoutScreen />);
  await toCard();
  first.unmount();
  setRoute("/booking/checkout", { vehicle: "7", start: "2031-03-11", end: "2031-03-13" });
  render(<CheckoutScreen />);
  await toCard();
  expect(mockCancel).toHaveBeenCalledWith(41, expect.any(String), "tok41");
  expect(mockCancel.mock.invocationCallOrder[0]).toBeLessThan(mockGuestBook.mock.invocationCallOrder[1]!);
  expect(mockGuestBook).toHaveBeenCalledTimes(2);
});

test("when the time to pay ran out, it says so plainly and lets the person carry on", async () => {
  mockCheckout.mockResolvedValue(reply({}));
  mockGuestBook.mockResolvedValueOnce(booked(41, "2000-01-01T00:00:00Z")).mockResolvedValueOnce(booked(43));
  const first = render(<CheckoutScreen />);
  await toCard();
  first.unmount();
  render(<CheckoutScreen />);
  expect(await screen.findByText("Your time to pay ran out, so these dates were released. Check them and continue.")).toBeTruthy();
  await toCard();
  expect(mockGuestBook).toHaveBeenCalledTimes(2);
});
