// Shared constants — Snapmap Shared Contract, Section 6.3.
import type { Category } from "./types";

export const CATEGORIES: { value: Category; label: string; color: string }[] = [
  { value: "nature",       label: "Nature",        color: "#6FCF7F" },
  { value: "viewpoint",    label: "Viewpoint",     color: "#7FB2E5" },
  { value: "cityscape",    label: "Cityscape",     color: "#A99CF0" },
  { value: "architecture", label: "Architecture",  color: "#E0B97A" },
  { value: "beach_water",  label: "Beach & Water", color: "#5CC8D6" },
  { value: "street_art",   label: "Street Art",    color: "#F07FB0" },
  { value: "food_cafe",    label: "Food & Café",   color: "#F2A65A" },
  { value: "night",        label: "Night",         color: "#8C93F2" },
  { value: "other",        label: "Other",         color: "#9FB4C6" },
];
export const MAX_PHOTOS_PER_POST = 10;
export const MAX_PHOTO_BYTES = 500 * 1024;
export const MAX_PHOTO_EDGE_PX = 2048;
export const DUPLICATE_RADIUS_M = 50;
export const WORLD_VIEW = { center: { lat: 20, lng: 0 }, zoom: 2 };
export const USER_VIEW_ZOOM = 12;
export const MAX_POIS_IN_VIEW = 200;
export const PAGE_SIZE = 20;
export const STORAGE_BUCKETS = { photos: "post-photos", avatars: "avatars" } as const;
