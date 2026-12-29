/** Big round item 1: a lost connection never logs anyone out; only the server ending the session does. */
import { apiGet, ApiError } from "@/api/client";
import { loadSession } from "@/auth/session";
import * as storage from "@/auth/storage";

jest.mock("@/auth/storage", () => ({
  getAccessToken: jest.fn(async () => "old-access"),
  getRefreshToken: jest.fn(async () => "refresh"),
  setTokens: jest.fn(),
  clearTokens: jest.fn(),
  getItem: jest.fn(async () => null),
  setItem: jest.fn(),
}));

const res = (status: number, body: unknown = {}): Response =>
  ({ status, ok: status < 400, headers: { get: () => "application/json" }, json: async () => body }) as never;

afterEach(() => jest.clearAllMocks());

test("a refresh that cannot reach the server keeps the saved login", async () => {
  global.fetch = jest
    .fn()
    .mockResolvedValueOnce(res(401))
    .mockRejectedValueOnce(new TypeError("Network request failed")) as never;
  const err = await apiGet("/api/bookings/").catch((e: unknown) => e);
  expect(err).toBeInstanceOf(ApiError);
  expect((err as ApiError).status).toBe(0);
  expect(storage.clearTokens).not.toHaveBeenCalled();
});

test("a refresh the server refuses ends the session", async () => {
  global.fetch = jest.fn().mockResolvedValueOnce(res(401)).mockResolvedValueOnce(res(401)).mockResolvedValue(res(401)) as never;
  await apiGet("/api/bookings/").catch(() => undefined);
  expect(storage.clearTokens).toHaveBeenCalled();
});

const ME = { id: "u1", email: "a@example.com", first_name: "A" } as never;

test("start-up without a connection keeps the person logged in with their last details", async () => {
  const me = jest.fn().mockRejectedValue(new ApiError(0, "No connection."));
  const out = await loadSession({ token: async () => "t", me, cached: async () => ME, save: jest.fn() });
  expect(out).toEqual({ user: ME, offline: true });
});

test("start-up after the server ended the session logs out", async () => {
  const me = jest.fn().mockRejectedValue(new ApiError(401, "Expired"));
  const out = await loadSession({ token: async () => "t", me, cached: async () => ME, save: jest.fn() });
  expect(out).toEqual({ user: null, offline: false });
});

test("a good start-up saves the details for the next offline start", async () => {
  const save = jest.fn();
  const out = await loadSession({ token: async () => "t", me: async () => ME, cached: async () => null, save });
  expect(out).toEqual({ user: ME, offline: false });
  expect(save).toHaveBeenCalledWith(ME);
});
