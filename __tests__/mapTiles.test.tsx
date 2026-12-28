import { render, screen } from "@testing-library/react-native";
import { Image } from "react-native";

import { AreaMap } from "@/components/AreaMap";

describe("map tiles", () => {
  test("every tile request names the app, or OpenStreetMap answers Access blocked", () => {
    render(<AreaMap area={{ lat: 43.01, lng: -87.9, radius_m: 1500, exact: false }} address={null} />);
    const map = screen.getByLabelText("Map of the area the car is in");
    const tiles = map.findAllByType(Image);
    expect(tiles.length).toBe(9);
    for (const tile of tiles) {
      const src = tile.props.source as { uri: string; headers?: Record<string, string> };
      expect(src.headers?.["User-Agent"]).toMatch(/VRCRides/);
    }
  });
});
