import { safeNotificationPath } from "@/lib/push";

jest.mock("expo-notifications", () => ({ setNotificationHandler: jest.fn() }));
jest.mock("expo-device", () => ({}));

test("a booking push opens its app path", () => {
  expect(safeNotificationPath({ type: "booking_update", url: "/booking/12" })).toBe("/booking/12");
});

test("a saved search push opens the saved searches, whatever web path it carries", () => {
  expect(safeNotificationPath({ type: "saved_search_match", url: "/vehicles" })).toBe("/saved-searches");
  expect(safeNotificationPath({ type: "saved_search_match" })).toBe("/saved-searches");
});

test("anything that is not an app path is ignored", () => {
  expect(safeNotificationPath({ url: "https://evil.example" })).toBeNull();
  expect(safeNotificationPath({ url: "//evil.example" })).toBeNull();
  expect(safeNotificationPath(null)).toBeNull();
});
