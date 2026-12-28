import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { Alert } from "react-native";

import GuestTripScreen from "../app/trip/[token]";
import { apiGet } from "@/api/client";
import { resetRouter, router, setRoute } from "../test-utils/routerMock";

let mockUser: Record<string, unknown> | null = null;
const mockRefresh = jest.fn(async () => undefined);
jest.mock("@/auth/AuthContext", () => ({ useAuth: () => ({ user: mockUser, refresh: mockRefresh }) }));
const mockSetTokens = jest.fn();
jest.mock("@/auth/storage", () => ({
  setTokens: (...a: unknown[]) => mockSetTokens(...a),
  getAccessToken: jest.fn(async () => "real-login-token"),
  getRefreshToken: jest.fn(async () => null),
  clearTokens: jest.fn(),
}));
const mockSave = jest.fn(async (..._a: unknown[]) => undefined);
jest.mock("@/lib/tripToken", () => ({ saveTripToken: (...a: unknown[]) => mockSave(...a) }));
jest.mock("@stripe/stripe-react-native", () => ({
  useStripe: () => ({ initPaymentSheet: jest.fn(async () => ({})), presentPaymentSheet: jest.fn(async () => ({})) }),
}));

const mockTrip = jest.fn();
const mockKeep = jest.fn();
const mockClaim = jest.fn();
const mockSampleLicense = jest.fn();
const mockSampleInsurance = jest.fn();
const mockReplace = jest.fn();
const mockPreview = jest.fn();
const mockCancel = jest.fn();
const mockSend = jest.fn();
jest.mock("@/api/vrc", () => ({
  ...jest.requireActual("@/api/vrc"),
  guest: {
    trip: (...a: unknown[]) => mockTrip(...a),
    keep: (...a: unknown[]) => mockKeep(...a),
    claim: (...a: unknown[]) => mockClaim(...a),
    sampleLicense: (...a: unknown[]) => mockSampleLicense(...a),
    replace: (...a: unknown[]) => mockReplace(...a),
  },
  bookings: {
    requirements: jest.fn(async () => ({ blockers: ["Add your driver license.", "Add insurance."] })),
    sampleInsurance: (...a: unknown[]) => mockSampleInsurance(...a),
    cancelPreview: (...a: unknown[]) => mockPreview(...a),
    cancel: (...a: unknown[]) => mockCancel(...a),
  },
  inbox: {
    messages: jest.fn(async () => [{ id: 1, body: "Hello renter", created_at: "2031-03-01T10:00:00Z", is_mine: false, sender_name: "Sam" }]),
    send: (...a: unknown[]) => mockSend(...a),
    start: jest.fn(),
  },
}));

const trip = (over: Record<string, unknown> = {}) => ({
  booking: {
    id: 9, status: "held", vehicle_name: "1965 Ford Mustang", city: "Boise", currency: "USD", days: 2, subtotal: "600",
    total_amount: "690", deposit_amount: "0", addon_amount: "0", service_fee: "0", tax_amount: "0", timezone: "America/Boise",
    start_at: "2031-03-10T16:00:00Z", end_at: "2031-03-12T16:00:00Z", expires_at: "2031-03-09T16:00:00Z",
    pickup_text: "Mar 10, 2031, 10:00 AM, Mountain time", return_text: "Mar 12, 2031, 10:00 AM, Mountain time",
    awaiting: ["owner"], instant_book: false, can_pay: false, refund_amount: "0", cancelled_by: "",
  },
  payment: null, license_status: "approved", insurance_status: null, conversation_id: 4, can_cancel: true,
  can_add_password: true, link_proven: true, qa_tools: false, email_hint: "r***@example.com", ...over,
});

beforeEach(() => {
  resetRouter();
  setRoute("/trip/tok123", { token: "tok123" });
  mockUser = null;
  for (const m of [mockTrip, mockKeep, mockClaim, mockReplace, mockPreview, mockCancel, mockSend, mockSave, mockSetTokens, mockRefresh]) m.mockClear();
  mockTrip.mockResolvedValue(trip());
});

