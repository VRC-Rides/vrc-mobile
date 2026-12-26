import { render, screen } from "@testing-library/react-native";

import type { SaleListing, SearchSummary, Vehicle } from "@/api/vrc";
import { CarCard, ListingCard } from "@/components/Cards";
import { NoMatch } from "@/components/NoMatch";
import { NO_FILTERS, activeTags, filterSummary } from "@/lib/filters";

jest.mock("@/auth/AuthContext", () => ({ useAuth: () => ({ user: null }) }));

describe("cards and typed searches", () => {
  const car = { id: 7, name: "Beetle", year: 1966, make: "Volkswagen", model: "Beetle", city: "San Diego", state: "CA", country: "US", transmission: "manual", seats: 4, currency: "USD", daily_rate: "165", images: [] } as unknown as Vehicle;

  test("the card gives the city and full state first, then gearbox and seats on the next line", () => {
    render(<CarCard car={car} onPress={jest.fn()} />);
    expect(screen.getByText("San Diego, California")).toBeTruthy();
    expect(screen.getByText("Manual, 4 seats")).toBeTruthy();
    expect(screen.queryByText(/California, Manual/)).toBeNull();
  });

  test("a Canadian province is spelled out and a sale card shows gearbox and mileage", () => {
    const l = { id: 3, title: "1969 Camaro", city: "Toronto", state: "ON", country: "CA", transmission: "automatic", mileage: 61000, distance_unit: "km", asking_price: "30000", currency: "CAD", status: "active", images: [] } as unknown as SaleListing;
    render(<ListingCard listing={l} onPress={jest.fn()} />);
    expect(screen.getByText("Toronto, Ontario")).toBeTruthy();
    expect(screen.getByText("Automatic, 61,000 km")).toBeTruthy();
  });

  test("typed text shows as the API's proper label, falling back to what was typed", () => {
    const f = { ...NO_FILTERS, mode: "buy" as const, q: "chevy impala" };
    expect(filterSummary(f, null, "Chevrolet Impala")).toBe("Anywhere, Chevrolet Impala");
    expect(filterSummary(f)).toBe("Anywhere, chevy impala");
    expect(activeTags(f, "mi", null, "Chevrolet Impala").find((t) => t.key === "q")?.label).toBe("Chevrolet Impala");
    expect(activeTags(f).find((t) => t.key === "q")?.label).toBe("chevy impala");
  });

  test("no matches names the make properly", () => {
    const summary = { mode: "buy", total: 0, unit: "mi", terms: ["chevy"], q_label: "Chevrolet", makes: [], cities: [], place: null } as unknown as SearchSummary;
    render(<NoMatch summary={summary} filters={{ ...NO_FILTERS, mode: "buy", q: "chevy" }} onFilters={jest.fn()} onOpen={jest.fn()} />);
    expect(screen.getByText("No Chevrolet for sale")).toBeTruthy();
  });
});
