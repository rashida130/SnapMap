
<div class="kicker">// Snapmap · shared contract · v1.0</div>

# Snapmap Shared Contract

The single source of truth that all three work packages build against. If your code matches this document, the parts fit together. Everyone reads all of it.

## 1. How to use this document

- **Three packages, one app.** Package 1 (Backend & Platform) is **Rashida**. Package 2 (Map & Discovery) is **Amani**. Package 3 (Accounts & Content) is **Aser**. Assignments were drawn at random.
- **Everything shared lives here:** the stack, folder ownership, database, types, data functions, routes, cross-package components, query keys, design tokens and team rules.
- **Changing the contract:** any change to Sections 5 to 10 needs a pull request that edits `docs/CONTRACT.md` in the repo and is approved by **all three** people before merging. Never change a shared type or function signature quietly.
- **Building in parallel:** on Day 1, Package 1 ships the shared files (types, constants, query keys, UI store) and a **mock data layer** with the exact same function signatures. Packages 2 and 3 build against the mocks from Day 1. When the real backend lands (Day 4), one environment variable switches to it and nothing else changes.

## 2. Product scope (final, agreed)

| Area | What it does |
|---|---|
| Map | Dark-styled Google Map. If the user shares their location it opens at city level (zoom 12) on them; otherwise it opens on a zoomed-out world view (zoom 2). Spots are pins coloured by category. |
| Spot popup | Name, description, category, creator, and a photo grid of every post at that spot (newest first). |
| Side list | Spots inside the visible map area. Nearest first when the user's location is known, otherwise newest first. Search box (spot name) and category dropdown above it. |
| Accounts | Email and password. No email confirmation. Profile: unique username, display name, avatar, bio. |
| Profile | A profile sidebar (sheet) opened from the avatar button, and a full profile page per user. Only logged-in users can view profiles. |
| Posting | 1 to 10 photos plus an optional caption, attached to an existing spot or to a new spot created in the same flow. Any photo format the browser can read, HEIC included; the app converts and shrinks every photo to WebP under 500 KB before upload. Photo GPS data is not read. |
| New spots | Any logged-in user can create a spot anywhere. If an existing spot is within 50 m, the app suggests it first. |
| Edit/delete | Users can edit and delete their own posts and spots. A spot can only be deleted while nobody else has posted there. |
| Out of scope | Reporting/moderation, likes, follows, comments, email confirmation, password reset by email, native apps, Google Places search. |

## 3. Tech stack (fixed versions)

| Concern | Choice |
|---|---|
| Runtime | Node.js 24 LTS, package manager **pnpm** |
| Framework | **Next.js 16.5**, App Router, TypeScript `strict: true`, React 19 |
| Styling | Tailwind CSS v4 + shadcn/ui (Radix primitives), `lucide-react` icons, Geist Sans + Geist Mono (`geist` package) |
| Server state | TanStack Query v5 (`@tanstack/react-query`) |
| UI state | Zustand v5 (only the store in Section 9.3) |
| Validation | Zod v4 |
| Backend | Supabase: Postgres + PostGIS, Auth, Storage. `@supabase/supabase-js` v2 + `@supabase/ssr` |
| Map | `@vis.gl/react-google-maps` with Advanced Markers and a cloud-styled Map ID |
| Images | `heic2any` (HEIC decoding) + `browser-image-compression` |
| Toasts | `sonner` |
| Deploy | Docker image (`output: "standalone"`) on Coolify, Oracle Cloud Always Free VM; the same image runs on AWS later |

Do not add other dependencies without telling the team in the group chat first.

## 4. Repository layout and ownership

You may only edit files you own. To change someone else's file, ask them or open a PR they review.

