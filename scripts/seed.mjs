// Seed script (A11): creates seed users, 24 spots in 4 cities and 1-3 photos per spot,
// going through the real Supabase API with the publishable key (so RLS applies).
//
//   pnpm seed          (reads .env.local)
//
// Photos: if scripts/seed-photos/ contains .webp files (each under 500 KB), those are used.
// Otherwise free-licence photos are downloaded from picsum.photos (Unsplash licence).
// Safe to run twice: users that exist are signed in, spots that exist are skipped.
import { createClient } from "@supabase/supabase-js";
import { readdir, readFile } from "node:fs/promises";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const PASSWORD = process.env.SEED_PASSWORD ?? "snapmap-seed-2026";
const MAX_BYTES = 500 * 1024;
if (!url || !key) {
  console.error("Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY in .env.local first.");
  process.exit(1);
}

const USERS = [
  ["lena_walks", "Lena Hoffmann", "Sunrise chaser. Berlin and wherever the train goes."],
  ["mara_lx", "Mara Silva", "Lisbon tiles, light and long walks."],
  ["yuki_snaps", "Yuki Tanaka", "Parks, cats and small streets."],
  ["sam_ny", "Sam Rivera", "Bridges, rooftops and pizza."],
  ["noor_frames", "Noor Haddad", "Architecture nerd. 35mm when I can."],
];

// [name, category, lat, lng, description]
const SPOTS = [
  ["Oberbaum Bridge", "architecture", 52.5015, 13.4455, "Red-brick bridge over the Spree, great at golden hour."],
  ["Tempelhofer Feld", "nature", 52.4731, 13.4039, "The old airport runway, wide open sky."],
  ["East Side Gallery", "street_art", 52.5051, 13.4397, "The longest remaining stretch of the Wall, covered in murals."],
  ["Berliner Dom from the Lustgarten", "architecture", 52.5190, 13.4010, null],
  ["Klunkerkranich rooftop", "viewpoint", 52.4818, 13.4318, "Rooftop on top of a shopping centre. Sunset crowd."],
  ["Landwehr Canal at night", "night", 52.4955, 13.4180, "Reflections under the bridges."],
  ["Miradouro da Senhora do Monte", "viewpoint", 38.7193, -9.1325, "Highest viewpoint in the old city."],
  ["Tram 28 on Rua da Conceição", "cityscape", 38.7101, -9.1366, null],
  ["Praia da Adraga", "beach_water", 38.8070, -9.4840, "Sea arches and cliffs, 40 minutes from Lisbon."],
  ["LX Factory murals", "street_art", 38.7035, -9.1785, "Old industrial site full of murals and shops."],
  ["Belém Tower", "architecture", 38.6916, -9.2160, "Go early for soft light on the stone."],
  ["Time Out Market", "food_cafe", 38.7069, -9.1459, null],
  ["Shibuya Sky", "viewpoint", 35.6585, 139.7020, "Open-air rooftop above the crossing."],
  ["Omoide Yokocho", "night", 35.6932, 139.6995, "Tiny alleys, lanterns and smoke."],
  ["Meiji Jingu forest path", "nature", 35.6764, 139.6993, "Quiet gravel paths under huge trees."],
  ["Tokyo Station Marunouchi", "architecture", 35.6812, 139.7671, null],
  ["Shimokitazawa back streets", "cityscape", 35.6613, 139.6680, "Vintage shops and small cafés."],
  ["Odaiba seaside", "beach_water", 35.6298, 139.7745, "Rainbow Bridge view across the bay."],
  ["Brooklyn Bridge Park pier 1", "viewpoint", 40.7025, -73.9967, "Manhattan skyline from across the river."],
  ["DUMBO Washington Street", "cityscape", 40.7033, -73.9894, "The classic bridge-between-buildings shot."],
  ["Bushwick Collective", "street_art", 40.7066, -73.9221, "Whole blocks of murals."],
  ["Central Park Bow Bridge", "nature", 40.7756, -73.9718, null],
  ["Times Square at midnight", "other", 40.7580, -73.9855, "Loud, bright, a lot."],
  ["Joe's Pizza Carmine St", "food_cafe", 40.7305, -74.0021, "A slice at 1 am is a New York rite."],
];

const CAPTIONS = ["Golden hour did not disappoint.", "Worth the early alarm.", null, "Came back three times for this light.", "Blue hour from here is unreal.", null];
const SIZES = [[1200, 800], [800, 1200], [1100, 1100]];

// ---------------------------------------------------------------------------

const here = dirname(fileURLToPath(import.meta.url));
let localPhotos = [];
try {
  const dir = join(here, "seed-photos");
  localPhotos = (await readdir(dir)).filter((f) => f.toLowerCase().endsWith(".webp")).map((f) => join(dir, f));
} catch {
  // no local folder
}
console.log(localPhotos.length ? `Using ${localPhotos.length} photos from scripts/seed-photos/` : "Downloading photos from picsum.photos");

