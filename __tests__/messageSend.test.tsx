import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";

import MessageScreen from "../app/messages/[id]";
import { resetRouter, setRoute } from "../test-utils/routerMock";

const mockSend = jest.fn();
const mockMessages = jest.fn();
jest.mock("@/auth/AuthContext", () => ({ useAuth: () => ({ user: { id: 1 } }) }));
jest.mock("@/api/vrc", () => ({
  ...jest.requireActual("@/api/vrc"),
  inbox: {
    get: async () => ({ id: 3, blocked: false, subject: { title: "1979 Mercury Cougar XR-7" } }),
    messages: (...a: unknown[]) => mockMessages(...a),
    send: (...a: unknown[]) => mockSend(...a),
  },
}));

beforeEach(() => {
  resetRouter();
  setRoute("/messages/3", { id: "3" });
  mockSend.mockReset();
  mockMessages.mockReset();
  mockMessages.mockResolvedValue([]);
});

test("two quick taps on Send put one message in the conversation", async () => {
  mockSend.mockImplementation(() => new Promise((r) => setTimeout(() => r({ id: 1 }), 20)));
  render(<MessageScreen />);
  const input = await screen.findByLabelText("Message");
  fireEvent.changeText(input, "Is the title in your name");
  const send = screen.getByRole("button", { name: "Send" });
  act(() => {
    fireEvent.press(send);
    fireEvent.press(send);
  });
  await waitFor(() => expect(mockSend).toHaveBeenCalledTimes(1));
  await act(async () => {
    await new Promise((r) => setTimeout(r, 50));
  });
  expect(mockSend).toHaveBeenCalledTimes(1);
});
