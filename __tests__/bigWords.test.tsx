import { render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";

import type { Booking } from "@/api/vrc";
import { TripStages } from "@/components/TripStages";
import { Segmented } from "@/components/UI";

let mockFontScale = 1;
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: 411, height: 900, scale: 2.6, fontScale: mockFontScale }),
}));
const scale = (fontScale: number): void => {
  mockFontScale = fontScale;
};
const booking = { status: "completed", instant_book: false, viewer_role: "renter", start_at: "2026-01-01T10:00:00Z" } as unknown as Booking;

test("at normal text the trip steps sit four to a row", () => {
  scale(1);
  render(<TripStages b={booking} />);
  expect(StyleSheet.flatten(screen.getByText(/^Payment/).props.style).width).toBe("25%");
});

test("at double text each trip step has its own line, so no word is split", () => {
  scale(2);
  render(<TripStages b={booking} />);
  expect(StyleSheet.flatten(screen.getByText(/^Payment/).props.style).width).toBe("100%");
});

test("tabs wrap instead of running off the edge at large text", () => {
  scale(2);
  render(<Segmented options={[{ value: "a", label: "Renting" }, { value: "b", label: "Bookings of my cars" }]} value="a" onChange={jest.fn()} />);
  expect(StyleSheet.flatten(screen.UNSAFE_getByProps({ accessibilityRole: "tablist" }).props.style).flexWrap).toBe("wrap");
});
