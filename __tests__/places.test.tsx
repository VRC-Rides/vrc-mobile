import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";

import type { SearchSummary } from "@/api/vrc";
import { DidYouMean } from "@/components/DidYouMean";
import { NoMatch } from "@/components/NoMatch";
import { PickerSheet } from "@/components/SearchSheets";
import { NO_FILTERS, distanceText } from "@/lib/filters";

jest.mock("@/auth/AuthContext", () => ({ useAuth: () => ({ user: null }) }));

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
