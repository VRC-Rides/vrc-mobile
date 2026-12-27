import { render, screen } from "@testing-library/react-native";

import OffersScreen from "../app/offers";
import { resetRouter } from "../test-utils/routerMock";

let mockOffers: Record<string, unknown>[] = [];
jest.mock("@/api/vrc", () => ({
  ...jest.requireActual("@/api/vrc"),
  market: { myOffers: async () => mockOffers, get: async () => ({ images: [], asking_price: "14900" }) },
}));

const base = {
  listing: 9, listing_title: "1977 Cadillac DeVille Coupe", listing_status: "active", currency: "USD", message: "",
  expires_at: "2099-01-01T00:00:00Z", viewer_party: "buyer", can_respond: false, contacts: null, buyer_name: "Riley",
};

beforeEach(() => resetRouter());

test("an offer that was countered folds under the live counter-offer", async () => {
  mockOffers = [
    { ...base, id: 8, parent: 7, made_by: "seller", amount: "14200", status: "pending", can_respond: true },
    { ...base, id: 7, parent: null, made_by: "buyer", amount: "13500", status: "countered" },
  ];
  render(<OffersScreen />);
  expect(await screen.findByText("Replaced by the counter-offer above")).toBeTruthy();
  expect(screen.getAllByText("1977 Cadillac DeVille Coupe")).toHaveLength(1);
});

test("a countered offer with no live counter still shows as its own card", async () => {
  mockOffers = [{ ...base, id: 7, parent: null, made_by: "buyer", amount: "13500", status: "countered" }];
  render(<OffersScreen />);
  expect(await screen.findByText("1977 Cadillac DeVille Coupe")).toBeTruthy();
  expect(screen.queryByText("Replaced by the counter-offer above")).toBeNull();
});
