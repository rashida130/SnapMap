import type { Bounds } from "@/lib/types";

export const round = (n: number, digits = 4) => {
  const f = 10 ** digits;
  return Math.round(n * f) / f;
};

export function roundBounds(b: Bounds): Bounds {
  return { north: round(b.north), south: round(b.south), east: round(b.east), west: round(b.west) };
}

export function sameBounds(a: Bounds | null, b: Bounds | null) {
  if (!a || !b) return a === b;
  return a.north === b.north && a.south === b.south && a.east === b.east && a.west === b.west;
}

// The tile layer and camera are confined to one world.
export function boundsFromMap(map: import("leaflet").Map): Bounds {
  const b = map.getBounds();
  return roundBounds({
    north: Math.min(85, b.getNorth()),
    south: Math.max(-85, b.getSouth()),
    west: Math.max(-180, b.getWest()),
    east: Math.min(180, b.getEast()),
  });
}
