import { Image, Linking, Text, View } from "react-native";

import type { AreaCircle } from "@/api/vrc";
import { Button } from "@/components/Button";
import { useUi } from "@/components/UI";
import { makeStyles, palette, useTokens } from "@/theme/tokens";

const TILE = "https://tile.openstreetmap.org";

/** OpenStreetMap refuses tile requests that do not say which app asks ("Access blocked"), so every tile names the app. */
export function tileSource(url: string): { uri: string; headers: Record<string, string> } {
  return { uri: url, headers: { "User-Agent": "VRCRides-app/0.1 (vrcrides@gmail.com)" } };
}

/** Which map tiles to draw and where the circle goes, for a map `width` dp wide. Pure, so it can be tested. */
export function areaLayout(area: AreaCircle, width: number): {
  zoom: number;
  tile: number;
  tiles: { url: string; left: number; top: number }[];
  circle: number;
  height: number;
} {
  const rad = (area.lat * Math.PI) / 180;
  const tile = width / 2;
  const height = Math.round(width * 0.6);
  // The circle should take about a third of the map; an exact point has no circle and gets a closer view.
  const wantPx = width * 0.32;
  let zoom = area.radius_m > 0 ? 8 : 15;
  if (area.radius_m > 0) {
    for (let z = 8; z <= 16; z += 1) {
      const mpp = (156543.03392 * Math.cos(rad)) / 2 ** z;
      if ((area.radius_m / mpp) * (tile / 256) <= wantPx) zoom = z;
    }
  }
  const n = 2 ** zoom;
  const x = ((area.lng + 180) / 360) * n;
  const y = ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * n;
  const tx = Math.floor(x);
  const ty = Math.floor(y);
  const tiles: { url: string; left: number; top: number }[] = [];
  for (let dy = -1; dy <= 1; dy += 1) {
    for (let dx = -1; dx <= 1; dx += 1) {
      const col = (((tx + dx) % n) + n) % n;
      const row = ty + dy;
      if (row < 0 || row >= n) continue;
      tiles.push({
        url: `${TILE}/${zoom}/${col}/${row}.png`,
        left: width / 2 + (dx - (x - tx)) * tile,
        top: height / 2 + (dy - (y - ty)) * tile,
      });
    }
  }
  const mpp = (156543.03392 * Math.cos(rad)) / 2 ** zoom;
  const circle = area.radius_m > 0 ? Math.round(2 * (area.radius_m / mpp) * (tile / 256)) : 0;
  return { zoom, tile, tiles, circle, height };
}

/**
 * The car's area on a map: a circle over the ZIP or postal area, never a pin, so the street address stays private until the
 * booking is confirmed. When the owner chose to show a business address (`exact`), it is a pin and the address is written out.
 */
export function AreaMap({ area, address }: { area: AreaCircle; address?: string | null }): React.JSX.Element {
  const ui = useUi();
  const styles = useStyles();
  const t = useTokens();
  const width = Math.min(t.width - 2 * t.gutter, t.px(42));
  const m = areaLayout(area, width);
  const link = `https://www.google.com/maps/search/?api=1&query=${area.lat},${area.lng}`;
  return (
    <View style={styles.wrap}>
      <View style={[styles.map, { width, height: m.height }]} accessible accessibilityLabel={area.exact ? "Map of the pickup place" : "Map of the area the car is in"}>
        {m.tiles.map((x) => (
          <Image key={x.url} source={tileSource(x.url)} style={{ position: "absolute", left: x.left, top: x.top, width: m.tile, height: m.tile }} />
        ))}
        {area.exact ? (
          <View style={[styles.pin, { left: width / 2 - t.px(0.6), top: m.height / 2 - t.px(0.6) }]} />
        ) : (
          <View
            style={[styles.circle, { width: m.circle, height: m.circle, borderRadius: m.circle / 2, left: width / 2 - m.circle / 2, top: m.height / 2 - m.circle / 2 }]}
          />
        )}
        <Text style={styles.credit}>© OpenStreetMap contributors</Text>
      </View>
      <Text style={ui.muted}>{area.exact && address ? address : "Exact address after your booking is confirmed."}</Text>
      <Button label="Show area in maps" variant="ghost" onPress={() => void Linking.openURL(link)} />
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  wrap: { gap: t.spacing.sm, paddingVertical: t.spacing.sm },
  map: { overflow: "hidden", backgroundColor: palette.surfaceAlt, borderRadius: t.radius.md },
  circle: { position: "absolute", backgroundColor: "rgba(125,26,32,0.18)", borderWidth: 2, borderColor: palette.primary },
  pin: { position: "absolute", width: t.px(1.2), height: t.px(1.2), borderRadius: t.px(0.6), backgroundColor: palette.primary, borderWidth: 2, borderColor: palette.surface },
  credit: { position: "absolute", right: t.spacing.xs, bottom: t.spacing.xs, ...t.typography.micro, color: palette.text, backgroundColor: "rgba(255,255,255,0.8)", paddingHorizontal: t.spacing.xs },
}));
