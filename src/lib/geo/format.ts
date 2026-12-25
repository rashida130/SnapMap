/** "850 m", "1.2 km", "340 km". */
export function formatDistance(meters: number): string {
  if (meters < 1000) return `${Math.max(10, Math.round(meters / 10) * 10)} m`;
  const km = meters / 1000;
  return km >= 100 ? `${Math.round(km)} km` : `${km.toFixed(1)} km`;
}

/** 3 -> "03" for labels like "// 03 photos". */
export const pad2 = (n: number) => String(n).padStart(2, "0");
