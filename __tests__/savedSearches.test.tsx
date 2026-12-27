import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { Alert } from "react-native";

import { ApiError } from "@/api/client";
import type { SavedSearch } from "@/api/vrc";
import { NO_FILTERS } from "@/lib/filters";
import { filtersFromSaved, newSavedSearch, savedSummary } from "@/lib/savedSearch";
import SavedSearchesScreen from "../app/saved-searches";
import { SaveSearchButton } from "@/components/SaveSearchButton";
import { resetRouter, router } from "../test-utils/routerMock";

let mockUser: { id: number } | null = { id: 1 };
jest.mock("@/auth/AuthContext", () => ({ useAuth: () => ({ user: mockUser }) }));

const mockApi = { searches: jest.fn(), addSearch: jest.fn(), setSearchAlerts: jest.fn(), removeSearch: jest.fn() };
jest.mock("@/api/vrc", () => ({
  ...jest.requireActual("@/api/vrc"),
  saved: {
    searches: (...a: unknown[]) => mockApi.searches(...a),
    addSearch: (...a: unknown[]) => mockApi.addSearch(...a),
    setSearchAlerts: (...a: unknown[]) => mockApi.setSearchAlerts(...a),
    removeSearch: (...a: unknown[]) => mockApi.removeSearch(...a),
  },
}));

const search = (over: Record<string, unknown> = {}): SavedSearch => ({
  id: 3, kind: "rent", name: "1960s Ford Boise", params: { city: "Boise", make: "Ford", era: "1960s" }, alerts_enabled: true, ...over,
}) as SavedSearch;

beforeEach(() => {
  resetRouter();
  mockUser = { id: 1 };
  Object.values(mockApi).forEach((m) => m.mockReset());
  jest.spyOn(Alert, "alert").mockImplementation(() => undefined);
});

describe("saved search helpers", () => {
  test("a rent search keeps place, distance and dates, with a short name", () => {
    const body = newSavedSearch({ ...NO_FILTERS, city: "Boise", make: "Ford", era: "1960s", start: "2027-03-04", end: "2027-03-07", radius: "50", instant: true });
    expect(body).toEqual({
      kind: "rent", name: "1960s Ford Boise", alerts_enabled: true,
      params: { near: "Boise", radius_km: "50", start_date: "2027-03-04", end_date: "2027-03-07", make: "Ford", era: "1960s", instant_book: "1" },
    });
  });
  test("a place without a chosen distance saves the default distance", () => {
    expect(newSavedSearch({ ...NO_FILTERS, city: "Boise" }).params).toEqual({ near: "Boise", radius_km: "161" });
  });
  test("one date alone is not saved", () => {
    expect(newSavedSearch({ ...NO_FILTERS, start: "2027-03-04" }).params).toEqual({});
  });
  test("re-opening puts place, distance and dates back", () => {
    const body = newSavedSearch({ ...NO_FILTERS, city: "Boise", radius: "80", start: "2027-03-04", end: "2027-03-07" });
    expect(filtersFromSaved({ id: 1, ...body })).toMatchObject({ city: "Boise", radius: "80", start: "2027-03-04", end: "2027-03-07" });
  });
  test("an older saved search with a city still opens", () => {
    expect(filtersFromSaved(search())).toMatchObject({ city: "Boise", make: "Ford" });
  });
  test("the list line shows distance and dates, and says when the dates passed", () => {
    const s = search({ params: { near: "Boise", radius_km: "161", start_date: "2099-03-04", end_date: "2099-03-07" } });
    expect(savedSummary(s)).toBe("Rent: Boise, within 100 mi, Mar 4, 2099 – Mar 7, 2099");
    expect(savedSummary({ ...s, dates_passed: true })).toContain("dates passed");
  });
  test("an empty search is called All cars", () => {
    expect(newSavedSearch(NO_FILTERS).name).toBe("All cars");
  });
  test("a buy search keeps the typed words and price", () => {
    const body = newSavedSearch({ ...NO_FILTERS, mode: "buy", q: "chevy impala", maxPrice: "30000" });
    expect(body.params).toEqual({ q: "chevy impala", price_max: "30000" });
    expect(filtersFromSaved({ id: 1, ...body })).toMatchObject({ mode: "buy", q: "chevy impala", maxPrice: "30000" });
  });
});

