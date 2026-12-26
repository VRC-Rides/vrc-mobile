import { StyleSheet } from "react-native";
import {
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";

import type { SearchSummary } from "@/api/vrc";
import { RangeCalendar } from "@/components/RangeCalendar";
import { FilterSheet } from "@/components/SearchSheets";
import { ERAS } from "@/lib/format";
import { NO_FILTERS, activeTags, filterSummary } from "@/lib/filters";

jest.mock("@/auth/AuthContext", () => ({ useAuth: () => ({ user: null }) }));
const mockRun = jest.fn();
// jest.setup replaces the date fields with a stub; this file needs the real ones.
const { DateRangeFields } = jest.requireActual("@/components/DateRangeFields");
jest.mock("@/api/vrc", () => ({
  ...jest.requireActual("@/api/vrc"),
  searchApi: { run: (...a: unknown[]) => mockRun(...a) },
}));

const summary = (over: Partial<SearchSummary>): SearchSummary => ({
  mode: "rent",
  total: 5,
  place: null,
  unit: null,
  terms: [],
  makes: [],
  cities: [],
  ...over,
});

describe("filter choices come from the cars listed", () => {
  const facets = {
    era: [
      {
        code: "classic",
        label: "Classic",
        years: "1946 to 1979",
        year_min: 1946,
        year_max: 1979,
        count: 4,
      },
      {
        code: "retro",
        label: "Retro",
        years: "1980 to 2000",
        year_min: 1980,
        year_max: 2000,
        count: 1,
      },
    ],
    year: [
      { label: "1960s", year_min: 1960, year_max: 1969, count: 2 },
      { label: "1970s", year_min: 1970, year_max: 1979, count: 3 },
    ],
    price: [
      { label: "Under $225", price_min: "", price_max: "225", count: 1 },
      { label: "$225 and up", price_min: "225", price_max: "", count: 4 },
    ],
    transmission: [{ value: "automatic", label: "Automatic", count: 4 }],
  };

  test("era, year, price and transmission show counts and hide choices with no cars", async () => {
    mockRun.mockReset();
    mockRun.mockResolvedValue(summary({ facets }));
    render(
      <FilterSheet
        visible
        filters={NO_FILTERS}
        unit="mi"
        onApply={jest.fn()}
        onClose={jest.fn()}
      />,
    );
    await waitFor(() =>
      expect(screen.getByText("Classic, 1946 to 1979 (4)")).toBeTruthy(),
    );
    expect(screen.getByText("Retro, 1980 to 2000 (1)")).toBeTruthy();
    expect(screen.queryByText(/^Vintage/)).toBeNull();
    expect(screen.getByText("1970s (3)")).toBeTruthy();
    expect(screen.queryByText(/Before 1960/)).toBeNull();
    expect(screen.getByText("Under $225 (1)")).toBeTruthy();
    expect(screen.getByText("$225 and up (4)")).toBeTruthy();
    expect(screen.queryByText(/Under 100/)).toBeNull();
    expect(screen.getByText("Automatic (4)")).toBeTruthy();
    expect(screen.queryByText("Manual")).toBeNull();
  });

  test("choosing a listed price sets the same range the website sets", async () => {
    mockRun.mockReset();
    mockRun.mockResolvedValue(summary({ facets }));
    const onApply = jest.fn();
    render(
      <FilterSheet
        visible
        filters={NO_FILTERS}
        unit="mi"
        onApply={onApply}
        onClose={jest.fn()}
      />,
    );
    await waitFor(() =>
      expect(screen.getByText("$225 and up (4)")).toBeTruthy(),
    );
    fireEvent.press(screen.getByText("$225 and up (4)"));
    fireEvent.press(screen.getByText("Classic, 1946 to 1979 (4)"));
    await waitFor(() => expect(screen.getByText(/^Show/)).toBeTruthy());
    fireEvent.press(screen.getByText(/^Show/));
    expect(onApply).toHaveBeenCalledWith(
      expect.objectContaining({
        priceMin: "225",
        maxPrice: "",
        era: "classic",
      }),
    );
  });

  test("the fallback eras are the backend's: Vintage before 1946, Classic 1946 to 1979, Retro 1980 to 2000", () => {
    expect(ERAS.map((e) => [e.code, e.years])).toEqual([
      ["vintage", "Before 1946"],
      ["classic", "1946 to 1979"],
      ["retro", "1980 to 2000"],
      ["modern", "2001 and newer"],
    ]);
  });
});

describe("proper make names and no middle dots", () => {
  test("a nickname is shown as the make's proper name", () => {
    const f = { ...NO_FILTERS, make: "chevy" };
    expect(filterSummary(f, "Chevrolet")).toBe(
      "Anywhere, Any dates, Chevrolet",
    );
    expect(activeTags(f, "mi", "Chevrolet")[0]?.label).toBe("Chevrolet");
    expect(filterSummary(f)).toBe("Anywhere, Any dates, chevy");
  });

  test("the search line uses commas", () => {
    expect(
      filterSummary({ ...NO_FILTERS, mode: "buy", city: "Boise" }),
    ).not.toMatch(/[·•∙]/);
  });
});

describe("the Booked key", () => {
  const today = "2031-03-10";
  const show = (
    busy: { start_date: string; end_date: string; kind: "booked" }[],
  ) =>
    render(
      <RangeCalendar
        visible
        start=""
        end=""
        today={today}
        busy={busy}
        onDone={jest.fn()}
        onClose={jest.fn()}
      />,
    );

  test("is left out when no shown day is booked", () => {
    show([]);
    expect(screen.queryByText("Booked")).toBeNull();
  });

  test("is shown when a day is booked", () => {
    show([
      { start_date: "2031-03-20", end_date: "2031-03-21", kind: "booked" },
    ]);
    expect(screen.getByText("Booked")).toBeTruthy();
  });

  test("a booking long past does not count", () => {
    show([
      { start_date: "2030-01-20", end_date: "2030-01-21", kind: "booked" },
    ]);
    expect(screen.queryByText("Booked")).toBeNull();
  });
});

describe("search fields", () => {
  test("the date fields have a fixed height, the same as the other search fields", () => {
    render(<DateRangeFields start="" end="" onChange={jest.fn()} />);
    const a = StyleSheet.flatten(
      screen.getByLabelText("Pickup date: not chosen").props.style,
    );
    const b = StyleSheet.flatten(
      screen.getByLabelText("Return date: not chosen").props.style,
    );
    expect(typeof a.height).toBe("number");
    expect(a.height).toBe(b.height);
    expect(a.minHeight).toBeUndefined();
  });
});
