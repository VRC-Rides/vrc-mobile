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

test.each([320, 360, 393, 412, 600, 900])("buttons, rows and fields are at least 44 points tall on a %i wide screen", (width) => {
  const { makeTokens } = require("@/theme/tokens");
  const t = makeTokens(width, 800);
  expect(t.control).toBeGreaterThanOrEqual(MIN_TAP);
  expect(t.controlTall).toBeGreaterThanOrEqual(MIN_TAP);
  expect(t.square).toBeGreaterThanOrEqual(MIN_TAP);
});

test("the new screens use only controls that are 44 points or taller", () => {
  const fs = require("fs") as typeof import("fs");
  for (const file of ["app/saved-searches.tsx", "src/components/DamageClaim.tsx", "src/components/SaveSearchButton.tsx", "app/(auth)/reset-password.tsx"]) {
    const source = fs.readFileSync(file, "utf8");
    // Only the shared Button, TextField and Switch box are tapped here; no small Pressable of their own.
    expect(source).not.toMatch(/<Pressable/);
  }
  const box = fs.readFileSync("app/saved-searches.tsx", "utf8").match(/switchBox: \{[^}]*minHeight: (\d+)/);
  expect(Number(box?.[1])).toBeGreaterThanOrEqual(MIN_TAP);
});
