import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";

import type { SearchSummary } from "@/api/vrc";
import { DidYouMean } from "@/components/DidYouMean";
import { NoMatch } from "@/components/NoMatch";
import { PickerSheet } from "@/components/SearchSheets";
import { NO_FILTERS, distanceText } from "@/lib/filters";

jest.mock("@/auth/AuthContext", () => ({ useAuth: () => ({ user: null }) }));
jest.mock("@/api/vrc", () => ({ ...jest.requireActual("@/api/vrc"), placesApi: { suggest: jest.fn() } }));

describe("Where suggestions", () => {
  test("typing asks for real towns after a short pause and shows them", async () => {
    jest.useFakeTimers();
    const suggest = jest.fn().mockResolvedValue([
      { value: "Meridian, ID", label: "Meridian, ID", count: 2 },
      { value: "Merced, CA", label: "Merced, CA", count: 0 },
    ]);
    const onPick = jest.fn();
    render(
      <PickerSheet visible title="Where" placeholder="Type a city" options={[]} selected="" anyLabel="Anywhere" allowTyped suggest={suggest} onPick={onPick} onClose={jest.fn()} />,
    );
    fireEvent.changeText(screen.getByLabelText("Type a city"), "mer");
    expect(suggest).not.toHaveBeenCalled();
    await act(async () => {
      jest.advanceTimersByTime(250);
    });
    await waitFor(() => expect(screen.getByText("Merced, CA")).toBeTruthy());
    expect(suggest).toHaveBeenCalledWith("mer");
    fireEvent.press(screen.getByText("Meridian, ID"));
    expect(onPick).toHaveBeenCalledWith("Meridian, ID");
    jest.useRealTimers();
  });
});

describe("when the town lookup fails", () => {
  const sheet = (suggest: jest.Mock, onPick = jest.fn()): void => {
    render(
      <PickerSheet visible title="Where" placeholder="Type a city" options={[]} selected="" anyLabel="Anywhere" suggest={suggest} onPick={onPick} onClose={jest.fn()} />,
    );
  };

  test("it says so and still lets you search with what you typed", async () => {
    jest.useFakeTimers();
    const onPick = jest.fn();
    sheet(jest.fn().mockRejectedValue(new Error("network")), onPick);
    fireEvent.changeText(screen.getByLabelText("Type a city"), "Merid");
    await act(async () => {
      jest.advanceTimersByTime(250);
    });
    await waitFor(() => expect(screen.getByText("Could not look up towns. You can still search.")).toBeTruthy());
    expect(screen.queryByText(/Nothing matches/)).toBeNull();
    fireEvent.press(screen.getByText("Use \u201CMerid\u201D"));
    expect(onPick).toHaveBeenCalledWith("Merid");
    jest.useRealTimers();
  });

  test("a real empty answer still says nothing matches", async () => {
    jest.useFakeTimers();
    sheet(jest.fn().mockResolvedValue([]));
    fireEvent.changeText(screen.getByLabelText("Type a city"), "Zzzz");
    await act(async () => {
      jest.advanceTimersByTime(250);
    });
    await waitFor(() => expect(screen.getByText(/Nothing matches/)).toBeTruthy());
    expect(screen.queryByText("Could not look up towns. You can still search.")).toBeNull();
    jest.useRealTimers();
  });

  test("the town box in the car form says so too", async () => {
    jest.useFakeTimers();
    const { placesApi } = jest.requireMock("@/api/vrc") as { placesApi: { suggest: jest.Mock } };
    placesApi.suggest.mockRejectedValue(new Error("network"));
    const { TownSuggest } = jest.requireActual("@/components/TownSuggest") as typeof import("@/components/TownSuggest");
    render(<TownSuggest query="Merid" country="US" onPick={jest.fn()} />);
    await act(async () => {
      jest.advanceTimersByTime(300);
    });
    await waitFor(() => expect(screen.getByText("Could not look up towns. Type the city and state yourself.")).toBeTruthy());
    jest.useRealTimers();
  });
});

describe("same-name towns", () => {
  test("Did you mean buttons switch the search", () => {
    const onPick = jest.fn();
    render(
      <DidYouMean
        choices={[
          { label: "Portland, OR", near: "Portland, OR", country: "US" },
          { label: "Portland, ME", near: "Portland, ME", country: "US" },
        ]}
        onPick={onPick}
      />,
    );
    expect(screen.getByText("Did you mean")).toBeTruthy();
    fireEvent.press(screen.getByText("Portland, ME"));
    expect(onPick).toHaveBeenCalledWith("Portland, ME");
  });
});

describe("a state or province", () => {
  test("no cars in the state shows the nearest ones, and a state has no city to match", () => {
    const summary: SearchSummary = {
      mode: "rent", total: 0, unit: "mi", terms: [], makes: [], cities: [],
      place: { city: null, state: "OR", label: "Oregon", kind: "state", country: "US", unit: "mi" },
      help: { nearest: [{ id: 1, name: "x", year: 1970, make: "Ford", model: "Bronco", city: "Boise", state: "ID", transmission: "manual", seats: 4, currency: "USD", daily_rate: "100", distance_km: 300, images: [] } as never], other_mode: null, drop: [] },
    };
    render(<NoMatch summary={summary} filters={{ ...NO_FILTERS, city: "Oregon" }} onFilters={jest.fn()} onOpen={jest.fn()} />);
    expect(screen.getByText("No cars in Oregon. Nearest cars:")).toBeTruthy();
    expect(distanceText(300, "Boise", { city: null }, "mi")).toBe("Boise, 186 mi away");
  });
});
