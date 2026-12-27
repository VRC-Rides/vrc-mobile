import { render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";

import type { Vehicle } from "@/api/vrc";
import { CarCard } from "@/components/Cards";
import { MIN_TAP, tapSlop } from "@/theme/tokens";

jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: 360, height: 640, scale: 2, fontScale: 1 }),
}));
jest.mock("@/auth/AuthContext", () => ({ useAuth: () => ({ user: null }) }));

test("tapSlop grows a small control to the minimum touch size and leaves big ones alone", () => {
  expect(tapSlop(34)).toBe(5);
  expect(tapSlop(MIN_TAP)).toBe(0);
  expect(tapSlop(60)).toBe(0);
});

test("the photo arrows can be hit as a 44 point target on a small screen", () => {
  const car = {
    id: 7, name: "Mustang", year: 1966, make: "Ford", model: "Mustang", city: "Boise", state: "ID", country: "US",
    transmission: "manual", seats: 4, currency: "USD", daily_rate: "120.00",
    images: [1, 2].map((n) => ({ id: n, url: `http://x/${n}.webp`, position: n })),
  } as Vehicle;
  render(<CarCard car={car} onPress={jest.fn()} />);
  const next = screen.getByLabelText("Next photo");
  const size = StyleSheet.flatten(next.props.style).width as number;
  const slop = next.props.hitSlop as number;
  expect(size + 2 * slop).toBeGreaterThanOrEqual(MIN_TAP);
});

test("the Rent and Buy tabs reach sideways so a short word is still a wide target", () => {
  const { Segmented } = require("@/components/UI");
  render(
    <Segmented
      options={[{ value: "rent", label: "Rent" }, { value: "buy", label: "Buy" }]}
      value="rent"
      onChange={jest.fn()}
    />,
  );
  const hit = screen.getByRole("tab", { name: "Buy" }).props.hitSlop as { left: number; right: number };
  expect(hit.left).toBeGreaterThanOrEqual(8);
  expect(hit.right).toBeGreaterThanOrEqual(8);
});
