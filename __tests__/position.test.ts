import { decodePosition, encodePosition, fromParams } from "@/lib/position";
import { filterQuery, NO_FILTERS } from "@/lib/filters";

describe("position", () => {
  it("rounds to 2 decimals and sends from_lat/from_lng", () => {
    const p = encodePosition(32.71571, -117.16109);
    expect(decodePosition(p)).toEqual({ lat: "32.72", lng: "-117.16" });
    expect(fromParams(p)).toEqual({ from_lat: "32.72", from_lng: "-117.16" });
  });
  it("sends a typed place as from_near and nothing when empty", () => {
    expect(fromParams("92101")).toEqual({ from_near: "92101" });
    expect(fromParams("")).toEqual({});
    expect(fromParams("pos:bad")).toEqual({});
  });
  it("searches near the person when they gave a position, without a typed place", () => {
    const q = filterQuery({ ...NO_FILTERS, lat: "32.72", lng: "-117.16" }, "");
    expect(q).toMatchObject({ lat: "32.72", lng: "-117.16", radius_km: "161", near: undefined });
    const typed = filterQuery({ ...NO_FILTERS, city: "Boise", lat: "32.72", lng: "-117.16" }, "");
    expect(typed.lat).toBeUndefined();
    expect(typed.near).toBe("Boise");
  });
  it("measures from a remembered position when no place is searched", () => {
    expect(filterQuery(NO_FILTERS, encodePosition(32.7, -117.1))).toMatchObject({ from_lat: "32.70", from_lng: "-117.10" });
  });
});