```
snapmap/
├─ proxy.ts                        P1  session refresh + route guards
├─ next.config.ts                  P1
├─ Dockerfile, .dockerignore       P1
├─ .github/workflows/ci.yml        P1
├─ README.md                       P1
├─ docs/CONTRACT.md                ALL (changes need 3 approvals)
├─ supabase/migrations/*.sql       P1
├─ supabase/seed.sql               P1
└─ src/
   ├─ app/
   │  ├─ layout.tsx, providers.tsx P2  fonts, query client, toaster
   │  ├─ globals.css               P2  design tokens (Section 10)
   │  ├─ page.tsx                  P2  map page "/"
   │  ├─ not-found.tsx, error.tsx  P2
   │  ├─ login/, signup/           P3
   │  ├─ u/[username]/             P3  full profile page
   │  └─ profile/ (redirect + edit) P3
   ├─ components/
   │  ├─ ui/                       P2  shadcn + Glass, Kicker, Spinner, EmptyState
   │  ├─ shell/                    P2  AppHeader, GrainOverlay
   │  ├─ map/                      P2  MapView, PoiMarker, LocationPickerMap
   │  ├─ poi/                      P2  PoiList, SearchBar, CategoryFilter,
   │  │                                PoiDialog, PhotoGrid
   │  ├─ auth/                     P3  LoginForm, SignupForm, ProfileButton
   │  ├─ profile/                  P3  ProfileSheet, EditProfileForm, UserPostGrid
   │  └─ upload/                   P3  UploadPostDialog, PhotoDropzone, SpotChooser,
   │                                   EditPostDialog, EditPoiDialog, DeletePoiButton
   └─ lib/
      ├─ types.ts                  P1  (contract, Section 6)
      ├─ constants.ts              P1  (contract, Section 6.3)
      ├─ query-keys.ts             P1  (contract, Section 9.2)
      ├─ ui-store.ts               P1  (contract, Section 9.3)
      ├─ supabase/                 P1  client.ts, server.ts, proxy.ts
      ├─ api/                      P1  index.ts, real/*.ts, mock/*.ts
      ├─ hooks/                    P1  use-current-user.ts
      ├─ geo/                      P2  use-geolocation.ts, bounds helpers
      └─ images/                   P3  prepare-image.ts
```

## 5. Environment variables

All are public (browser) values; there are **no server secrets** in this app. In Coolify they must be set as **build variables**, because `NEXT_PUBLIC_*` values are baked in at build time.

| Name | Example | Owner |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | `https://abcd.supabase.co` | P1 |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | `sb_publishable_...` | P1 |
| `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` | `AIza...` (restricted to our domains) | P2 |
| `NEXT_PUBLIC_GOOGLE_MAP_ID` | `a1b2c3...` (dark cloud style) | P2 |
| `NEXT_PUBLIC_USE_MOCKS` | `true` or `false` | P1 |

A `.env.example` with these names is committed by P1. `.env.local` is never committed.

## 6. Shared TypeScript types

File: `src/lib/types.ts`. Every package imports these; nobody redefines them.

### 6.1 Core types

```ts
export type LatLng = { lat: number; lng: number };
export type Bounds = { north: number; south: number; east: number; west: number };

export type Category =
  | "nature" | "viewpoint" | "cityscape" | "architecture" | "beach_water"
  | "street_art" | "food_cafe" | "night" | "other";

export type ProfileSummary = {
  id: string;              // = auth user id
  username: string;        // lowercase, ^[a-z0-9_]{3,20}$
  displayName: string;     // 1-50 chars
  avatarPath: string | null;
};

export type Profile = ProfileSummary & {
  bio: string | null;      // max 280 chars
  createdAt: string;       // ISO 8601
  postCount: number;
};

export type PoiSummary = {
  id: string;
  name: string;            // 2-80 chars
  category: Category;
  location: LatLng;
  coverPhotoPath: string | null;  // newest photo, or null if no posts
  photoCount: number;
  distanceM: number | null;       // null when user location unknown
};

export type PoiDetail = PoiSummary & {
  description: string | null;     // max 1000 chars
  createdBy: ProfileSummary;
  createdAt: string;
  canEdit: boolean;               // current user created it
  canDelete: boolean;             // created it AND no one else has posted there
};

export type NearbyPoi = Pick<PoiSummary, "id" | "name" | "category" | "location"> & { distanceM: number };

export type Photo = { path: string; width: number; height: number; position: number }; // position 0-9

export type Post = {
  id: string;
  poiId: string;
  caption: string | null;  // max 500 chars
  createdAt: string;
  author: ProfileSummary;
  photos: Photo[];         // sorted by position
  canEdit: boolean;        // current user is the author
};

export type PostWithPoi = Post & { poi: Pick<PoiSummary, "id" | "name" | "category"> };

export type PreparedPhoto = { blob: Blob; width: number; height: number }; // WebP, < 500 KB

export type Page<T> = { items: T[]; nextCursor: string | null }; // cursor = createdAt of last item
```

### 6.2 Results and errors

Every data function returns a `Result`. Functions **never throw** for expected failures.

