import { render, screen } from "@testing-library/react-native";

import InboxScreen from "../app/(tabs)/inbox";
import { resetRouter } from "../test-utils/routerMock";

jest.mock("@/auth/AuthContext", () => ({ useAuth: () => ({ user: { id: 1 } }) }));
jest.mock("@/api/vrc", () => ({
  ...jest.requireActual("@/api/vrc"),
  inbox: {
    list: async () => [
      { id: 1, subject: { type: "sale_listing", id: 9, title: "1977 Cadillac DeVille Coupe" }, other_party: { id: 2, first_name: "Sam" }, unread_count: 0, last_message: "Is it still available?", last_message_mine: true, last_message_at: "2026-12-20T10:00:00Z", blocked: false },
      { id: 2, subject: { type: "sale_listing", id: 8, title: "1979 Mercury Cougar XR-7" }, other_party: { id: 3, first_name: "Ana" }, unread_count: 1, last_message: "Yes it is.", last_message_mine: false, last_message_at: "2026-12-21T10:00:00Z", blocked: false },
    ],
  },
}));

beforeEach(() => resetRouter());

test("a last message I sent starts with You:", async () => {
  render(<InboxScreen />);
  expect(await screen.findByText("You: Is it still available?")).toBeTruthy();
  expect(screen.getByText("Yes it is.")).toBeTruthy();
});
