import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";

import type { SearchSummary } from "@/api/vrc";
import { NoMatch } from "@/components/NoMatch";
import { RangeCalendar } from "@/components/RangeCalendar";
import { FilterSheet, PickerSheet } from "@/components/SearchSheets";
import { NO_FILTERS, activeTags, distanceText, filterQuery, filterSummary, formatRadius, radiusChoices, removeKeys } from "@/lib/filters";

jest.mock("@/auth/AuthContext", () => ({ useAuth: () => ({ user: null }) }));
const mockRun = jest.fn();
jest.mock("@/api/vrc", () => ({
  ...jest.requireActual("@/api/vrc"),
  searchApi: { run: (...a: unknown[]) => mockRun(...a) },
}));

const nearCar = (id: number, city: string, km: number) => ({
  id, name: city, year: 1970, make: "Ford", model: "Bronco", city, state: "WA", transmission: "manual", seats: 4,
  currency: "USD", daily_rate: "100", distance_km: km, images: [],
});
const base = (over: Partial<SearchSummary>): SearchSummary => ({
  mode: "rent", total: 0, place: null, unit: null, terms: [], makes: [], cities: [], ...over,
});

describe("no dead end", () => {
  test("Seattle: no cars within the distance, the nearest cars with distances", () => {
    const onFilters = jest.fn();
    const summary = base({
      place: { city: "Seattle", country: "US", unit: "mi" }, unit: "mi",
      help: { nearest: [nearCar(10, "Vancouver", 194.6) as never, nearCar(2, "Boise", 650.9) as never], other_mode: null, drop: [] },
    });
    render(<NoMatch summary={summary} filters={{ ...NO_FILTERS, city: "Seattle", radius: "161" }} onFilters={onFilters} onOpen={jest.fn()} />);
    expect(screen.getByText("No cars within 100 mi of Seattle. Nearest cars:")).toBeTruthy();
    expect(screen.getByText("Vancouver, 121 mi away")).toBeTruthy();
    expect(screen.getByText("Boise, 404 mi away")).toBeTruthy();
  });

  test("with no distance chosen, the search covers 100 mi in the US and 160 km in Canada, as on the website", () => {
    const seattle = base({
      place: { city: "Seattle", country: "US", unit: "mi" }, unit: "mi",
      help: { nearest: [nearCar(10, "Vancouver", 194.6) as never], other_mode: null, drop: [] },
    });
    const { rerender } = render(<NoMatch summary={seattle} filters={{ ...NO_FILTERS, city: "Seattle" }} onFilters={jest.fn()} onOpen={jest.fn()} />);
    expect(screen.getByText("No cars within 100 mi of Seattle. Nearest cars:")).toBeTruthy();
    const toronto = base({
      place: { city: "Toronto", country: "CA", unit: "km" }, unit: "km",
      help: { nearest: [nearCar(5, "Ottawa", 352.4) as never], other_mode: null, drop: [] },
    });
    rerender(<NoMatch summary={toronto} filters={{ ...NO_FILTERS, city: "Toronto" }} onFilters={jest.fn()} onOpen={jest.fn()} />);
    expect(screen.getByText("No cars within 160 km of Toronto. Nearest cars:")).toBeTruthy();
  });

  test("Toronto distances are in kilometers", () => {
    const summary = base({
      place: { city: "Toronto", country: "CA", unit: "km" }, unit: "km",
      help: { nearest: [nearCar(5, "Ottawa", 352.4) as never], other_mode: null, drop: [] },
    });
    render(<NoMatch summary={summary} filters={{ ...NO_FILTERS, city: "Toronto", radius: "80" }} onFilters={jest.fn()} onOpen={jest.fn()} />);
    expect(screen.getByText("No cars within 80 km of Toronto. Nearest cars:")).toBeTruthy();
    expect(screen.getByText("Ottawa, 352 km away")).toBeTruthy();
  });

  test("a Mustang for sale: none, but one for rent, with a button to it", () => {
    const onFilters = jest.fn();
    const f = { ...NO_FILTERS, mode: "buy" as const, q: "mustang" };
    render(
      <NoMatch
        summary={base({ mode: "buy", terms: ["Mustang"], help: { nearest: [], other_mode: { mode: "rent", count: 1 }, drop: [{ filter: "q", keys: ["q"], count: 3 }] } })}
        filters={f}
        onFilters={onFilters}
        onOpen={jest.fn()}
      />,
    );
    expect(screen.getByText("No Mustang for sale, but 1 for rent")).toBeTruthy();
    fireEvent.press(screen.getByText("See 1 car for rent"));
    expect(onFilters).toHaveBeenCalledWith({ ...f, mode: "rent" });
  });

  test("otherwise it names the filter to remove, and the button removes it", () => {
    const onFilters = jest.fn();
    const f = { ...NO_FILTERS, transmission: "manual", city: "Boise" };
    render(
      <NoMatch
        summary={base({ help: { nearest: [], other_mode: null, drop: [{ filter: "transmission", keys: ["transmission"], count: 2 }] } })}
        filters={f}
        onFilters={onFilters}
        onOpen={jest.fn()}
      />,
    );
    expect(screen.getByText("Remove the Manual filter to see 2 cars.")).toBeTruthy();
    fireEvent.press(screen.getByText("Remove Manual"));
    expect(onFilters).toHaveBeenCalledWith({ ...f, transmission: "" });
  });
});