test("opens the trip from the token: status, what it waits for, documents, messages, and keeps the token", async () => {
  render(<GuestTripScreen />);
  expect(await screen.findByText("1965 Ford Mustang")).toBeTruthy();
  expect(screen.getByText("Card held, waiting for approval: the owner.")).toBeTruthy();
  expect(screen.getByText("Mar 10, 2031, 10:00 AM, Mountain time")).toBeTruthy();
  expect(screen.getByText("Driver's license")).toBeTruthy();
  expect(screen.getByText("Approved")).toBeTruthy();
  expect(await screen.findByText("Hello renter")).toBeTruthy();
  expect(mockTrip).toHaveBeenCalledWith("tok123");
  expect(mockSave).toHaveBeenCalledWith(9, "tok123", "1965 Ford Mustang");
});

test("a link that does not open says so plainly", async () => {
  mockTrip.mockRejectedValue(new Error("This link has expired."));
  render(<GuestTripScreen />);
  expect(await screen.findByText("This trip link did not open")).toBeTruthy();
});

test("sending a message uses the trip token", async () => {
  mockSend.mockResolvedValue({ id: 2 });
  render(<GuestTripScreen />);
  await screen.findByText("Hello renter");
  fireEvent.changeText(screen.getByLabelText("Message"), "Is the car manual?");
  fireEvent.press(screen.getByRole("button", { name: "Send" }));
  await waitFor(() => expect(mockSend).toHaveBeenCalledWith(4, "Is the car manual?", "tok123"));
});

test("cancel shows the refund first, with the trip token on both calls", async () => {
  mockPreview.mockResolvedValue({ paid_amount: "690", refund_amount: "690", refund_percent: "100", currency: "USD", rule: "Full refund." });
  mockCancel.mockResolvedValue({ ok: true, refund_amount: "690" });
  const alert = jest.spyOn(Alert, "alert").mockImplementation(() => undefined);
  render(<GuestTripScreen />);
  fireEvent.press(await screen.findByRole("button", { name: "See refund and cancel" }));
  expect(await screen.findByText("Refund (100%)")).toBeTruthy();
  expect(mockPreview).toHaveBeenCalledWith(9, "tok123");
  fireEvent.press(screen.getByRole("button", { name: "Cancel booking" }));
  const confirm = alert.mock.calls[0]?.[2]?.find((b) => b.text === "Cancel booking");
  await act(async () => void (await confirm?.onPress?.()));
  expect(mockCancel).toHaveBeenCalledWith(9, "", "tok123");
  alert.mockRestore();
});

test("cancel is not offered when the trip cannot be cancelled", async () => {
  mockTrip.mockResolvedValue(trip({ can_cancel: false }));
  render(<GuestTripScreen />);
  await screen.findByText("1965 Ford Mustang");
  expect(screen.queryByRole("button", { name: "See refund and cancel" })).toBeNull();
});

test("the replace link action stores the new token and opens the trip with it", async () => {
  mockReplace.mockResolvedValue({ trip_token: "newtok" });
  const alert = jest.spyOn(Alert, "alert").mockImplementation(() => undefined);
  render(<GuestTripScreen />);
  fireEvent.press(await screen.findByRole("button", { name: "Get a new private link" }));
  const go = alert.mock.calls[0]?.[2]?.find((b) => b.text === "Get a new link");
  await act(async () => void (await go?.onPress?.()));
  expect(mockReplace).toHaveBeenCalledWith("tok123");
  expect(mockSave).toHaveBeenCalledWith(9, "newtok", "1965 Ford Mustang");
  await waitFor(() => expect(mockTrip).toHaveBeenLastCalledWith("newtok"));
  alert.mockRestore();
});