```ts
export type ErrorCode =
  | "UNAUTHENTICATED" | "FORBIDDEN" | "NOT_FOUND" | "VALIDATION"
  | "USERNAME_TAKEN" | "EMAIL_TAKEN" | "INVALID_CREDENTIALS"
  | "POI_HAS_OTHER_POSTS" | "TOO_MANY_PHOTOS" | "PHOTO_TOO_LARGE"
  | "UPLOAD_FAILED" | "NETWORK" | "UNKNOWN";

export type AppError = { code: ErrorCode; message: string }; // message is user-friendly, show it as-is
export type Result<T> = { ok: true; data: T } | { ok: false; error: AppError };
```

### 6.3 Constants

File: `src/lib/constants.ts`.

```ts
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
```

## 7. Database (Supabase)

P1 implements this exactly, as migrations in `supabase/migrations/`. Column names are snake_case in SQL; the data layer maps them to the camelCase types above. Nobody else queries tables directly.

### 7.1 Tables

```sql
create extension if not exists postgis with schema extensions;
create type public.poi_category as enum
  ('nature','viewpoint','cityscape','architecture','beach_water','street_art','food_cafe','night','other');

create table public.profiles (
  id           uuid primary key references auth.users(id) on delete cascade,
  username     text not null unique check (username ~ '^[a-z0-9_]{3,20}$'),
  display_name text not null check (char_length(display_name) between 1 and 50),
  bio          text check (char_length(bio) <= 280),
  avatar_path  text,
  created_at   timestamptz not null default now()
);

create table public.pois (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(name) between 2 and 80),
  description text check (char_length(description) <= 1000),
  category    public.poi_category not null,
  location    extensions.geography(Point, 4326) not null,
  created_by  uuid not null references public.profiles(id) on delete cascade,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index pois_location_gix on public.pois using gist (location);

create table public.posts (
  id         uuid primary key default gen_random_uuid(),
  poi_id     uuid not null references public.pois(id) on delete cascade,
  user_id    uuid not null references public.profiles(id) on delete cascade,
  caption    text check (char_length(caption) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index posts_poi_idx  on public.posts (poi_id, created_at desc);
create index posts_user_idx on public.posts (user_id, created_at desc);

create table public.post_photos (
  id           uuid primary key default gen_random_uuid(),
  post_id      uuid not null references public.posts(id) on delete cascade,
  storage_path text not null unique,
  width        int  not null check (width > 0),
  height       int  not null check (height > 0),
  position     smallint not null check (position between 0 and 9),
  unique (post_id, position)
);
```

A trigger on `auth.users` insert creates the `profiles` row from the sign-up metadata (`username`, `display_name`).

### 7.2 Row Level Security (enabled on every table)

| Table | Read | Insert | Update | Delete |
|---|---|---|---|---|
| profiles | everyone | trigger only | own row | (via account deletion only) |
| pois | everyone | logged in, `created_by = auth.uid()` | creator | creator, and only if no post by another user exists at that spot |
| posts | everyone | logged in, `user_id = auth.uid()` | author | author |
| post_photos | everyone | author of the parent post | none | author of the parent post |

"Everyone" includes guests. Profile *pages* are gated in the app (Section 8), not by RLS, because names and avatars appear on public photos.

### 7.3 Database functions (RPC)

| Function | Returns | Used by |
|---|---|---|
| `pois_in_view(min_lat, min_lng, max_lat, max_lng, search text = null, cat poi_category = null, user_lat float8 = null, user_lng float8 = null, max_results int = 200)` | rows: id, name, category, lat, lng, cover_path, photo_count, distance_m | `listPoisInView` |
| `pois_nearby(lat float8, lng float8, radius_m int = 50)` | rows: id, name, category, lat, lng, distance_m (nearest first) | `findNearbyPois` |
| `create_poi(name, description, category, lat, lng)` | uuid | `createPoi` |
| `is_username_available(name text)` | boolean | `isUsernameAvailable` |

Search is a case-insensitive substring match on the spot name. **PostGIS takes longitude first**: `st_point(lng, lat)`.

### 7.4 Storage

| Bucket | Public read | Path pattern | Rules |
|---|---|---|---|
| `post-photos` | yes | `{userId}/{postId}/{position}.webp` | write/delete only inside your own `{userId}/` folder; max 500 KB; `image/webp` only |
| `avatars` | yes | `{userId}/avatar-{timestamp}.webp` | same rules |

Public URL: `{SUPABASE_URL}/storage/v1/object/public/{bucket}/{path}`. Always build it with `photoUrl()` (Section 8.1); never hand-build URLs.

