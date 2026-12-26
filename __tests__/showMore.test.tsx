import { FlatList } from "react-native";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";

import { cars } from "@/api/vrc";
import ExploreScreen from "../app/(tabs)/explore";

jest.mock("@/auth/AuthContext", () => ({ useAuth: () => ({ user: null }) }));
jest.mock("@/hooks/useSaved", () => ({ useSaved: () => ({ saved: false, toggle: jest.fn() }) }));
jest.mock("@/components/VerifyBanner", () => ({ VerifyBanner: () => null }));
jest.mock("@/api/vrc", () => {
  const actual = jest.requireActual("@/api/vrc");
  return {
    ...actual,
    cars: { search: jest.fn() },
    market: { search: jest.fn() },
    searchApi: { run: jest.fn().mockResolvedValue(null) },
  };
});

function car(id: number) {
  return {
    id, name: `Car ${id}`, year: 1966, make: "Ford", model: `Model ${id}`, city: "Boise", state: "ID", country: "US",
    transmission: "manual", seats: 4, currency: "USD", daily_rate: "120.00", images: [],
  };
}
const page = (from: number, to: number, count: number) => ({
  count,
  next: null,
  results: Array.from({ length: to - from }, (_, i) => car(from + i)),
});

test("the list opens with 24 cars, the total, and Show more adds the next 24 once", async () => {
  const search = cars.search as jest.Mock;
  search.mockResolvedValueOnce(page(1, 25, 30)).mockResolvedValueOnce(page(25, 31, 30));
  render(<ExploreScreen />);
  await waitFor(() => expect(screen.getByText("30 cars")).toBeTruthy());
  expect(screen.getByText("Showing 24 of 30")).toBeTruthy();
  expect(search).toHaveBeenCalledWith(expect.objectContaining({ limit: "24", offset: "0" }));
  const listed = () => (screen.UNSAFE_getByType(FlatList).props.data as { id: number }[]).map((c) => c.id);
  expect(listed()).toHaveLength(24);

  fireEvent.press(screen.getByText("Show more"));
  await waitFor(() => expect(listed()).toHaveLength(30));
  expect(search).toHaveBeenLastCalledWith(expect.objectContaining({ limit: "24", offset: "24" }));
  expect(new Set(listed()).size).toBe(30);
  expect(screen.getByText("30 cars")).toBeTruthy();
  expect(screen.queryByText("Show more")).toBeNull();
});
