// A12 security check: uses ONLY the publishable key (like any visitor's browser)
// and tries things that must be refused. Every line should say BLOCKED.
//
//   pnpm security-check          (reads .env.local)
//
// It creates two throwaway accounts (sec-a-xxxx@snapmap.test, sec-b-xxxx@snapmap.test).
// Delete them afterwards in Supabase: Authentication > Users.
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
if (!url || !key) {
  console.error("Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY in .env.local first.");
  process.exit(1);
}

const opts = { auth: { persistSession: false, autoRefreshToken: false } };
const tag = Math.random().toString(36).slice(2, 8);
// Smallest valid WebP (1x1 px).
const WEBP = Buffer.from("UklGRiQAAABXRUJQVlA4IBgAAAAwAQCdASoBAAEAAwA0JaQAA3AA/vuUAAA=", "base64");
const webp = (bytes = WEBP) => new Blob([bytes], { type: "image/webp" });

async function newUser(letter) {
  const client = createClient(url, key, opts);
  const username = `sec_${letter}_${tag}`;
  const { data, error } = await client.auth.signUp({
    email: `sec-${letter}-${tag}@snapmap.test`,
    password: `Sec-${tag}-pass!`,
    options: { data: { username, display_name: `Security ${letter.toUpperCase()}` } },
  });
  if (error || !data.session) throw new Error(`Could not create test user ${letter}: ${error?.message ?? "no session (is 'Confirm email' still on?)"}`);
  return { client, id: data.user.id };
}

const results = [];
function record(name, blocked, detail) {
  results.push({ name, blocked });
  console.log(`${blocked ? "BLOCKED  " : "ALLOWED! "} ${name}${detail ? `  (${detail})` : ""}`);
}

const A = await newUser("a");
const B = await newUser("b");
const anon = createClient(url, key, opts);

// Setup: A creates a spot and a post with one photo; B posts at A's spot.
const { data: poiId, error: poiErr } = await A.client.rpc("create_poi", {
  name: `Security test ${tag}`, description: "", category: "other", lat: 0.001, lng: 0.001,
});
if (poiErr) throw poiErr;
const { data: aPost, error: aPostErr } = await A.client.from("posts").insert({ poi_id: poiId, user_id: A.id, caption: "A's post" }).select("id").single();
if (aPostErr) throw aPostErr;
const aPath = `${A.id}/${aPost.id}/0.webp`;
const upA = await A.client.storage.from("post-photos").upload(aPath, webp(), { contentType: "image/webp" });
if (upA.error) throw upA.error;
await A.client.from("post_photos").insert({ post_id: aPost.id, storage_path: aPath, width: 1, height: 1, position: 0 });
const { data: bPost, error: bPostErr } = await B.client.from("posts").insert({ poi_id: poiId, user_id: B.id, caption: "B's post" }).select("id").single();
if (bPostErr) throw bPostErr;

console.log(`\nSnapmap security check against ${url}\n`);

// 1. Edit another user's post
{
  const { data, error } = await B.client.from("posts").update({ caption: "hacked" }).eq("id", aPost.id).select("id");
  const { data: after } = await anon.from("posts").select("caption").eq("id", aPost.id).single();
  record("B edits A's post caption", Boolean(error) || (data?.length ?? 0) === 0 && after?.caption === "A's post");
}
// 2. Delete another user's post
{
  const { data, error } = await B.client.from("posts").delete().eq("id", aPost.id).select("id");
  record("B deletes A's post", Boolean(error) || (data?.length ?? 0) === 0);
}
// 3. Delete a spot someone else posted at (A created it, B posted there)
{
  const { data, error } = await A.client.from("pois").delete().eq("id", poiId).select("id");
  record("A deletes own spot after B posted there", Boolean(error) || (data?.length ?? 0) === 0);
}
// 4. Delete a spot you did not create
{
  const { data, error } = await B.client.from("pois").delete().eq("id", poiId).select("id");
  record("B deletes A's spot", Boolean(error) || (data?.length ?? 0) === 0);
}
// 5. Upload into another user's folder
{
  const { error } = await B.client.storage.from("post-photos").upload(`${A.id}/${aPost.id}/9.webp`, webp(), { contentType: "image/webp" });
  record("B uploads into A's photo folder", Boolean(error), error?.message);
}
// 6. Overwrite another user's file
{
  const { error } = await B.client.storage.from("post-photos").upload(aPath, webp(), { contentType: "image/webp", upsert: true });
  record("B overwrites A's photo", Boolean(error), error?.message);
}
// 7. Delete another user's file
{
  const { data } = await B.client.storage.from("post-photos").remove([aPath]);
  const still = await fetch(`${url}/storage/v1/object/public/post-photos/${aPath}`);
  record("B deletes A's photo file", (data?.length ?? 0) === 0 && still.ok, `file still served: ${still.status}`);
}
// 8. Upload a 600 KB file (limit is 500 KB)
{
  const { error } = await B.client.storage.from("post-photos").upload(`${B.id}/${bPost.id}/0.webp`, webp(new Uint8Array(600 * 1024)), { contentType: "image/webp" });
  record("B uploads a 600 KB file", Boolean(error), error?.message);
}
// 9. Upload a non-WebP file
{
  const { error } = await B.client.storage.from("post-photos").upload(`${B.id}/${bPost.id}/1.png`, new Blob([WEBP], { type: "image/png" }), { contentType: "image/png" });
  record("B uploads a PNG (only WebP allowed)", Boolean(error), error?.message);
}
// 10. Post as someone else
{
  const { error } = await B.client.from("posts").insert({ poi_id: poiId, user_id: A.id, caption: "fake" });
  record("B creates a post as A", Boolean(error), error?.code);
}
// 11. Add photos to someone else's post
{
  const { error } = await B.client.from("post_photos").insert({ post_id: aPost.id, storage_path: `${B.id}/${aPost.id}/5.webp`, width: 1, height: 1, position: 5 });
  record("B adds a photo row to A's post", Boolean(error), error?.code);
}
// 12. Edit someone else's profile
{
  const { data, error } = await B.client.from("profiles").update({ bio: "hacked" }).eq("id", A.id).select("id");
  record("B edits A's profile", Boolean(error) || (data?.length ?? 0) === 0);
}
// 13. Guest creates a spot
{
  const { error } = await anon.rpc("create_poi", { name: "Guest spot", description: "", category: "other", lat: 1, lng: 1 });
  record("Guest creates a spot", Boolean(error), error?.code);
}
// 14. Guest inserts a post directly
{
  const { error } = await anon.from("posts").insert({ poi_id: poiId, user_id: A.id });
  record("Guest creates a post", Boolean(error), error?.code);
}
// 15. Change who created a spot
{
  const { data, error } = await A.client.from("pois").update({ created_by: B.id }).eq("id", poiId).select("id");
  record("A hands own spot to B (created_by change)", Boolean(error) || (data?.length ?? 0) === 0, error?.code);
}

// Clean up what we can (B's post, then A's post, photo and spot).
await B.client.from("posts").delete().eq("id", bPost.id);
await A.client.storage.from("post-photos").remove([aPath]);
await A.client.from("pois").delete().eq("id", poiId);

const allowed = results.filter((r) => !r.blocked);
console.log(
  allowed.length === 0
    ? `\nAll ${results.length} attacks were blocked.`
    : `\n${allowed.length} of ${results.length} attacks were ALLOWED. Fix the policies before the demo.`,
);
console.log(`Test accounts to delete in Supabase > Authentication > Users: sec-a-${tag}@snapmap.test, sec-b-${tag}@snapmap.test`);
process.exit(allowed.length === 0 ? 0 : 1);
