import * as Location from "expo-location";

import { LOCATION_REFUSED, locateMe } from "@/lib/locate";

jest.mock("expo-location", () => ({
  requestForegroundPermissionsAsync: jest.fn(),
  getLastKnownPositionAsync: jest.fn(),
  getCurrentPositionAsync: jest.fn(),
  Accuracy: { Balanced: 3 },
}));
const L = Location as jest.Mocked<typeof Location>;

describe("locateMe", () => {
  it("says so plainly when the permission is refused, and reads no position", async () => {
    L.requestForegroundPermissionsAsync.mockResolvedValue({ granted: false } as never);
    expect(await locateMe()).toEqual({ ok: false, message: LOCATION_REFUSED });
    expect(L.getCurrentPositionAsync).not.toHaveBeenCalled();
  });
  it("returns the position when allowed", async () => {
    L.requestForegroundPermissionsAsync.mockResolvedValue({ granted: true } as never);
    L.getLastKnownPositionAsync.mockResolvedValue(null);
    L.getCurrentPositionAsync.mockResolvedValue({ coords: { latitude: 32.7, longitude: -117.1 } } as never);
    expect(await locateMe()).toEqual({ ok: true, lat: 32.7, lng: -117.1 });
  });
  it("fails softly when the phone cannot say", async () => {
    L.requestForegroundPermissionsAsync.mockResolvedValue({ granted: true } as never);
    L.getLastKnownPositionAsync.mockResolvedValue(null);
    L.getCurrentPositionAsync.mockRejectedValue(new Error("off"));
    expect((await locateMe()).ok).toBe(false);
  });
});

describe("locateMe without a fix", () => {
  it("gives up after a while instead of waiting for ever", async () => {
    jest.useFakeTimers();
    L.requestForegroundPermissionsAsync.mockResolvedValue({ granted: true } as never);
    L.getLastKnownPositionAsync.mockResolvedValue(null);
    L.getCurrentPositionAsync.mockReturnValue(new Promise(() => undefined) as never);
    const result = locateMe();
    await jest.advanceTimersByTimeAsync(11000);
    expect((await result).ok).toBe(false);
    jest.useRealTimers();
  });
});
