import { render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";

import SellScreen from "../app/(tabs)/sell";
import { resetRouter } from "../test-utils/routerMock";

jest.mock("@/auth/AuthContext", () => ({ useAuth: () => ({ user: { id: 1, email: "owner@example.com" } }) }));
jest.mock("@/api/vrc", () => ({
  ...jest.requireActual("@/api/vrc"),
  me: {
    todo: async () => ({
      items: [{ kind: "booking_request", count: 2, label: "2 booking requests to answer", app_path: "/(tabs)/trips" }],
    }),
  },
  market: { mine: async () => [], myOffers: async () => [] },
  cars: {
    mine: async () => [
      { id: 1, year: 1964, make: "Ford", model: "Falcon", daily_rate: "95", currency: "USD", is_listed: true },
    ],
  },
}));

beforeEach(resetRouter);

test("the to-do list on the Sell tab sits inside the page margin, not against the screen edge", async () => {
  render(<SellScreen />);
  const label = await screen.findByText("2 booking requests to answer");
  let padded = false;
  for (let n = label.parent; n; n = n.parent) {
    const s = StyleSheet.flatten(n.props?.style) as { paddingHorizontal?: number; paddingLeft?: number } | undefined;
    if (s && ((s.paddingHorizontal ?? 0) > 0 || (s.paddingLeft ?? 0) > 0)) padded = true;
  }
  expect(padded).toBe(true);
});