describe("Add a password to keep your trips", () => {
  const fill = async (): Promise<void> => {
    render(<GuestTripScreen />);
    fireEvent.changeText(await screen.findByLabelText("Password"), "longenough1");
    fireEvent.press(screen.getByRole("button", { name: "Keep my trips" }));
  };

  test("email_sent says we emailed a link", async () => {
    mockKeep.mockResolvedValue({ status: "email_sent" });
    await fill();
    expect(await screen.findByText("We sent an email to finish.")).toBeTruthy();
    expect(mockKeep).toHaveBeenCalledWith("tok123", "longenough1");
  });

  test("account_created signs in with the returned tokens", async () => {
    mockKeep.mockResolvedValue({ status: "account_created", access: "A", refresh: "R" });
    await fill();
    await waitFor(() => expect(mockSetTokens).toHaveBeenCalledWith("A", "R"));
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith({ pathname: "/booking/[id]", params: { id: "9" } }));
    expect(mockRefresh).toHaveBeenCalled();
  });

  test("an unproven link shows a button that emails a link, with no password field", async () => {
    mockTrip.mockResolvedValue(trip({ link_proven: false }));
    mockKeep.mockResolvedValue({ status: "email_sent" });
    render(<GuestTripScreen />);
    fireEvent.press(await screen.findByRole("button", { name: "Add a password" }));
    expect(screen.queryByLabelText("Password")).toBeNull();
    expect(await screen.findByText("We sent an email to finish.")).toBeTruthy();
    expect(mockKeep).toHaveBeenCalledWith("tok123", undefined);
  });

  test("a short password is refused before anything is sent", async () => {
    render(<GuestTripScreen />);
    fireEvent.changeText(await screen.findByLabelText("Password"), "short");
    fireEvent.press(screen.getByRole("button", { name: "Keep my trips" }));
    expect(await screen.findByText("Use at least 8 characters.")).toBeTruthy();
    expect(mockKeep).not.toHaveBeenCalled();
  });

  test("logged in, the trip can be added to the account with the claim call", async () => {
    mockUser = { id: 1 };
    mockClaim.mockResolvedValue({ status: "added", booking_id: 9 });
    render(<GuestTripScreen />);
    fireEvent.press(await screen.findByRole("button", { name: "Add this trip to my account" }));
    await waitFor(() => expect(mockClaim).toHaveBeenCalledWith("tok123"));
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith({ pathname: "/booking/[id]", params: { id: "9" } }));
  });
});

test("Use sample documents shows only when qa_tools is true and sends both samples with the trip token", async () => {
  mockTrip.mockResolvedValue(trip({ license_status: null, insurance_status: null, qa_tools: true }));
  mockSampleLicense.mockResolvedValue({});
  mockSampleInsurance.mockResolvedValue({});
  render(<GuestTripScreen />);
  fireEvent.press(await screen.findByRole("button", { name: "Use sample documents" }));
  await waitFor(() => expect(mockSampleLicense).toHaveBeenCalledWith("tok123"));
  expect(mockSampleInsurance).toHaveBeenCalledWith(9, "tok123");
});

test("no sample button outside QA", async () => {
  mockTrip.mockResolvedValue(trip({ license_status: null, qa_tools: false }));
  render(<GuestTripScreen />);
  await screen.findByText("1965 Ford Mustang");
  expect(screen.queryByRole("button", { name: "Use sample documents" })).toBeNull();
});

describe("guest calls carry the trip token and never the login", () => {
  const realFetch = global.fetch;
  afterEach(() => {
    global.fetch = realFetch;
  });

  test("Authorization is 'Trip <token>' and a 401 does not start a login refresh", async () => {
    const fetchMock = jest.fn().mockResolvedValue({
      ok: false, status: 401, headers: { get: () => "application/json" }, json: async () => ({ detail: "Nope" }),
    });
    global.fetch = fetchMock as never;
    await expect(apiGet("/api/guest/trip/", { trip: "tok123" })).rejects.toMatchObject({ status: 401 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect((fetchMock.mock.calls[0][1] as { headers: Record<string, string> }).headers.Authorization).toBe("Trip tok123");
  });
});