describe("search words and queries", () => {
  test("Boise is In Boise, never 0 km away; US in miles, Canada in km", () => {
    expect(distanceText(0, "Boise", { city: "Boise" }, "mi")).toBe("In Boise");
    expect(distanceText(5, "Meridian", { city: "Boise" }, "mi")).toBe("In Boise");
    expect(distanceText(200, "Portland", { city: "Seattle" }, "mi")).toBe("Portland, 124 mi away");
    expect(distanceText(68, "Hamilton", { city: "Toronto" }, "km")).toBe("Hamilton, 68 km away");
    expect(distanceText(10, "Boise", null, "mi")).toBeNull();
  });

  test("distance choices", () => {
    expect(radiusChoices("mi").map((r) => r.label)).toEqual(["25 mi", "50 mi", "100 mi", "250 mi"]);
    expect(radiusChoices("km").map((r) => r.km)).toEqual([40, 80, 160, 400]);
    expect(formatRadius(80, "mi")).toBe("50 mi");
  });

  test("the query sends the place as near with a distance, and the Buy words as q", () => {
    expect(filterQuery({ ...NO_FILTERS, city: "Seattle" })).toMatchObject({ near: "Seattle", radius_km: "161", sort: "newest" });
    expect(filterQuery({ ...NO_FILTERS, mode: "buy", q: "mustang" }).q).toBe("mustang");
    expect(filterQuery({ ...NO_FILTERS, q: "mustang" }).q).toBeUndefined();
    expect(filterQuery({ ...NO_FILTERS, make: "chevy", instant: true }).instant_book).toBe("1");
  });

  test("summary line and tags", () => {
    expect(filterSummary({ ...NO_FILTERS, city: "Boise", start: "2031-03-04", end: "2031-03-07" })).toBe("Boise, Mar 4 – Mar 7, Any make");
    const tags = activeTags({ ...NO_FILTERS, make: "Ford", transmission: "manual", yearMax: "1969" });
    expect(tags.map((t) => t.label)).toEqual(["Ford", "1969 or older", "Manual"]);
    expect(removeKeys({ ...NO_FILTERS, start: "a", end: "b" }, ["start_date", "end_date"]).start).toBe("");
  });
});

describe("Where list", () => {
  const options = [
    { value: "Boise", label: "Boise, ID", count: 2 },
    { value: "Austin", label: "Austin, TX", count: 1 },
    { value: "Seattle", label: "Seattle, WA", count: 0 },
  ];
  test("shows counts and filters as you type", () => {
    const onPick = jest.fn();
    render(<PickerSheet visible title="Where" placeholder="Type a city" options={options} selected="" anyLabel="Anywhere" allowTyped onPick={onPick} onClose={jest.fn()} />);
    expect(screen.getByText("Boise, ID")).toBeTruthy();
    expect(screen.getByText("2")).toBeTruthy();
    fireEvent.changeText(screen.getByLabelText("Type a city"), "boi");
    expect(screen.queryByText("Austin, TX")).toBeNull();
    expect(screen.getByText("Boise, ID")).toBeTruthy();
    fireEvent.press(screen.getByText("Boise, ID"));
    expect(onPick).toHaveBeenCalledWith("Boise");
  });

  test("words that match no city can still be used, such as chevy", () => {
    const onPick = jest.fn();
    render(<PickerSheet visible title="Make" placeholder="Type a make" options={[{ value: "Chevrolet", label: "Chevrolet", count: 5 }]} selected="" anyLabel="Any make" allowTyped onPick={onPick} onClose={jest.fn()} />);
    fireEvent.changeText(screen.getByLabelText("Type a make"), "chevy");
    fireEvent.press(screen.getByText("Use “chevy”"));
    expect(onPick).toHaveBeenCalledWith("chevy");
  });
});

