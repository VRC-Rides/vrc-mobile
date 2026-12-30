/** The same menu rules as the website (vrc-web src/lib/memberMenu.ts), with app screens instead of web pages. */
export type MenuKey =
  | "trips"
  | "saved"
  | "license"
  | "requests"
  | "calendar"
  | "cars"
  | "earnings"
  | "messages"
  | "settings"
  | "listings"
  | "offers"
  | "offers_made"
  | "rent_out";

export interface MenuLink {
  key: MenuKey;
  label: string;
}
export interface MenuGroup {
  title: string;
  items: MenuLink[];
}
export interface MemberMenu {
  groups: MenuGroup[];
  /** A separate link below the menu, for someone who only rents. */
  cta: MenuLink | null;
}

const L = (key: MenuKey, label: string): MenuLink => ({ key, label });
const TRIPS = L("trips", "Trips");
const SAVED = L("saved", "Saved");
const LICENSE = L("license", "Driver's license");
const REQUESTS = L("requests", "Requests and bookings");
const CALENDAR = L("calendar", "Calendar");
const MY_CARS = L("cars", "My cars");
const EARNINGS = L("earnings", "Earnings");
const MESSAGES = L("messages", "Messages");
const SETTINGS = L("settings", "Settings");

/**
 * A renter with no cars sees renting only, with a separate way to rent out or sell. An owner sees hosting.
 * Someone who does several things sees clear groups. An admin has no renting, listing, buying or selling here.
 */
export function memberMenu(who: { isAdmin?: boolean; isOwner: boolean; hasTrips: boolean; hasListings: boolean; hasOffersMade?: boolean }): MemberMenu {
  if (who.isAdmin) return { groups: [{ title: "My account", items: [SETTINGS] }], cta: null };
  const hosts = who.isOwner;
  const sells = who.hasListings;
  const rents = who.hasTrips || (!hosts && !sells);
  if (rents && !hosts && !sells) {
    return {
      groups: [{ title: "My account", items: [TRIPS, MESSAGES, SAVED, LICENSE, SETTINGS] }],
      cta: L("rent_out", "Rent out or sell your car"),
    };
  }
  if (!rents && hosts && !sells) {
    return { groups: [{ title: "My account", items: [REQUESTS, CALENDAR, MY_CARS, EARNINGS, MESSAGES, SETTINGS] }], cta: null };
  }
  const groups: MenuGroup[] = [];
  if (rents) groups.push({ title: "Renting", items: [TRIPS, SAVED, LICENSE] });
  if (hosts) groups.push({ title: "Hosting", items: [REQUESTS, CALENDAR, MY_CARS, EARNINGS] });
  if (sells) groups.push({ title: "Selling", items: [L("listings", "My listings"), L("offers", "Offers")] });
  if (who.hasOffersMade) groups.push({ title: "Buying", items: [L("offers_made", "Offers I made")] });
  groups.push({ title: "Account", items: [MESSAGES, SETTINGS] });
  return { groups, cta: null };
}

/** The app screen each menu item opens. */
export const MENU_PATH: Record<MenuKey, { pathname: string; params?: Record<string, string> }> = {
  trips: { pathname: "/(tabs)/trips" },
  requests: { pathname: "/(tabs)/trips", params: { as: "owner" } },
  saved: { pathname: "/saved-searches" },
  license: { pathname: "/settings/documents" },
  calendar: { pathname: "/calendar" },
  cars: { pathname: "/(tabs)/sell" },
  earnings: { pathname: "/earnings" },
  messages: { pathname: "/(tabs)/inbox" },
  settings: { pathname: "/settings" },
  listings: { pathname: "/(tabs)/sell" },
  offers: { pathname: "/offers-received" },
  offers_made: { pathname: "/offers" },
  rent_out: { pathname: "/(tabs)/sell" },
};
