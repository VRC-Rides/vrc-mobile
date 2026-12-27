import { render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";

import type { Booking } from "@/api/vrc";
import { BookingRow } from "@/components/BookingRow";

const booking = {
  id: 1, vehicle_name: "1977 Studebaker Avanti", vehicle_image: "http://x/1.webp", status: "awaiting_payment",
  start_at: "2027-01-03T17:00:00Z", end_at: "2027-01-05T17:00:00Z", timezone: "America/Boise", currency: "USD",
  total_amount: "180.00", viewer_role: "renter",
} as unknown as Booking;

/** A trip row on a small phone or at large text: the car name keeps a readable width, and the status and
 *  amount drop below the name instead of squeezing it to one letter per line. */
test("the car name keeps a minimum width and the status wraps below when the row is narrow", () => {
  render(<BookingRow b={booking} onPress={jest.fn()} />);
  const row = StyleSheet.flatten(screen.getByRole("button").props.style);
  expect(row.flexWrap).toBe("wrap");
  let node = screen.getByText("1977 Studebaker Avanti").parent;
  let minWidth: number | undefined;
  while (node && minWidth === undefined) {
    minWidth = StyleSheet.flatten(node.props.style)?.minWidth;
    node = node.parent;
  }
  expect(minWidth).toBeGreaterThan(100);
});
