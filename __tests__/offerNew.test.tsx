import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";

import OfferScreen from "../app/offer/new";
import { resetRouter, setRoute } from "../test-utils/routerMock";

jest.mock("@/auth/AuthContext", () => ({ useAuth: () => ({ user: { id: 1 } }) }));

const mockMakeOffer = jest.fn(async () => ({ id: 1 }));
let mockNegotiable = true;
jest.mock("@/api/vrc", () => ({
  ...jest.requireActual("@/api/vrc"),
  market: {
    get: jest.fn(async () => ({
      id: 9, title: "1969 Camaro", city: "Dallas", state: "TX", asking_price: "14900", currency: "USD",
      negotiable: mockNegotiable,
    })),
    makeOffer: (...a: unknown[]) => (mockMakeOffer as (...x: unknown[]) => unknown)(...a),
  },
}));

beforeEach(() => {
  resetRouter();
  setRoute("/offer/new", { listing: "9" });
  mockMakeOffer.mockClear();
});

test("negotiable car: an empty box cannot be sent and never sends the asking price", async () => {
  mockNegotiable = true;
  render(<OfferScreen />);
  const send = await screen.findByRole("button", { name: "Send offer" });
  fireEvent.press(send);
  expect(mockMakeOffer).not.toHaveBeenCalled();
  expect(screen.getByText(/Enter your offer in dollars/)).toBeTruthy();

  for (const bad of ["0", "0.00", "-5", "abc", " "]) {
    fireEvent.changeText(screen.getByPlaceholderText("e.g. 14,200"), bad);
    fireEvent.press(screen.getByRole("button", { name: "Send offer" }));
    expect(mockMakeOffer).not.toHaveBeenCalled();
    expect(screen.getByText(/Enter your offer in dollars/)).toBeTruthy();
  }
});

test("negotiable car: a valid amount is sent", async () => {
  mockNegotiable = true;
  render(<OfferScreen />);
  fireEvent.changeText(await screen.findByPlaceholderText("e.g. 14,200"), "13500");
  const send = screen.getByRole("button", { name: "Send offer" });
  expect(send.props.accessibilityState.disabled).toBe(false);
  fireEvent.press(send);
  await waitFor(() => expect(mockMakeOffer).toHaveBeenCalledWith(9, "13500", ""));
});

test("fixed price car: the button names the asking price and sends it", async () => {
  mockNegotiable = false;
  render(<OfferScreen />);
  const send = await screen.findByRole("button", { name: "Offer the asking price, $14,900" });
  expect(send.props.accessibilityState.disabled).toBe(false);
  fireEvent.press(send);
  await waitFor(() => expect(mockMakeOffer).toHaveBeenCalledWith(9, "14900", ""));
});

test("the offer box has a dollar prefix, an example and the asking price; commas are accepted", async () => {
  mockNegotiable = true;
  render(<OfferScreen />);
  const box = await screen.findByPlaceholderText("e.g. 14,200");
  expect(screen.getByText("$")).toBeTruthy();
  expect(screen.getByText("Asking price $14,900.")).toBeTruthy();
  fireEvent.changeText(box, "13,500");
  fireEvent.press(screen.getByRole("button", { name: "Send offer" }));
  await waitFor(() => expect(mockMakeOffer).toHaveBeenCalledWith(9, "13500", ""));
});
