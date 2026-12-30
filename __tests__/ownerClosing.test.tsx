import { fireEvent, render, screen } from "@testing-library/react-native";
import { Alert } from "react-native";

import OffersReceivedScreen from "../app/offers-received";
import {
  deadlineText,
  distanceFromYou,
  offersWaitingFirst,
} from "../src/lib/format";
import { MENU_PATH, memberMenu } from "../src/lib/memberMenu";
import { photoPart } from "../src/lib/upload";
import { resetRouter } from "../test-utils/routerMock";

let mockAsked: string[] = [];
let mockOffers: Record<string, unknown>[] = [];
const mockRespond = jest.fn(async () => ({}));
jest.mock("@/api/vrc", () => ({
  ...jest.requireActual("@/api/vrc"),
  market: {
    myOffers: async (as: string) => (
      mockAsked.push(as),
      as === "seller" ? mockOffers : []
    ),
    get: async () => ({ images: [], asking_price: "15000" }),
    respond: (...a: unknown[]) =>
      (mockRespond as (...x: unknown[]) => Promise<unknown>)(...a),
  },
}));

const offer = (
  id: number,
  status: string,
  over: Record<string, unknown> = {},
) => ({
  id,
  listing: 9,
  listing_title: "1967 Shelby GT500",
  listing_status: "active",
  made_by: "buyer",
  parent: null,
  amount: "13410",
  currency: "USD",
  message: "",
  status,
  expires_at: "2026-12-30T17:13:00Z",
  expires_text: "Dec 30, 2026, 9:13 AM, Pacific time",
  created_at: "2026-12-28T10:00:00Z",
  viewer_party: "seller",
  can_respond: status === "pending",
  contacts: null,
  buyer_name: "Riley",
  ...over,
});

beforeEach(() => {
  resetRouter();
  mockAsked = [];
  mockRespond.mockClear();
});

test("deadlines name the car's zone, using the server's wording first", () => {
  expect(deadlineText("2026-12-30T17:13:00Z", "America/Los_Angeles")).toBe(
    "Dec 30, 2026, 9:13 AM, Pacific time",
  );
  expect(
    deadlineText(
      "2026-12-30T17:13:00Z",
      "America/Boise",
      "Dec 30, 2026, 10:13 AM, Mountain time",
    ),
  ).toBe("Dec 30, 2026, 10:13 AM, Mountain time");
  expect(deadlineText("2026-12-30T17:13:00Z")).toMatch(
    /\d{4}, \d+:\d{2} (AM|PM),? [A-Z]/,
  );
});

test("offers waiting come first, soonest deadline first", () => {
  const sorted = offersWaitingFirst([
    offer(1, "cancelled"),
    offer(2, "pending", { expires_at: "2026-12-31T00:00:00Z" }),
    offer(4, "pending", { expires_at: "2026-12-30T00:00:00Z" }),
  ] as never[]) as { id: number }[];
  expect(sorted.map((o) => o.id)).toEqual([4, 2, 1]);
});

test("one distance unit per car page: the car's country decides", () => {
  expect(
    distanceFromYou({
      country: "US",
      distance_km: 1323,
      distance_text: "1323 km from you",
    }),
  ).toBe("822 miles from you");
  expect(
    distanceFromYou({
      country: "CA",
      distance_km: 823,
      distance_text: "512 miles from you",
    }),
  ).toBe("823 km from you");
  expect(
    distanceFromYou({
      country: "US",
      distance_km: null,
      distance_text: "5 miles from you",
    }),
  ).toBe("5 miles from you");
});

test("the menu opens offers received from Selling and offers made from Buying", () => {
  const menu = memberMenu({
    isOwner: true,
    hasTrips: false,
    hasListings: true,
    hasOffersMade: true,
  });
  const items = menu.groups.flatMap((g) =>
    g.items.map((i) => `${g.title}:${i.label}`),
  );
  expect(items).toContain("Selling:Offers");
  expect(items).toContain("Buying:Offers I made");
  expect(MENU_PATH.offers.pathname).toBe("/offers-received");
  expect(MENU_PATH.offers_made.pathname).toBe("/offers");
  expect(
    memberMenu({
      isOwner: true,
      hasTrips: false,
      hasListings: true,
    }).groups.map((g) => g.title),
  ).not.toContain("Buying");
});

test("a HEIC photo that was re-encoded goes up as a JPEG", () => {
  expect(
    photoPart({
      uri: "file:///c/IMG_1.jpg",
      fileName: "IMG_1.HEIC",
      mimeType: "image/heic",
    }),
  ).toMatchObject({ name: "IMG_1.jpg", type: "image/jpeg" });
  expect(
    photoPart({
      uri: "file:///c/IMG_2.heic",
      fileName: "IMG_2.heic",
      mimeType: "image/heic",
    }),
  ).toMatchObject({ type: "image/heic" });
});

test("offers received list waiting ones first, with the deadline and a decline confirmation", async () => {
  mockOffers = [offer(1, "cancelled"), offer(2, "pending")];
  const alert = jest.spyOn(Alert, "alert").mockImplementation(() => undefined);
  render(<OffersReceivedScreen />);
  expect(
    await screen.findByText("Answer by Dec 30, 2026, 9:13 AM, Pacific time"),
  ).toBeTruthy();
  expect(mockAsked).toContain("seller");
  expect(screen.queryByText("No offers on your cars yet")).toBeNull();
  expect(screen.getByText("Accept")).toBeTruthy();
  expect(screen.getByText("Counter")).toBeTruthy();
  fireEvent.press(screen.getByText("Decline"));
  expect(alert).toHaveBeenCalledWith(
    "Decline this offer?",
    expect.any(String),
    expect.any(Array),
  );
  expect(mockRespond).not.toHaveBeenCalled();
  const buttons = alert.mock.calls[0]?.[2] as {
    text: string;
    onPress?: () => void;
  }[];
  buttons.find((b) => b.text === "Decline offer")?.onPress?.();
  expect(mockRespond).toHaveBeenCalledWith(2, "decline");
});