describe("filter sheet", () => {
  test("Show N cars is the live total for the sheet's choices", async () => {
    mockRun.mockReset();
    mockRun.mockImplementation(async (_m: string, q: Record<string, string>) => base({ total: q.transmission === "manual" ? 2 : 9, makes: [{ make: "Ford", count: 2 }], facets: { era: [], year: [], price: [], transmission: [{ value: "automatic", label: "Automatic", count: 7 }, { value: "manual", label: "Manual", count: 2 }] } }));
    const onApply = jest.fn();
    render(<FilterSheet visible filters={NO_FILTERS} unit="mi" onApply={onApply} onClose={jest.fn()} />);
    await waitFor(() => expect(screen.getByText("Show 9 cars")).toBeTruthy());
    fireEvent.press(await screen.findByText("Manual (2)"));
    await waitFor(() => expect(screen.getByText("Show 2 cars")).toBeTruthy());
    fireEvent.press(screen.getByText("Show 2 cars"));
    expect(onApply).toHaveBeenCalledWith(expect.objectContaining({ transmission: "manual" }));
  });
});

describe("filters", () => {
  test("Make is chosen once, in the search panel, never again under Filters", async () => {
    mockRun.mockReset();
    mockRun.mockResolvedValue(base({ total: 9, makes: [{ make: "Ford", count: 2 }], facets: { era: [], year: [], price: [], transmission: [] } }));
    render(<FilterSheet visible filters={NO_FILTERS} unit="mi" onApply={jest.fn()} onClose={jest.fn()} />);
    await waitFor(() => expect(screen.getByText("Show 9 cars")).toBeTruthy());
    expect(screen.queryByText("Make")).toBeNull();
    expect(screen.queryByText("Ford (2)")).toBeNull();
  });
});

describe("calendar", () => {
  const today = "2031-03-10";
  const busy = [{ start_date: "2031-03-20", end_date: "2031-03-21", kind: "booked" as const }];
  const setup = () => {
    const onDone = jest.fn();
    render(<RangeCalendar visible start="" end="" today={today} busy={busy} onDone={onDone} onClose={jest.fn()} />);
    return onDone;
  };

  test("pickup, then the next tap is the return, with the number of days", () => {
    const onDone = setup();
    fireEvent.press(screen.getByLabelText("March 12, 2031"));
    expect(screen.getByText("Now choose the return day.")).toBeTruthy();
    fireEvent.press(screen.getByLabelText("March 15, 2031, return".replace(", return", "")));
    expect(screen.getByText("3 days")).toBeTruthy();
    expect(screen.getByText("Mar 12 – Mar 15")).toBeTruthy();
    fireEvent.press(screen.getByText("Done"));
    expect(onDone).toHaveBeenCalledWith("2031-03-12", "2031-03-15");
  });

  test("Clear empties the dates", () => {
    setup();
    fireEvent.press(screen.getByLabelText("March 12, 2031"));
    fireEvent.press(screen.getByLabelText("Clear dates"));
    expect(screen.getByText("No dates yet")).toBeTruthy();
    expect(screen.getByText("Choose the pickup day.")).toBeTruthy();
  });

  test("past days and booked days cannot be chosen", () => {
    const onDone = setup();
    const past = screen.getByLabelText("March 5, 2031, past");
    expect(past.props.accessibilityState.disabled).toBe(true);
    fireEvent.press(past);
    const booked = screen.getByLabelText("March 20, 2031, booked");
    expect(booked.props.accessibilityState.disabled).toBe(true);
    expect(screen.getByText("Booked")).toBeTruthy();
    fireEvent.press(booked);
    expect(screen.getByText("No dates yet")).toBeTruthy();
    fireEvent.press(screen.getByText("Done"));
    expect(onDone).not.toHaveBeenCalled();
  });

  test("a return that would cross a booked stretch starts a new pickup instead", () => {
    setup();
    fireEvent.press(screen.getByLabelText("March 18, 2031"));
    fireEvent.press(screen.getByLabelText("March 24, 2031"));
    expect(screen.getByText("Now choose the return day.")).toBeTruthy();
    act(() => undefined);
  });
});
