import { act, render, waitFor } from "@testing-library/react-native";
import { Text } from "react-native";

import { AuthProvider } from "@/auth/AuthContext";
import { currentPath, safeNext } from "@/lib/safeNext";
import { resetRouter, router, setRoute } from "../test-utils/routerMock";

jest.mock("@/api/auth", () => ({
  login: jest.fn(), logout: jest.fn(), register: jest.fn(), me: jest.fn(),
}));
jest.mock("@/api/client", () => ({ setSessionExpiredHandler: jest.fn() }));
jest.mock("@/auth/storage", () => ({ getAccessToken: jest.fn(async () => null) }));
jest.mock("@/lib/push", () => ({ unregisterPush: jest.fn() }));

beforeEach(resetRouter);

describe("safeNext", () => {
  test("keeps in-app paths with their query", () => {
    expect(safeNext("/booking/payment?bookingId=12")).toBe("/booking/payment?bookingId=12");
    expect(safeNext("/(tabs)/trips")).toBe("/(tabs)/trips");
  });
  test.each(["https://evil.example", "//evil.example", "/x?u=http://evil.example", "javascript:alert(1)", "/\\evil.example", "", undefined])(
    "rejects %s",
    (value) => expect(safeNext(value)).toBeNull(),
  );
  test.each(["/settings/delete", "/settings/delete?x=1"])(
    "never sends you back to delete an account after logging in again (%s)",
    (value) => expect(safeNext(value)).toBeNull(),
  );
});

describe("currentPath", () => {
  test("adds the query, skips route segments and next", () => {
    expect(currentPath("/booking/payment", { bookingId: "12" })).toBe("/booking/payment?bookingId=12");
    expect(currentPath("/booking/12", { id: "12" })).toBe("/booking/12");
    expect(currentPath("/car/new", { next: "/x", a: "b c" })).toBe("/car/new?a=b%20c");
    expect(currentPath("/trips", {})).toBe("/trips");
  });
});

describe("private screens send a logged-out person to login with the full path as next", () => {
  const cases: [string, Record<string, string>, string][] = [
    ["/booking/payment", { bookingId: "12" }, "/booking/payment?bookingId=12"],
    ["/booking/12", { id: "12" }, "/booking/12"],
    ["/messages/5", { id: "5" }, "/messages/5"],
    ["/settings/documents", { tab: "owner" }, "/settings/documents?tab=owner"],
    ["/settings", {}, "/settings"],
    ["/car/new", {}, "/car/new"],
    ["/car/3", { id: "3" }, "/car/3"],
    ["/sell/new", {}, "/sell/new"],
    ["/sell/8", { id: "8" }, "/sell/8"],
    ["/offers", { as: "buyer" }, "/offers?as=buyer"],
  ];
  test.each(cases)("%s %j", async (path, params, expected) => {
    setRoute(path, params);
    render(
      <AuthProvider>
        <Text>x</Text>
      </AuthProvider>,
    );
    await waitFor(() =>
      expect(router.replace).toHaveBeenCalledWith({ pathname: "/(auth)/login", params: { next: expected } }),
    );
    expect(safeNext(expected)).toBe(expected);
  });
});

describe("an ended session", () => {
  test("a private screen sends you to login with reason=expired when the session ends", async () => {
    const { setSessionExpiredHandler } = jest.requireMock("@/api/client") as { setSessionExpiredHandler: jest.Mock };
    setRoute("/booking/12", { id: "12" });
    const { me } = jest.requireMock("@/api/auth") as { me: jest.Mock };
    const { getAccessToken } = jest.requireMock("@/auth/storage") as { getAccessToken: jest.Mock };
    getAccessToken.mockResolvedValueOnce("tok");
    me.mockResolvedValueOnce({ id: 1, email: "a@example.com" });
    render(
      <AuthProvider>
        <Text>x</Text>
      </AuthProvider>,
    );
    await waitFor(() => expect(setSessionExpiredHandler).toHaveBeenCalledWith(expect.any(Function)));
    await waitFor(() => expect(me).toHaveBeenCalled());
    const handler = setSessionExpiredHandler.mock.calls.map((c) => c[0]).filter(Boolean).pop() as () => void;
    router.replace.mockReset();
    act(() => handler());
    await waitFor(() =>
      expect(router.replace).toHaveBeenCalledWith({ pathname: "/(auth)/login", params: { next: "/booking/12", reason: "expired" } }),
    );
  });
});
