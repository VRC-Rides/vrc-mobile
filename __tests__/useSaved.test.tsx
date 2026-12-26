import { act, renderHook, waitFor } from "@testing-library/react-native";

import { useSaved } from "@/hooks/useSaved";
import { resetRouter, router, setRoute } from "../test-utils/routerMock";

let mockUser: { id: number } | null = { id: 1 };
jest.mock("@/auth/AuthContext", () => ({ useAuth: () => ({ user: mockUser }) }));

const mockSaved = { favorites: jest.fn(), add: jest.fn(), remove: jest.fn() };
jest.mock("@/api/vrc", () => ({
  ...jest.requireActual("@/api/vrc"),
  saved: {
    favorites: (...a: unknown[]) => mockSaved.favorites(...a),
    add: (...a: unknown[]) => mockSaved.add(...a),
    remove: (...a: unknown[]) => mockSaved.remove(...a),
  },
}));

beforeEach(() => {
  resetRouter();
  mockUser = { id: 1 };
  Object.values(mockSaved).forEach((m) => m.mockReset());
  mockSaved.favorites.mockResolvedValue([]);
});

test("a failed save puts the heart back and says so", async () => {
  mockSaved.add.mockRejectedValue(new Error("down"));
  const { result } = renderHook(() => useSaved({ vehicle: 7 }));
  await waitFor(() => expect(mockSaved.favorites).toHaveBeenCalled());
  act(() => result.current.toggle());
  await waitFor(() => expect(result.current.message).toBe("Could not save. Try again."));
  expect(result.current.saved).toBe(false);
});

test("a failed unsave keeps the heart and says so", async () => {
  mockSaved.favorites.mockResolvedValue([{ id: 4, vehicle: 7, sale_listing: null }]);
  mockSaved.remove.mockRejectedValue(new Error("down"));
  const { result } = renderHook(() => useSaved({ vehicle: 7 }));
  await waitFor(() => expect(result.current.saved).toBe(true));
  act(() => result.current.toggle());
  await waitFor(() => expect(result.current.message).toBe("Could not remove. Try again."));
  expect(result.current.saved).toBe(true);
});

test("logged out: the heart sends the person to login and back with the full path", () => {
  mockUser = null;
  setRoute("/vehicle/7", { id: "7", start: "2031-03-10" });
  const { result } = renderHook(() => useSaved({ vehicle: 7 }));
  act(() => result.current.toggle());
  expect(router.push).toHaveBeenCalledWith({
    pathname: "/(auth)/login",
    params: { next: "/vehicle/7?start=2031-03-10" },
  });
});
