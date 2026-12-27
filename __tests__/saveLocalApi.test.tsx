/**
 * Save, unsave and reopen against the real local API (rental car and sale car).
 * Runs only when VRC_LOCAL_API is set, e.g. VRC_LOCAL_API=http://127.0.0.1:8010 npm test.
 */
import { act, renderHook, waitFor } from "@testing-library/react-native";

const API = process.env.VRC_LOCAL_API;
const run = API ? describe : describe.skip;

const mockTokens: { access: string | null; refresh: string | null } = { access: null, refresh: null };
jest.mock("@/auth/storage", () => ({
  getAccessToken: async () => mockTokens.access,
  getRefreshToken: async () => mockTokens.refresh,
  setTokens: async (a: string, r: string) => {
    mockTokens.access = a;
    mockTokens.refresh = r;
  },
  clearTokens: async () => undefined,
}));
jest.mock("expo-constants", () => ({
  __esModule: true,
  default: { expoConfig: { extra: { apiBaseUrl: process.env.VRC_LOCAL_API } } },
}));
const mockUser = { id: 1 };
jest.mock("@/auth/AuthContext", () => ({ useAuth: () => ({ user: mockUser }) }));

/** The React Native test environment has no network fetch; this one talks to the local API over node http. */
function nodeFetch(url: string, init: { method?: string; headers?: Record<string, string>; body?: string } = {}) {
  const http = require("node:http");
  return new Promise((resolve, reject) => {
    const req = http.request(url, { method: init.method ?? "GET", headers: { ...init.headers, ...(init.body ? { "Content-Length": String(Buffer.byteLength(init.body)) } : {}) } }, (res: any) => {
      let text = "";
      res.on("data", (c: Buffer) => (text += c));
      res.on("end", () =>
        resolve({
          ok: res.statusCode < 400,
          status: res.statusCode,
          headers: { get: (k: string) => res.headers[k.toLowerCase()] ?? null },
          json: async () => JSON.parse(text),
          text: async () => text,
        }),
      );
    });
    req.on("error", reject);
    if (init.body) req.write(init.body);
    req.end();
  });
}

run("save against the real local API", () => {
  beforeAll(async () => {
    (globalThis as { fetch: unknown }).fetch = nodeFetch;
    const { login } = require("@/api/auth");
    await login("renter@example.com", "Demo@1977");
  });

  async function cycle(target: { vehicle?: number; sale_listing?: number }): Promise<void> {
    const { useSaved } = require("@/hooks/useSaved");
    const { saved, rows } = require("@/api/vrc");
    type Fav = { id: number; vehicle: number | null; sale_listing: number | null };
    const mine = async (): Promise<Fav[]> =>
      (rows(await saved.favorites()) as Fav[]).filter((f) =>
        target.vehicle != null ? f.vehicle === target.vehicle : f.sale_listing === target.sale_listing,
      );
    // Start clean.
    for (const f of await mine()) await saved.remove(f.id);

    // Save: the heart fills and the server lists it.
    const first = renderHook(() => useSaved(target));
    await waitFor(() => expect(first.result.current.saved).toBe(false));
    act(() => first.result.current.toggle());
    await waitFor(() => expect(first.result.current.saved).toBe(true));
    await waitFor(async () => expect(await mine()).toHaveLength(1));
    first.unmount();

    // Reopen: a fresh screen still shows the heart. Unsave: the heart empties and the server drops it.
    const reopened = renderHook(() => useSaved(target));
    await waitFor(() => expect(reopened.result.current.saved).toBe(true));
    act(() => reopened.result.current.toggle());
    await waitFor(() => expect(reopened.result.current.saved).toBe(false));
    await waitFor(async () => expect(await mine()).toHaveLength(0));
    reopened.unmount();

    // Reopen again: empty.
    const again = renderHook(() => useSaved(target));
    await new Promise((r) => setTimeout(r, 500));
    expect(again.result.current.saved).toBe(false);
    again.unmount();
  }

  test("rental car: save, reopen, unsave", async () => {
    const { cars, rows } = require("@/api/vrc");
    const list = rows(await cars.search({}));
    expect(list.length).toBeGreaterThan(0);
    await cycle({ vehicle: list[0].id });
  });

  test("sale car: save, reopen, unsave", async () => {
    const { market, rows } = require("@/api/vrc");
    const list = rows(await market.search({}));
    expect(list.length).toBeGreaterThan(0);
    await cycle({ sale_listing: list[0].id });
  });
});
