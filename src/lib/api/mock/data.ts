// In-memory seed data for the mock API: 8 users, 25 spots in 4 cities, 40 posts.
// Deterministic (same data on every load). Every mock user's password is "password123".
import type { Category } from "@/lib/types";

export type MockUser = {
  id: string;
  email: string;
  password: string;
  username: string;
  displayName: string;
  bio: string | null;
  avatarPath: string | null;
  createdAt: string;
};
export type MockPoi = {
  id: string;
  name: string;
  description: string | null;
  category: Category;
  lat: number;
  lng: number;
  createdBy: string;
  createdAt: string;
};
export type MockPost = { id: string; poiId: string; userId: string; caption: string | null; createdAt: string };
export type MockPhoto = { postId: string; path: string; width: number; height: number; position: number };

export const MOCK_PASSWORD = "password123";

const uid = (prefix: string, n: number) =>
  `00000000-0000-4000-8000-${prefix}${String(n).padStart(12 - prefix.length, "0")}`;

// Fixed "now" so data is identical everywhere; dates are spread over the last ~90 days.
const NOW = Date.parse("2026-12-15T12:00:00Z");
const daysAgo = (d: number, h = 0) => new Date(NOW - d * 86_400_000 - h * 3_600_000).toISOString();

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const USERS_RAW: [string, string, string | null][] = [
  ["lena_walks", "Lena Hoffmann", "Sunrise chaser. Berlin and wherever the train goes."],
  ["kenji.p", "Kenji Park", "Night streets and neon."],
  ["mara_lx", "Mara Silva", "Lisbon tiles, light and long walks."],
  ["sam_ny", "Sam Rivera", null],
  ["noor_frames", "Noor Haddad", "Architecture nerd. 35mm when I can."],
  ["tobi", "Tobias Weber", "Coffee first."],
  ["yuki_snaps", "Yuki Tanaka", "Parks, cats and small streets."],
  ["alex_c", "Alex Chen", "Here for the viewpoints."],
];

export const SEED_USERS: MockUser[] = USERS_RAW.map(([username, displayName, bio], i) => ({
  id: uid("a", i + 1),
  email: `${username.replace(/[^a-z0-9]/g, "")}@example.com`,
  password: MOCK_PASSWORD,
  username: username.replace(/[^a-z0-9_]/g, "_"),
  displayName,
  bio,
  avatarPath: i % 4 === 3 ? null : `mock/avatar/${i + 1}`,
  createdAt: daysAgo(120 - i * 3),
}));

