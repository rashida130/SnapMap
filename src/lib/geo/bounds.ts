import type { Bounds, LatLng } from "@/lib/types";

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

/**
 * Read the visible area from a Google map, rounded to 4 decimals so the query key is stable.
 * Zoomed far out (or across the antimeridian) Google returns a wrapped range, so we widen to the
 * whole world; the RPC takes plain min/max longitude.
 */
export function boundsFromMap(map: google.maps.Map): Bounds | null {
  const b = map.getBounds();
  if (!b) return null;
  const ne = b.getNorthEast();
  const sw = b.getSouthWest();
  let west = sw.lng();
  let east = ne.lng();
  if (west > east || east - west >= 359) {
    west = -180;
    east = 180;
  }
  return roundBounds({
    north: Math.min(85, ne.lat()),
    south: Math.max(-85, sw.lat()),
    east,
    west,
  });
}

/** Convert a pixel inside the map container to a lat/lng (used for touch long-press). */
export function pixelToLatLng(map: google.maps.Map, x: number, y: number): LatLng | null {
  const projection = map.getProjection();
  const bounds = map.getBounds();
  const zoom = map.getZoom();
  if (!projection || !bounds || zoom === undefined) return null;
  const topRight = projection.fromLatLngToPoint(bounds.getNorthEast());
  const bottomLeft = projection.fromLatLngToPoint(bounds.getSouthWest());
  if (!topRight || !bottomLeft) return null;
  const scale = 2 ** zoom;
  const point = new google.maps.Point(x / scale + bottomLeft.x, y / scale + topRight.y);
  const ll = projection.fromPointToLatLng(point);
  return ll ? { lat: ll.lat(), lng: ll.lng() } : null;
}
