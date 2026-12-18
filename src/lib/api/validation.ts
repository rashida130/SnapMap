// Zod schemas with the limits from the contract. Shared by the real and mock
// implementations so both reject exactly the same input.
import { z } from "zod";
import { MAX_PHOTO_BYTES, MAX_PHOTOS_PER_POST } from "../constants";
import type { AppError, Category, PreparedPhoto } from "../types";
import { DEFAULT_MESSAGES } from "./errors";

const categoryValues = [
  "nature", "viewpoint", "cityscape", "architecture", "beach_water",
  "street_art", "food_cafe", "night", "other",
] as const satisfies readonly Category[];

export const categorySchema = z.enum(categoryValues);
export const uuidSchema = z.uuid();
export const latLngSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});
export const boundsSchema = z.object({
  north: z.number().min(-90).max(90),
  south: z.number().min(-90).max(90),
  east: z.number().min(-180).max(180),
  west: z.number().min(-180).max(180),
});

export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9_]{3,20}$/, "Usernames are 3 to 20 characters: lowercase letters, numbers and _.");
export const displayNameSchema = z.string().trim().min(1, "Please enter a display name.").max(50, "Display names are at most 50 characters.");
export const bioSchema = z.string().trim().max(280, "Bios are at most 280 characters.");
export const emailSchema = z.email("Please enter a valid email address.").trim();
export const passwordSchema = z.string().min(8, "Passwords need at least 8 characters.");
export const poiNameSchema = z.string().trim().min(2, "Spot names need at least 2 characters.").max(80, "Spot names are at most 80 characters.");
export const poiDescriptionSchema = z.string().trim().max(1000, "Descriptions are at most 1000 characters.");
export const captionSchema = z.string().trim().max(500, "Captions are at most 500 characters.");

export const signUpSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  username: usernameSchema,
  displayName: displayNameSchema,
});
export const signInSchema = z.object({
  email: z.string().trim().min(1),
  password: z.string().min(1),
});
export const createPoiSchema = z.object({
  name: poiNameSchema,
  description: poiDescriptionSchema.optional(),
  category: categorySchema,
  location: latLngSchema,
});
export const updatePoiSchema = z.object({
  name: poiNameSchema.optional(),
  description: poiDescriptionSchema.nullable().optional(),
  category: categorySchema.optional(),
});
export const updateProfileSchema = z.object({
  username: usernameSchema.optional(),
  displayName: displayNameSchema.optional(),
  bio: bioSchema.nullable().optional(),
});

/** Turns a failed Zod parse into an AppError with the first issue's message. */
export function validationError(err: z.ZodError): AppError {
  const first = err.issues[0];
  const custom = first && first.message && !first.message.startsWith("Invalid") ? first.message : null;
  return { code: "VALIDATION", message: custom ?? DEFAULT_MESSAGES.VALIDATION };
}

/** Checks photos for createPost / uploadAvatar. Returns an AppError or null. */
export function checkPhotos(photos: PreparedPhoto[], max: number = MAX_PHOTOS_PER_POST): AppError | null {
  if (!Array.isArray(photos) || photos.length === 0) {
    return { code: "VALIDATION", message: "Add at least one photo." };
  }
  if (photos.length > max) {
    return { code: "TOO_MANY_PHOTOS", message: DEFAULT_MESSAGES.TOO_MANY_PHOTOS };
  }
  for (const p of photos) {
    if (!(p.blob instanceof Blob) || !(p.width > 0) || !(p.height > 0)) {
      return { code: "VALIDATION", message: "One of the photos couldn't be read." };
    }
    if (p.blob.type && p.blob.type !== "image/webp") {
      return { code: "VALIDATION", message: "Photos must be converted to WebP before upload." };
    }
    if (p.blob.size > MAX_PHOTO_BYTES) {
      return { code: "PHOTO_TOO_LARGE", message: DEFAULT_MESSAGES.PHOTO_TOO_LARGE };
    }
  }
  return null;
}

/** Empty or whitespace-only text becomes null. */
export function emptyToNull(s: string | null | undefined): string | null {
  if (s == null) return null;
  const t = s.trim();
  return t === "" ? null : t;
}

/** Escapes % and _ so a search is a plain substring match in ILIKE. */
export function escapeLike(s: string): string {
  return s.replace(/[\\%_]/g, (m) => `\\${m}`);
}

/** Splits a map view that crosses the date line (west > east) into two boxes. */
export function splitBounds(b: { north: number; south: number; east: number; west: number }) {
  const south = Math.min(b.south, b.north);
  const north = Math.max(b.south, b.north);
  if (b.west <= b.east) return [{ south, north, west: b.west, east: b.east }];
  return [
    { south, north, west: b.west, east: 180 },
    { south, north, west: -180, east: b.east },
  ];
}
