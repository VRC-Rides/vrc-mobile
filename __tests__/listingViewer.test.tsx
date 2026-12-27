import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";

import ListingScreen from "../app/listing/[id]";
import { resetRouter, router, setRoute } from "../test-utils/routerMock";

jest.mock("@/auth/AuthContext", () => ({ useAuth: () => ({ user: { id: 1 } }) }));
let mockSeller = false;
let mockOffers: Record<string, unknown>[] = [];
const mockRespond = jest.fn();
jest.mock("@/api/vrc", () => ({
  ...jest.requireActual("@/api/vrc"),
  market: {
    get: async () => ({
      id: 9, title: "1977 Cadillac DeVille", city: "Boise", state: "ID", asking_price: "14900", currency: "USD", negotiable: true,
      status: "active", is_seller: mockSeller, images: [], title_status: "clean", transmission: "automatic",
      seller: { first_name: "Sam", verified: true, rating: null, review_count: 0 },
    }),
    listingOffers: async () => mockOffers,
    respond: (...a: unknown[]) => mockRespond(...a),
  },
  inbox: { start: jest.fn() },
}));
jest.mock("@/hooks/useSaved", () => ({ useSaved: () => ({ saved: false, toggle: jest.fn(), message: null }) }));

beforeEach(() => {
  resetRouter();
  setRoute("/listing/9", { id: "9" });
  mockSeller = false;
  mockOffers = [];
  mockRespond.mockReset().mockResolvedValue({});
});

test("the seller sees This is your listing with a Manage link, and no offer or question buttons", async () => {
  mockSeller = true;
  render(<ListingScreen />);
  expect(await screen.findByText("This is your listing.")).toBeTruthy();
  fireEvent.press(screen.getByRole("button", { name: "Manage listing and offers" }));
  expect(router.push).toHaveBeenCalledWith({ pathname: "/sell/[id]", params: { id: "9" } });
  expect(screen.queryByRole("button", { name: "Make an offer" })).toBeNull();
  expect(screen.queryByText("Ask a question")).toBeNull();
});

test("a buyer with an open offer sees it, not Make an offer, and can withdraw", async () => {
  mockOffers = [{ id: 4, status: "pending", made_by: "buyer", amount: "13500", currency: "USD" }];
  render(<ListingScreen />);
  expect(await screen.findByText("Your offer of $13,500 is waiting for the seller.")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Make an offer" })).toBeNull();
  fireEvent.press(screen.getByRole("button", { name: "Withdraw" }));
  await waitFor(() => expect(mockRespond).toHaveBeenCalledWith(4, "withdraw"));
});

test("a buyer whose offer was countered sees the counter with Answer", async () => {
  mockOffers = [{ id: 4, status: "pending", made_by: "seller", amount: "14200", currency: "USD" }];
  render(<ListingScreen />);
  expect(await screen.findByText("The seller countered: $14,200.")).toBeTruthy();
  fireEvent.press(screen.getByRole("button", { name: "Answer" }));
  expect(router.push).toHaveBeenCalledWith("/offers");
});

test("a buyer with no offer still gets Make an offer", async () => {
  render(<ListingScreen />);
  expect(await screen.findByRole("button", { name: "Make an offer" })).toBeTruthy();
});

test("with an open offer the hint reads Questions? Message the seller.; before one it says before you make an offer", async () => {
  mockOffers = [{ id: 4, status: "pending", made_by: "buyer", amount: "13500", currency: "USD" }];
  const { unmount } = render(<ListingScreen />);
  expect(await screen.findByText("Questions? Message the seller.")).toBeTruthy();
  expect(screen.queryByText(/before you make an offer/)).toBeNull();
  unmount();
  mockOffers = [];
  render(<ListingScreen />);
  expect(await screen.findByText("Message the seller before you make an offer.")).toBeTruthy();
});
