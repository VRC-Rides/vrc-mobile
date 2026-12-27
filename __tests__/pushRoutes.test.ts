import { existsSync } from "node:fs";
import path from "node:path";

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

// Every route the server puts in a push (PUSH_EVENTS in vrc-backend/notifications/push.py) must be a screen of the app.

const SERVER_ROUTES = ["/booking/12", "/messages/7", "/listing/5", "/saved-searches"];

test.each(SERVER_ROUTES)("a tap on a push that carries %s opens a screen that exists", (url) => {
  const target = safeNotificationPath({ type: "x", url });
  expect(target).toBe(url);
  const parts = url.split("/").filter(Boolean);
  const dynamic = parts.length === 2 ? `${parts[0]}/[id].tsx` : `${parts[0]}.tsx`;
  expect(existsSync(path.join(__dirname, "..", "app", dynamic))).toBe(true);
});