## 8. Data layer API (the functions)

Import everything from `@/lib/api`. It re-exports the real implementation, or the mock one when `NEXT_PUBLIC_USE_MOCKS=true`. Both have identical signatures and behaviour. All functions run in the browser (client components). Only P1 edits `src/lib/api/`.

### 8.1 Reading (works for guests unless noted)

```ts
listPoisInView(params: {
  bounds: Bounds; search?: string; category?: Category; userLocation?: LatLng;
}): Promise<Result<PoiSummary[]>>          // max 200; nearest first if userLocation, else newest first

getPoi(id: string): Promise<Result<PoiDetail>>          // NOT_FOUND if missing
listPoiPosts(poiId: string, cursor?: string): Promise<Result<Page<Post>>>   // newest first, 20 per page
findNearbyPois(location: LatLng, radiusM?: number): Promise<Result<NearbyPoi[]>>  // default 50 m

getProfile(username: string): Promise<Result<Profile>>  // logged in only, else UNAUTHENTICATED
listUserPosts(userId: string, cursor?: string): Promise<Result<Page<PostWithPoi>>> // logged in only
isUsernameAvailable(username: string): Promise<Result<boolean>>

photoUrl(path: string, bucket?: "photos" | "avatars"): string   // synchronous, default "photos"
```

### 8.2 Auth

```ts
signUp(input: { email: string; password: string; username: string; displayName: string })
  : Promise<Result<Profile>>       // password >= 8 chars; USERNAME_TAKEN, EMAIL_TAKEN, VALIDATION
signIn(input: { email: string; password: string }): Promise<Result<Profile>>  // INVALID_CREDENTIALS
signOut(): Promise<Result<void>>
```

React hook (file `src/lib/hooks/use-current-user.ts`, owner P1):

```ts
useCurrentUser(): { user: Profile | null; isLoading: boolean }  // updates on sign-in/sign-out
```

### 8.3 Writing (logged in only, else `UNAUTHENTICATED`)

```ts
createPoi(input: { name: string; description?: string; category: Category; location: LatLng })
  : Promise<Result<{ id: string }>>
updatePoi(id: string, patch: { name?: string; description?: string | null; category?: Category })
  : Promise<Result<void>>                                   // FORBIDDEN if not creator
deletePoi(id: string): Promise<Result<void>>               // POI_HAS_OTHER_POSTS; also removes own photos from storage

createPost(input: { poiId: string; caption?: string; photos: PreparedPhoto[] },
           onProgress?: (uploaded: number, total: number) => void)
  : Promise<Result<{ id: string }>>   // 1-10 photos else TOO_MANY_PHOTOS/VALIDATION; > 500 KB -> PHOTO_TOO_LARGE
                                      // on any failure it cleans up partial uploads and rows
updatePost(id: string, patch: { caption: string | null }): Promise<Result<void>>
deletePost(id: string): Promise<Result<void>>               // removes photo files too

updateProfile(patch: { username?: string; displayName?: string; bio?: string | null })
  : Promise<Result<Profile>>          // USERNAME_TAKEN
uploadAvatar(photo: PreparedPhoto): Promise<Result<{ avatarPath: string }>>
```

### 8.4 Image preparation (owner P3, used by P3 only)

```ts
// src/lib/images/prepare-image.ts
prepareImage(file: File): Promise<Result<PreparedPhoto>>
// Accepts any image the browser can decode plus HEIC/HEIF. Output: WebP, longest edge <= 2048 px,
// size < 500 KB (retries with lower quality/size). Does NOT read EXIF GPS. Errors: VALIDATION.
```

## 9. Routes, components and state that cross packages

### 9.1 Routes

| Route | Owner | Access | Notes |
|---|---|---|---|
| `/` | P2 | everyone | Map + side list. URL params: `poi` (open spot popup), `q` (search), `cat` (category). Links like `/?poi=<id>` must work when shared. |
| `/login`, `/signup` | P3 | guests only | Optional `?next=/path` to return to after success (only same-site paths). |
| `/u/[username]` | P3 | logged in | Full profile page. |
| `/profile` | P3 | logged in | Redirects to `/u/<my username>`. |
| `/profile/edit` | P3 | logged in | Edit profile and avatar. |

`proxy.ts` (P1) refreshes the session on every request and redirects guests away from `/u/*` and `/profile*` to `/login?next=...`, and logged-in users away from `/login` and `/signup` to `/`.