const POIS_RAW: [string, Category, number, number, string | null][] = [
  // Berlin
  ["Oberbaum Bridge", "architecture", 52.5015, 13.4455, "Red-brick bridge over the Spree, great at golden hour."],
  ["Tempelhofer Feld", "nature", 52.4731, 13.4039, "The old airport runway, wide open sky."],
  ["East Side Gallery", "street_art", 52.5051, 13.4397, "The longest remaining stretch of the Wall, covered in murals."],
  ["Berliner Dom from the Lustgarten", "architecture", 52.5190, 13.4010, null],
  ["Klunkerkranich rooftop", "viewpoint", 52.4818, 13.4318, "Rooftop on top of a shopping centre. Sunset crowd."],
  ["Landwehr Canal at night", "night", 52.4955, 13.4180, "Reflections under the bridges."],
  ["Five Elephant Kreuzberg", "food_cafe", 52.4920, 13.4300, "Cheesecake worth the queue."],
  // Lisbon
  ["Miradouro da Senhora do Monte", "viewpoint", 38.7193, -9.1325, "Highest viewpoint in the old city."],
  ["Tram 28 on Rua da Conceição", "cityscape", 38.7101, -9.1366, null],
  ["Praia da Adraga", "beach_water", 38.8070, -9.4840, "Sea arches and cliffs, 40 minutes from Lisbon."],
  ["LX Factory murals", "street_art", 38.7035, -9.1785, "Old industrial site full of murals and shops."],
  ["Belém Tower", "architecture", 38.6916, -9.2160, "Go early for soft light on the stone."],
  ["Time Out Market", "food_cafe", 38.7069, -9.1459, null],
  ["Ponte 25 de Abril from Cais do Sodré", "night", 38.7055, -9.1470, "Bridge lights over the Tagus."],
  // Tokyo
  ["Shibuya Sky", "viewpoint", 35.6585, 139.7020, "Open-air rooftop above the crossing."],
  ["Omoide Yokocho", "night", 35.6932, 139.6995, "Tiny alleys, lanterns and smoke."],
  ["Meiji Jingu forest path", "nature", 35.6764, 139.6993, "Quiet gravel paths under huge trees."],
  ["Tokyo Station Marunouchi", "architecture", 35.6812, 139.7671, null],
  ["Shimokitazawa back streets", "cityscape", 35.6613, 139.6680, "Vintage shops and small cafés."],
  ["Odaiba seaside", "beach_water", 35.6298, 139.7745, "Rainbow Bridge view across the bay."],
  // New York
  ["Brooklyn Bridge Park pier 1", "viewpoint", 40.7025, -73.9967, "Manhattan skyline from across the river."],
  ["DUMBO Washington Street", "cityscape", 40.7033, -73.9894, "The classic bridge-between-buildings shot."],
  ["Bushwick Collective", "street_art", 40.7066, -73.9221, "Whole blocks of murals."],
  ["Central Park Bow Bridge", "nature", 40.7756, -73.9718, null],
  ["Times Square at midnight", "other", 40.7580, -73.9855, "Loud, bright, a lot."],
];

export const SEED_POIS: MockPoi[] = POIS_RAW.map(([name, category, lat, lng, description], i) => ({
  id: uid("b", i + 1),
  name,
  description,
  category,
  lat,
  lng,
  createdBy: SEED_USERS[i % SEED_USERS.length].id,
  createdAt: daysAgo(90 - i * 3, i),
}));

const CAPTIONS = [
  "Golden hour did not disappoint.",
  "Came back three times for this light.",
  null,
  "Worth the early alarm.",
  "Rain stopped just in time.",
  "Busy, but we found a quiet corner.",
  null,
  "Shot on my phone, no edits.",
  "My favourite spot this year.",
  "Blue hour from here is unreal.",
];

const SIZES: [number, number][] = [[1200, 800], [800, 1200], [1000, 1000], [1200, 900], [900, 1200]];

export const SEED_POSTS: MockPost[] = [];
export const SEED_PHOTOS: MockPhoto[] = [];

(() => {
  const rand = mulberry32(42);
  for (let i = 0; i < 40; i++) {
    // First 25 posts: one per spot (so every spot has a cover); the rest are random.
    const poi = i < 25 ? SEED_POIS[i] : SEED_POIS[Math.floor(rand() * SEED_POIS.length)];
    // The spot creator posts first; later posts come from other users.
    const userId = i < 25 ? poi.createdBy : SEED_USERS[Math.floor(rand() * SEED_USERS.length)].id;
    const postId = uid("c", i + 1);
    const created = new Date(Date.parse(poi.createdAt) + (i < 25 ? 600_000 : (1 + rand() * 20) * 86_400_000));
    SEED_POSTS.push({
      id: postId,
      poiId: poi.id,
      userId,
      caption: CAPTIONS[i % CAPTIONS.length],
      createdAt: new Date(Math.min(created.getTime(), NOW)).toISOString(),
    });
    const count = 1 + Math.floor(rand() * 4);
    for (let p = 0; p < count; p++) {
      const [w, h] = SIZES[Math.floor(rand() * SIZES.length)];
      SEED_PHOTOS.push({ postId, path: `mock/snapmap-${i + 1}-${p}/${w}x${h}.webp`, width: w, height: h, position: p });
    }
  }
})();
