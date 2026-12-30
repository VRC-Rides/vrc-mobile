import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { Alert } from "react-native";

import SellScreen from "../app/(tabs)/sell";
import { resetRouter } from "../test-utils/routerMock";

const mockTodo = jest.fn();
const mockRespond = jest.fn();
jest.mock("@/auth/AuthContext", () => ({ useAuth: () => ({ user: { id: 1, email: "owner@example.com" } }) }));
jest.mock("@/api/vrc", () => ({
  ...jest.requireActual("@/api/vrc"),
  me: { todo: (...a: unknown[]) => mockTodo(...a) },
  market: {
    mine: async () => [],
    myOffers: async () => ({
      results: [
        { id: 5, status: "pending", can_respond: true, amount: "100", currency: "USD", listing_title: "Falcon", viewer_party: "seller", made_by: "buyer", expires_at: "2027-01-01T00:00:00Z" },
      ],
    }),
    respond: (...a: unknown[]) => mockRespond(...a),
  },
  cars: { mine: async () => [] },
}));

beforeEach(() => {
  resetRouter();
  mockTodo.mockReset().mockResolvedValue({ items: [{ kind: "offer_to_answer", count: 1, label: "1 offer to answer", app_path: "/(tabs)/sell" }] });
  mockRespond.mockReset().mockResolvedValue({});
});

test("Needs you now is refreshed right after you answer an offer", async () => {
  render(<SellScreen />);
  await screen.findByText("1 offer to answer");
  const before = mockTodo.mock.calls.length;
  mockTodo.mockResolvedValue({ items: [] });
  const alert = jest.spyOn(Alert, "alert").mockImplementation(() => undefined);
  fireEvent.press(await screen.findByRole("button", { name: "Decline" }));
  (alert.mock.calls[0]?.[2] as { text: string; onPress?: () => void }[]).find((b) => b.text === "Decline offer")?.onPress?.();
  await waitFor(() => expect(mockRespond).toHaveBeenCalled());
  await waitFor(() => expect(mockTodo.mock.calls.length).toBeGreaterThan(before));
  await waitFor(() => expect(screen.queryByText("1 offer to answer")).toBeNull());
});
