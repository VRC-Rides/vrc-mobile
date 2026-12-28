import { cars } from "@/api/vrc";

// The car page asks for the distance from the person's remembered place. The API gives a distance for one
// car only from `from_near` (`near` is a search filter), so that is what the app must send.
describe("car page distance", () => {
  const realFetch = global.fetch;
  afterEach(() => {
    global.fetch = realFetch;
  });

  it("sends the remembered place as from_near", async () => {
    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      headers: { get: () => "application/json" },
      json: async () => ({ id: 7 }),
      text: async () => '{"id":7}',
    });
    global.fetch = fetchMock as never;
    await cars.get(7, "53207");
    const url = String(fetchMock.mock.calls[0][0]);
    expect(url).toContain("/api/vehicles/7/");
    expect(url).toContain("from_near=53207");
    expect(url).not.toMatch(/[?&]near=/);
  });
});
