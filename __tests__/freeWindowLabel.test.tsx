import { windowLabel } from "@/components/UnavailableOptions";

describe("closest free dates", () => {
  test("are written like every other date in the app, not as 2027-01-01", () => {
    const label = windowLabel({ start_date: "2027-01-01", start_time: "09:00", end_date: "2027-01-03", end_time: "17:30", text: "2027-01-01 to 2027-01-03", when: "before" });
    expect(label).toBe("Jan 1, 2027, 9:00 AM to Jan 3, 2027, 5:30 PM");
    expect(label).not.toMatch(/2027-01/);
  });
});
