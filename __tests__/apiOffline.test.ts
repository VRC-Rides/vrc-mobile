import { apiGet, ApiError } from "@/api/client";
import { errorMessage } from "@/api/vrc";

jest.mock("@/auth/storage", () => ({
  getAccessToken: jest.fn(async () => null),
  getRefreshToken: jest.fn(async () => null),
  setTokens: jest.fn(),
  clearTokens: jest.fn(),
}));

afterEach(() => {
  jest.restoreAllMocks();
});

test("a lost connection reads as plain words, not 'Network request failed'", async () => {
  global.fetch = jest.fn().mockRejectedValue(new TypeError("Network request failed")) as never;
  const err = await apiGet("/api/vehicles/").catch((e: unknown) => e);
  expect(err).toBeInstanceOf(ApiError);
  expect(errorMessage(err)).toBe("No connection. Check your internet and try again.");
});
