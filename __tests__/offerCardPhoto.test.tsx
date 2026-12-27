import { fireEvent, render, screen, waitFor, within } from "@testing-library/react-native";

import { OfferCard } from "@/components/OfferCard";
import { resetRouter, router } from "../test-utils/routerMock";

jest.mock("@/api/vrc", () => ({
  ...jest.requireActual("@/api/vrc"),
  market: {
    get: async (id: number) => ({ id, asking_price: "14900.00", images: [{ id: 1, url: "http://10.0.2.2:8010/media/falcon.jpg", position: 0 }] }),
  },
}));

const offer = {
  id: 5, listing: 31, listing_title: "1964 Ford Falcon", listing_status: "active", made_by: "buyer", amount: "14200",
  currency: "USD", message: "", status: "pending", expires_at: "2099-01-01T00:00:00Z", viewer_party: "buyer",
  can_respond: false, contacts: null, buyer_name: "Sam",
} as never;

beforeEach(() => resetRouter());

test("the offer card shows the car's photo and opens the listing", async () => {
  render(<OfferCard o={offer} onChange={jest.fn()} />);
  const photo = await screen.findByTestId("offer-photo");
  expect(photo.props.source.uri).toContain("falcon.jpg");
  fireEvent.press(screen.getByRole("link", { name: "1964 Ford Falcon" }));
  await waitFor(() => expect(router.push).toHaveBeenCalledWith({ pathname: "/listing/[id]", params: { id: "31" } }));
});

test("the counter-offer box has a dollar prefix and an example", async () => {
  const mine = { ...(offer as object), can_respond: true, viewer_party: "seller", made_by: "buyer" } as never;
  render(<OfferCard o={mine} onChange={jest.fn()} />);
  expect(await screen.findByPlaceholderText("e.g. 14,200")).toBeTruthy();
  expect(screen.getByText("$")).toBeTruthy();
});

test("the currency hint sits under the counter row, so the Counter button lines up with the box", async () => {
  const mine = { ...(offer as object), can_respond: true, viewer_party: "seller", made_by: "buyer" } as never;
  render(<OfferCard o={mine} onChange={jest.fn()} />);
  const hint = await screen.findByText("In US dollars.");
  // The nearest wrapper holding the hint and the box also holds the Counter button: the hint is not inside the box's own column.
  let p = hint.parent;
  while (p && !within(p).queryByPlaceholderText("e.g. 14,200")) p = p.parent;
  expect(p && within(p).queryByRole("button", { name: "Counter" })).toBeTruthy();
});

test("the offer card shows the asking price next to the offer", async () => {
  render(<OfferCard o={offer} onChange={jest.fn()} />);
  expect(await screen.findByText("Asking $14,900")).toBeTruthy();
});
