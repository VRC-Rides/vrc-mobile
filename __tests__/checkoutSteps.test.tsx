import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { act } from "react";
import { BackHandler } from "react-native";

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
jest.mock("@/api/vrc", () => ({
  ...jest.requireActual("@/api/vrc"),
  checkout: { get: (...a: unknown[]) => mockCheckout(...a) },
  guest: { book: (...a: unknown[]) => mockGuestBook(...a), sampleLicense: jest.fn() },
  bookings: { get: jest.fn(), create: jest.fn() },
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
const stepOf = () => screen.getByText(/^Step \d+ of \d+$/).props.children as string;

beforeEach(() => {
  resetRouter();
  forgetKept();
  mockStore.mockReset();
  mockCheckout.mockReset();
  mockGuestBook.mockReset();
  mockWin.width = 411;
  mockWin.height = 2000;
  mockWin.fontScale = 1;
  setRoute("/booking/checkout", { vehicle: "7", start: "2031-03-10", end: "2031-03-12" });
});

test("Back goes one step at a time, from the message to the license to the details, then leaves", async () => {
  mockCheckout.mockResolvedValue(reply({ license: true, insurance: true }));
  render(<CheckoutScreen />);
  await screen.findByLabelText("First name");
  fillDetails();
  press("Continue");
  await screen.findByLabelText("License number");
  expect(stepOf()).toBe("Step 2 of 5");
  fireEvent.changeText(screen.getByLabelText("License number"), "ID1234567");
  fireEvent.changeText(screen.getByLabelText("State or province (2 letters)"), "id");
  // The header Back arrow and the Android Back button take the same step.
  act(() => {
    expect(runStepBack()).toBe(true);
  });
  expect(await screen.findByLabelText("First name")).toBeTruthy();
  expect(stepOf()).toBe("Step 1 of 5");
  // What was typed is still there.
  expect(screen.getByLabelText("First name").props.value).toBe("Riley");
  expect(screen.getByLabelText("Email").props.value).toBe("r@example.com");
  // On the first step Back is not taken, so the screen goes back to the guest choice.
  expect(runStepBack()).toBe(false);
  press("Continue");
  expect((await screen.findByLabelText("License number")).props.value).toBe("ID1234567");
  expect(screen.getByLabelText("State or province (2 letters)").props.value).toBe("ID");
});

test("the Android Back button takes the same step", async () => {
  const listen = jest.spyOn(BackHandler, "addEventListener");
  mockCheckout.mockResolvedValue(reply({ license: true }));
  render(<CheckoutScreen />);
  await screen.findByLabelText("First name");
  fillDetails();
  press("Continue");
  await screen.findByLabelText("License number");
  const hardwareBack = listen.mock.calls[listen.mock.calls.length - 1]![1] as () => boolean;
  act(() => {
    expect(hardwareBack()).toBe(true);
  });
  expect(await screen.findByLabelText("First name")).toBeTruthy();
});

test("the license is held in memory only: nothing is written to the device", async () => {
  mockCheckout.mockResolvedValue(reply({ license: true }));
  render(<CheckoutScreen />);
  await screen.findByLabelText("First name");
  fillDetails();
  press("Continue");
  fireEvent.changeText(await screen.findByLabelText("License number"), "SECRETLICENSE99");
  act(() => {
    runStepBack();
  });
  await screen.findByLabelText("First name");
  press("Continue");
  await screen.findByLabelText("License number");
  expect(JSON.stringify(mockStore.mock.calls)).not.toContain("SECRETLICENSE99");
  expect(mockStore).not.toHaveBeenCalled();
});

test("the car, the dates and the total are on every step, and the step button is always there", async () => {
  mockCheckout.mockResolvedValue(reply({ license: true, insurance: true }));
  render(<CheckoutScreen />);
  await screen.findByLabelText("First name");
  for (let i = 0; i < 2; i += 1) {
    expect(screen.getByText("1965 Ford Mustang")).toBeTruthy();
    expect(screen.getByText("$690")).toBeTruthy();
    expect(screen.getByText(/Mar 10, 2031, 9:00 AM to Mar 12, 2031, [0-9:]+ [AP]M, Mountain time/)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Continue" })).toBeTruthy();
    if (i === 0) {
      fillDetails();
      press("Continue");
      await screen.findByLabelText("License number");
    }
  }
});

describe("the number of steps follows the room the person has", () => {
  const stepsAt = async (width: number, height: number, fontScale: number): Promise<number> => {
    mockWin.width = width;
    mockWin.height = height;
    mockWin.fontScale = fontScale;
    mockCheckout.mockResolvedValue(reply({ license: true, insurance: true }));
    const view = render(<CheckoutScreen />);
    await screen.findByLabelText("First name");
    const n = Number(stepOf().split(" of ")[1]);
    view.unmount();
    return n;
  };

  test("a tall window needs fewer steps than a short one, and larger text needs more, with the same questions", async () => {
    const tall = await stepsAt(390, 2000, 1);
    const medium = await stepsAt(390, 800, 1);
    const short = await stepsAt(390, 380, 1);
    const big = await stepsAt(390, 800, 2);
    expect(tall).toBe(5);
    expect(medium).toBeGreaterThanOrEqual(tall);
    expect(short).toBeGreaterThan(medium);
    expect(big).toBeGreaterThan(medium);
  });

  test("changing the height step by step never loses a question or shows an empty step", async () => {
    let last = Infinity;
    for (const h of [2000, 1500, 1100, 900, 700, 550, 420, 340]) {
      const n = await stepsAt(390, h, 1);
      expect(n).toBeGreaterThanOrEqual(5);
      last = Math.min(last, n);
    }
    expect(last).toBe(5);
  });

  test("with a short window the details are asked a few at a time, none dropped", async () => {
    mockWin.height = 420;
    mockCheckout.mockResolvedValue(reply({ license: true }));
    render(<CheckoutScreen />);
    await screen.findByLabelText("First name");
    expect(screen.queryByLabelText("Email")).toBeNull();
    expect(Number(stepOf().split(" of ")[1])).toBeGreaterThan(4);
    fireEvent.changeText(screen.getByLabelText("First name"), "Riley");
    fireEvent.changeText(screen.getByLabelText("Last name"), "Stone");
    press("Continue");
    fireEvent.changeText(await screen.findByLabelText("Email"), "r@example.com");
    press("Continue");
    fireEvent.changeText(await screen.findByLabelText("Mobile phone"), "2085550100");
    press("Continue");
    // The next step is the first of the license, with its note.
    expect(await screen.findByText(/Needed to drive this car/)).toBeTruthy();
    // Back returns through the same small steps, with the answers kept.
    act(() => {
      runStepBack();
    });
    expect((await screen.findByLabelText("Mobile phone")).props.value).toBe("2085550100");
    act(() => {
      runStepBack();
    });
    expect((await screen.findByLabelText("Email")).props.value).toBe("r@example.com");
  });
});

test("a taken time says so on the checkout and offers the closest dates and other cars, which keep the dates and times", async () => {
  mockCheckout.mockResolvedValue({
    ...reply({}),
    available: false,
    problems: ["This car is taken at that time."],
    nearest: [{ start_date: "2031-03-08", start_time: "09:00", end_date: "2031-03-10", end_time: "09:00", text: "Mar 8 to Mar 10", when: "before" }],
    alternatives: [{ id: 9, name: "1969 Camaro", year: 1969, make: "Chevrolet", model: "Camaro", city: "Boise", state: "ID", country: "US", currency: "USD", daily_rate: "250", distance_text: "5 miles from you", neighborhood: "North End", images: [] }],
  });
  const { router } = require("../test-utils/routerMock");
  render(<CheckoutScreen />);
  expect(await screen.findByText("This car is taken at that time.")).toBeTruthy();
  fireEvent.press(screen.getByRole("button", { name: /Mar 8, 2031, 9:00 AM to Mar 10, 2031, 9:00 AM/ }));
  expect(router.replace).toHaveBeenCalledWith({
    pathname: "/booking/checkout",
    params: expect.objectContaining({ start: "2031-03-08", end: "2031-03-10", startTime: "09:00", endTime: "09:00" }),
  });
  expect(screen.getByText(/5 miles from you/)).toBeTruthy();
  expect(screen.getByText("$250 a day")).toBeTruthy();
  fireEvent.press(screen.getByRole("button", { name: /1969 Chevrolet Camaro/ }));
  expect(router.push).toHaveBeenCalledWith({
    pathname: "/vehicle/[id]",
    params: expect.objectContaining({ id: "9", start: "2031-03-10", end: "2031-03-12" }),
  });
  await waitFor(() => expect(mockGuestBook).not.toHaveBeenCalled());
});
