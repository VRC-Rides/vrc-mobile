import { forgetTrip, saveTripToken, savedTrips, tripTokenFor } from "@/lib/tripToken";

const store: Record<string, string> = {};
jest.mock("@/auth/storage", () => ({
  getItem: jest.fn(async (k: string) => store[k] ?? null),
  setItem: jest.fn(async (k: string, v: string | null) => {
    if (v === null) delete store[k];
    else store[k] = v;
  }),
}));

test("a trip token is kept per booking, listed newest first, and can be forgotten", async () => {
  await saveTripToken(1, "aaa", "Mustang");
  await saveTripToken(2, "bbb", "Falcon");
  expect(await tripTokenFor(1)).toBe("aaa");
  expect(await tripTokenFor(2)).toBe("bbb");
  expect((await savedTrips()).map((t) => t.bookingId)).toEqual([2, 1]);
  await saveTripToken(1, "ccc", "Mustang");
  expect(await tripTokenFor(1)).toBe("ccc");
  expect((await savedTrips()).map((t) => t.bookingId)).toEqual([1, 2]);
  await forgetTrip(1);
  expect(await tripTokenFor(1)).toBeNull();
  expect((await savedTrips()).map((t) => t.bookingId)).toEqual([2]);
});
