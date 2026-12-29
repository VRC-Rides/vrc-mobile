import { dateRangeText } from "@/lib/format";
import { endedText } from "@/lib/tripStages";

/** Faults seen on the emulator against live QA in the final walk. */
describe("walk fixes", () => {
  test("the time zone is said once after both dates", () => {
    expect(dateRangeText("Jan 1, 2027, 10:00 AM, Mountain time", "Jan 3, 2027, 10:00 AM, Mountain time")).toBe(
      "Jan 1, 2027, 10:00 AM to Jan 3, 2027, 10:00 AM, Mountain time",
    );
    // Different zones (never expected, but kept honest): both are said.
    expect(dateRangeText("Jan 1, 2027, 10:00 AM, Mountain time", "Jan 3, 2027, 10:00 AM, Pacific time")).toBe(
      "Jan 1, 2027, 10:00 AM, Mountain time to Jan 3, 2027, 10:00 AM, Pacific time",
    );
  });

  test("a canceled trip says how much comes back", () => {
    const b = { status: "cancelled", cancelled_by: "renter", viewer_role: "renter", refund_amount: "450.00", currency: "USD" } as Parameters<typeof endedText>[0];
    expect(endedText(b)).toBe("You canceled this trip. Refund: $450 to your original payment method. It may take a few business days to appear on your statement.");
    expect(endedText({ ...b, refund_amount: "0.00" })).toBe("You canceled this trip. No refund applies under the cancellation policy for this booking.");
    expect(endedText({ ...b, refund_amount: undefined })).toBe("You canceled this trip.");
  });
});
