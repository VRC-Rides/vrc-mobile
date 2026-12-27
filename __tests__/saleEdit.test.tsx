import { render, screen } from "@testing-library/react-native";

import EditSaleScreen from "../app/sell/[id]";
import { draftFromListing, EMPTY_SALE, salePayload, SaleForm, validateSale } from "@/components/SaleForm";
import { resetRouter, setRoute } from "../test-utils/routerMock";

let mockOffers: Record<string, unknown>[] = [];
jest.mock("@/api/vrc", () => ({
  ...jest.requireActual("@/api/vrc"),
  market: {
    get: async () => ({
      id: 7, title: "1979 Mercury Cougar XR-7", year: 1979, make: "Mercury", model: "Cougar", asking_price: "14900.00", mileage: 92300,
      transmission: "Automatic", title_status: "clean", country: "CA", state: "ON", city: "Toronto", negotiable: true, status: "active",
      publish_issues: [], images: [],
    }),
    documents: async () => [],
    listingOffers: async () => mockOffers,
    myOffers: async () => [],
  },
}));

beforeEach(() => {
  resetRouter();
  setRoute("/sell/7", { id: "7" });
  mockOffers = [];
});

const listing = { year: 1979, make: "Mercury", model: "Cougar", asking_price: "14900.00", mileage: 92300, transmission: "Automatic", country: "CA" };

test("the saved price and mileage read like the create form: commas, no .00", () => {
  const d = draftFromListing(listing as never);
  expect(d.asking_price).toBe("14,900");
  expect(d.mileage).toBe("92,300");
  expect(d.transmission).toBe("automatic");
});

test("commas typed in the price and mileage are dropped before saving", () => {
  const p = salePayload({ ...EMPTY_SALE, asking_price: "14,900", mileage: "92,300" });
  expect(p.asking_price).toBe("14900");
  expect(p.mileage).toBe(92300);
  expect(validateSale({ ...EMPTY_SALE, year: "1979", make: "a", model: "b", asking_price: "14,900", title_status: "clean", transmission: "manual" })).toEqual({});
});

test("the asking price has a currency prefix", () => {
  render(<SaleForm initial={{ ...EMPTY_SALE, country: "CA" }} submitLabel="Save" onSaved={jest.fn()} />);
  expect(screen.getByText("CA$")).toBeTruthy();
});

test("the edit screen highlights the saved transmission and shows the open offer", async () => {
  mockOffers = [
    { id: 3, listing: 7, listing_title: "1979 Mercury Cougar XR-7", status: "pending", made_by: "buyer", amount: "13500", currency: "CAD", viewer_party: "seller", can_respond: true, buyer_name: "Riley", expires_at: "2099-01-01T00:00:00Z", message: "", contacts: null, listing_status: "active" },
  ];
  render(<EditSaleScreen />);
  const auto = await screen.findByRole("button", { name: "Automatic" });
  expect(auto.props.accessibilityState.selected).toBe(true);
  expect(screen.getByRole("button", { name: "Manual" }).props.accessibilityState.selected).toBe(false);
  expect(await screen.findByText("Open offer")).toBeTruthy();
  expect(screen.getByText(/Offer from Riley/)).toBeTruthy();
});