### 9.2 Query keys (TanStack Query)

File `src/lib/query-keys.ts`. Use these exact keys; mutations invalidate them so every screen stays in sync.

```ts
export const qk = {
  poisInView: (p: object) => ["pois", "view", p] as const,
  poi:        (id: string) => ["poi", id] as const,
  poiPosts:   (id: string) => ["poi", id, "posts"] as const,
  nearby:     (l: LatLng) => ["pois", "nearby", l] as const,
  profile:    (username: string) => ["profile", username] as const,
  userPosts:  (userId: string) => ["user", userId, "posts"] as const,
  me:         () => ["me"] as const,
};
```

| After this succeeds | Invalidate |
|---|---|
| createPost / deletePost / updatePost | `["pois"]`, `["poi", poiId]`, `["user", myId]`, `["profile"]` |
| createPoi / updatePoi / deletePoi | `["pois"]`, `["poi", id]`, `["user", myId]` |
| updateProfile / uploadAvatar | `["me"]`, `["profile"]`, `["poi"]` |

### 9.3 UI store (Zustand)

File `src/lib/ui-store.ts`, owner P1. This is how P2's map talks to P3's dialogs.

```ts
type UploadIntent =
  | { mode: "existing"; poi: Pick<PoiSummary, "id" | "name" | "category" | "location"> }
  | { mode: "new"; location?: LatLng }      // location prefilled when chosen on the map
  | { mode: "choose" };                      // user picks inside the dialog

type UiState = {
  upload: UploadIntent | null;
  openUpload: (intent: UploadIntent) => void;
  closeUpload: () => void;
  profileSheetOpen: boolean;
  setProfileSheetOpen: (open: boolean) => void;
};
export const useUiStore: UseBoundStore<StoreApi<UiState>>;
```

The selected spot is **not** in the store: it is the `poi` URL parameter.

### 9.4 Cross-package components (exact props)

| Component | Owner | Used by | Props |
|---|---|---|---|
| `AppHeader` | P2 | layout | none. Renders logo, an "Add photos" button that calls `openUpload({ mode: "choose" })` (or goes to `/login?next=/` for guests), and `<ProfileButton />`. |
| `ProfileButton` | P3 | P2 header | none. Shows "Sign in" for guests; avatar for users, which opens the profile sheet. |
| `UploadPostDialog` | P3 | mounted once in `layout.tsx` by P2 | none. Reads `useUiStore().upload`; open when non-null. |
| `LocationPickerMap` | P2 | P3 upload flow | `{ value: LatLng \| null; onChange: (l: LatLng) => void; initialCenter?: LatLng; height?: number }` |
| `PhotoGrid` | P2 | P2 spot popup, P3 profile | `{ posts: Post[]; onPhotoClick?: (post: Post, index: number) => void; showPoiName?: boolean }` |
| `PoiDialog` actions | P2 | P3 dialogs | "Add photos here" calls `openUpload({ mode: "existing", poi })`. Shows P3's `<EditPoiDialog>` when `canEdit` and P3's `<DeletePoiButton>` when `canDelete`; on delete, P2 closes the popup (removes `poi` from the URL). |
| `EditPoiDialog` | P3 | P2 spot popup | `{ poi: PoiDetail; trigger: React.ReactNode }`. Edits name, description, category. |
| `DeletePoiButton` | P3 | P2 spot popup | `{ poi: PoiDetail; onDeleted: () => void }`. Confirms, calls `deletePoi`, shows errors. |
| `EditPostDialog` | P3 | P2 photo grid, P3 profile | `{ post: Post; trigger: React.ReactNode }`. Contains caption edit and a Delete post button with confirmation. |
| UI primitives in `components/ui/` | P2 | everyone | shadcn defaults plus `Glass`, `Kicker`, `Spinner`, `EmptyState { title; description?; action? }` |

Map interaction rule: on the map, a **long-press (mobile) or right-click (desktop)** on empty ground shows a small "Add a spot here" chip; clicking it calls `openUpload({ mode: "new", location })`.

## 10. Design system ("dark, warm and quiet")

Inspired by the feel of bracken.sh, with our own colours. P2 implements these in `globals.css`; everyone uses the tokens and never hard-codes colours.

