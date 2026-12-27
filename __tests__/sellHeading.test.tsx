import { render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";

import SellScreen from "../app/(tabs)/sell";
import { resetRouter } from "../test-utils/routerMock";

jest.mock("@/auth/AuthContext", () => ({ useAuth: () => ({ user: { id: 1, email: "owner@example.com" } }) }));
jest.mock("@/api/vrc", () => ({
  ...jest.requireActual("@/api/vrc"),
  me: { todo: async () => ({ items: [] }) },
  market: {
    mine: async () => [],
    myOffers: async () => ({
      results: [
        { id: 5, listing: 3, status: "pending", can_respond: false, amount: "100", currency: "USD", listing_title: "Falcon", viewer_party: "seller", made_by: "seller", expires_at: "2027-01-01T00:00:00Z" },
      ],
    }),
    get: async () => ({ images: [] }),
  },
  cars: { mine: async () => [] },
}));

beforeEach(resetRouter);

test("the Offers received heading has room below it, so it does not touch the rule of the first card", async () => {
  render(<SellScreen />);
  const heading = await screen.findByText("Offers received");
  const style = StyleSheet.flatten(heading.props.style) as { paddingBottom?: number; marginBottom?: number };
  expect((style.paddingBottom ?? 0) + (style.marginBottom ?? 0)).toBeGreaterThan(0);
});