describe("Save this search button", () => {
  test("signed in: saves with alerts on and says so", async () => {
    mockApi.addSearch.mockResolvedValue(search());
    render(<SaveSearchButton filters={{ ...NO_FILTERS, city: "Boise" }} />);
    fireEvent.press(screen.getByRole("button", { name: "Save this search" }));
    await waitFor(() =>
      expect(mockApi.addSearch).toHaveBeenCalledWith({ kind: "rent", name: "Boise", params: { near: "Boise", radius_km: "161" }, alerts_enabled: true }),
    );
    expect(await screen.findByText("Saved. We will tell you when new cars match.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "See saved searches" })).toBeTruthy();
  });
  test("signed out: goes to login and comes back to the same results", () => {
    mockUser = null;
    render(<SaveSearchButton filters={{ ...NO_FILTERS, city: "Boise" }} />);
    fireEvent.press(screen.getByRole("button", { name: "Save this search" }));
    const arg = router.push.mock.calls[0][0];
    expect(arg.pathname).toBe("/(auth)/login");
    expect(arg.params.next).toContain("/(tabs)/explore?f=");
    expect(mockApi.addSearch).not.toHaveBeenCalled();
  });
  test("a failure is shown, and the button can be tried again", async () => {
    mockApi.addSearch.mockRejectedValue(new ApiError(400, "Too many saved searches."));
    render(<SaveSearchButton filters={NO_FILTERS} />);
    fireEvent.press(screen.getByRole("button", { name: "Save this search" }));
    expect(await screen.findByText("Too many saved searches.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Save this search" })).toBeTruthy();
  });
});

describe("Saved searches screen", () => {
  test("lists each search with its summary and alert state", async () => {
    mockApi.searches.mockResolvedValue([search(), search({ id: 4, kind: "buy", name: "Impala", params: { q: "impala", price_max: "30000" }, alerts_enabled: false })]);
    render(<SavedSearchesScreen />);
    expect(await screen.findByText("1960s Ford Boise")).toBeTruthy();
    expect(screen.getByText("Rent: Boise, 1960s, Ford")).toBeTruthy();
    expect(screen.getByText("Buy: impala, up to 30000")).toBeTruthy();
    expect(screen.getAllByText("Alerts on").length).toBe(1);
    expect(screen.getAllByText("Alerts off").length).toBe(1);
  });
  test("the switch turns alerts off and on", async () => {
    mockApi.searches.mockResolvedValue([search()]);
    mockApi.setSearchAlerts.mockResolvedValue(search({ alerts_enabled: false }));
    render(<SavedSearchesScreen />);
    const sw = await screen.findByRole("switch", { name: "Alerts for 1960s Ford Boise" });
    fireEvent(sw, "valueChange", false);
    await waitFor(() => expect(mockApi.setSearchAlerts).toHaveBeenCalledWith(3, false));
    expect(await screen.findByText("Alerts off")).toBeTruthy();
  });
  test("a failed switch goes back and says why", async () => {
    mockApi.searches.mockResolvedValue([search()]);
    mockApi.setSearchAlerts.mockRejectedValue(new ApiError(0, "No connection. Check your internet and try again."));
    render(<SavedSearchesScreen />);
    fireEvent(await screen.findByRole("switch", { name: "Alerts for 1960s Ford Boise" }), "valueChange", false);
    expect(await screen.findByText("No connection. Check your internet and try again.")).toBeTruthy();
    expect(screen.getByText("Alerts on")).toBeTruthy();
  });
  test("open runs the search on the results screen", async () => {
    mockApi.searches.mockResolvedValue([search()]);
    render(<SavedSearchesScreen />);
    fireEvent.press(await screen.findByRole("button", { name: "Open 1960s Ford Boise" }));
    const arg = router.dismissTo.mock.calls[0]?.[0] ?? router.push.mock.calls[0][0];
    expect(arg.pathname).toBe("/(tabs)/explore");
    expect(JSON.parse(arg.params.f)).toMatchObject({ mode: "rent", city: "Boise", make: "Ford", era: "1960s" });
  });
  test("delete asks first, then removes the search", async () => {
    mockApi.searches.mockResolvedValue([search()]);
    mockApi.removeSearch.mockResolvedValue(undefined);
    render(<SavedSearchesScreen />);
    fireEvent.press(await screen.findByRole("button", { name: "Delete 1960s Ford Boise" }));
    expect(mockApi.removeSearch).not.toHaveBeenCalled();
    const buttons = (Alert.alert as jest.Mock).mock.calls[0][2] as { text: string; onPress?: () => void }[];
    buttons.find((b) => b.text === "Delete search")?.onPress?.();
    await waitFor(() => expect(mockApi.removeSearch).toHaveBeenCalledWith(3));
    expect(await screen.findByText("You have no saved searches.")).toBeTruthy();
  });
  test("empty state says how to save one", async () => {
    mockApi.searches.mockResolvedValue([]);
    render(<SavedSearchesScreen />);
    expect(await screen.findByText("You have no saved searches.")).toBeTruthy();
    expect(screen.getByText(/choose Save this search under the results/)).toBeTruthy();
  });
  test("a load error offers a retry", async () => {
    mockApi.searches.mockRejectedValueOnce(new ApiError(500, "Server error")).mockResolvedValueOnce([]);
    render(<SavedSearchesScreen />);
    fireEvent.press(await screen.findByRole("button", { name: "Try again" }));
    expect(await screen.findByText("You have no saved searches.")).toBeTruthy();
  });
});