/** Reads WebP width/height from the file header (VP8, VP8L and VP8X). */
function webpSize(buf) {
  const type = buf.toString("ascii", 12, 16);
  if (type === "VP8X") return { width: 1 + buf.readUIntLE(24, 3), height: 1 + buf.readUIntLE(27, 3) };
  if (type === "VP8L") {
    const b = buf.readUInt32LE(21);
    return { width: (b & 0x3fff) + 1, height: ((b >> 14) & 0x3fff) + 1 };
  }
  if (type === "VP8 ") return { width: buf.readUInt16LE(26) & 0x3fff, height: buf.readUInt16LE(28) & 0x3fff };
  throw new Error("Not a WebP file");
}

let photoCounter = 0;
async function nextPhoto(seed) {
  if (localPhotos.length) {
    const file = localPhotos[photoCounter++ % localPhotos.length];
    const buf = await readFile(file);
    if (buf.length > MAX_BYTES) throw new Error(`${file} is larger than 500 KB`);
    return { buf, ...webpSize(buf) };
  }
  for (const scale of [1, 0.66, 0.5]) {
    const [w0, h0] = SIZES[photoCounter % SIZES.length];
    const w = Math.round(w0 * scale);
    const h = Math.round(h0 * scale);
    const res = await fetch(`https://picsum.photos/seed/${seed}/${w}/${h}.webp`);
    if (!res.ok) throw new Error(`picsum.photos answered ${res.status}`);
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length <= MAX_BYTES && buf.toString("ascii", 8, 12) === "WEBP") {
      photoCounter++;
      return { buf, ...webpSize(buf) };
    }
  }
  throw new Error("Could not get a photo under 500 KB");
}

async function userClient([username, displayName, bio], i) {
  const client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const email = `seed${i + 1}@snapmap.dev`;
  let { data, error } = await client.auth.signInWithPassword({ email, password: PASSWORD });
  if (error) {
    ({ data, error } = await client.auth.signUp({ email, password: PASSWORD, options: { data: { username, display_name: displayName } } }));
    if (error) throw new Error(`Sign-up failed for ${email}: ${error.message}`);
    if (!data.session) throw new Error("Sign-up needs email confirmation. Turn off 'Confirm email' in Supabase first.");
    await client.from("profiles").update({ bio }).eq("id", data.user.id);
    console.log(`  created user ${username} (${email})`);
  } else {
    console.log(`  signed in as ${username} (${email})`);
  }
  return { client, id: data.user.id, username };
}

console.log("\nUsers");
const users = [];
for (let i = 0; i < USERS.length; i++) users.push(await userClient(USERS[i], i));

console.log("\nSpots");
let created = 0;
for (let s = 0; s < SPOTS.length; s++) {
  const [name, category, lat, lng, description] = SPOTS[s];
  const owner = users[s % users.length];
  const { data: existing } = await owner.client.from("pois").select("id").eq("name", name).limit(1);
  if (existing?.length) {
    console.log(`  skip  ${name} (exists)`);
    continue;
  }
  const { data: poiId, error } = await owner.client.rpc("create_poi", { name, description: description ?? "", category, lat, lng });
  if (error) throw new Error(`create_poi failed for ${name}: ${error.message}`);

  // One post by the creator, and every third spot also gets a post by someone else.
  const posters = s % 3 === 0 ? [owner, users[(s + 1) % users.length]] : [owner];
  for (const [k, poster] of posters.entries()) {
    const { data: post, error: postErr } = await poster.client
      .from("posts")
      .insert({ poi_id: poiId, user_id: poster.id, caption: CAPTIONS[(s + k) % CAPTIONS.length] })
      .select("id")
      .single();
    if (postErr) throw postErr;
    const count = 1 + ((s + k) % 3);
    const rows = [];
    for (let p = 0; p < count; p++) {
      const photo = await nextPhoto(`snapmap-${s}-${k}-${p}`);
      const path = `${poster.id}/${post.id}/${p}.webp`;
      const up = await poster.client.storage
        .from("post-photos")
        .upload(path, new Blob([photo.buf], { type: "image/webp" }), { contentType: "image/webp", cacheControl: "31536000" });
      if (up.error) throw new Error(`Upload failed: ${up.error.message}`);
      rows.push({ post_id: post.id, storage_path: path, width: photo.width, height: photo.height, position: p });
    }
    const { error: rowsErr } = await poster.client.from("post_photos").insert(rows);
    if (rowsErr) throw rowsErr;
  }
  created++;
  console.log(`  added ${name}`);
}

console.log(`\nDone: ${created} new spots. Seed users sign in with password "${PASSWORD}" (seed1@snapmap.dev ... seed${USERS.length}@snapmap.dev).`);
process.exit(0);