| Token | Value | Use |
|---|---|---|
| `--background` | `#121110` | page |
| `--card` | `#1C1A18` | panels, dialogs |
| `--foreground` | `#DDDDDD` | text |
| `--muted-foreground` | `#98A4B3` | secondary text |
| `--border` | `rgba(255,255,255,.10)` | hairlines |
| `--primary` | `#9FB4C6` (steel) | primary buttons, links |
| `--accent` | `#FFB547` (sunset amber) | the ONE highlight: focus ring, live dot, selected pin. Use sparingly. |
| `--destructive` | `#B4473F` | delete |
| `--radius` | `0.5rem` | everything |

- **Type:** Geist Sans for text and headings; Geist Mono for labels. Section labels are mono, uppercase, letter-spacing `.14em`, written like code comments: `// Nearby spots`, `// 03 photos`.
- **Surfaces:** "Glass" panels = `bg-card/70 backdrop-blur-xl border border-white/10`. Side list, popups, dialogs and the header use Glass over the map.
- **Texture:** a subtle animated film-grain overlay (`GrainOverlay`, 4% opacity, pointer-events none) and a soft blurred steel glow behind empty states.
- **Motion:** `--ease-glide: cubic-bezier(.16,1,.3,1)`, `--ease-spring: cubic-bezier(.34,1.56,.64,1)`; durations 160 ms (micro), 450 ms (base). Dialogs fade and rise 8 px. All motion is off under `prefers-reduced-motion`.
- **Layout:** desktop: map full screen, list as a 380 px glass panel on the left. Mobile (< 768 px): map full screen, list as a draggable bottom sheet; dialogs become full-height sheets.
- **Accessibility:** every control reachable by keyboard, visible amber focus ring, labels on all inputs, alt text on photos (caption or "Photo at {spot name}"), text contrast at least 4.5:1.

## 11. Team rules

### 11.1 Git and pull requests

- One GitHub repo, `main` is protected. Work on branches named `p1/...`, `p2/...`, `p3/...` (for example `p2/side-list`).
- Small PRs (under about 400 lines). Each PR needs **one approval from another teammate** and green CI.
- CI (P1) runs on every PR: `pnpm lint`, `pnpm typecheck` (`tsc --noEmit`), `pnpm build`.
- Commit messages: `feat: ...`, `fix: ...`, `chore: ...`, `docs: ...`.
- Merge with squash. Pull `main` at least once a day.

### 11.2 Code rules

- TypeScript strict, no `any`, no `@ts-ignore`.
- Components that use hooks, the map, or the browser start with `"use client"`.
- Data only through `@/lib/api`; never import `@supabase/*` outside `src/lib/supabase` and `src/lib/api`.
- Validate every form with Zod using the limits in this contract (lengths, username pattern, photo count).
- Show the `error.message` from a failed `Result` in a toast or inline; never show raw errors.
- Every screen has loading, empty and error states.
- Test at 375 px wide (phone) and 1440 px wide (laptop) before opening a PR.

### 11.3 Definition of done (every task)

Matches this contract · typed with no lint errors · loading/empty/error states · keyboard accessible · works on phone and desktop · merged to `main` through a reviewed PR · works on the deployed URL.

## 12. Timeline and integration checkpoints

Day 1 is the day the team starts. Demo on Day 14.

| Day | Milestone | Who |
|---|---|---|
| 1 | Accounts created and shared (Aser). Repo skeleton with `types.ts`, `constants.ts`, `query-keys.ts`, `ui-store.ts`, `use-current-user.ts` and the **mock API** merged. Each person merges **stubs** of the components they export (Section 9.4) with the final props, so everyone's imports compile from Day 1. | P1, then all |
| 2 | Design tokens, fonts, providers, `components/ui/` and `AppHeader` merged. Empty app deployed on Coolify with CI green. | P2, P1 |
| 4 | Real database, RLS, storage and API live; `NEXT_PUBLIC_USE_MOCKS=false` works. Seed data (20+ spots). | P1 |
| 7 | **Checkpoint 1** (all three, 1 hour): on the deployed URL, a guest sees real spots on the map and in the list; a user can sign up, sign in and see a profile. | All |
| 10 | **Checkpoint 2 / feature complete:** full flow on the deployed URL: sign up, create a spot with photos, see it on the map, edit, delete. | All |
| 11-12 | Bug bash: everyone tests everyone else's part on a real phone; fix bugs. | All |
| 13 | README final (P1). Slides: each person writes 2-3 slides on their part; P2 assembles the deck in the design style. Demo rehearsal. | All |
| 14 | Demo. | All |

**Integration rule:** if something in another package blocks you, message the owner the same day. Keep working against the mock while you wait.
