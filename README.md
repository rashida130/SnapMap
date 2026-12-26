# Snapmap

Snapmap is a map of photo spots. Anyone can browse spots on a Leaflet map and look at the photos people took there. Signed-in users post 1 to 10 photos at an existing spot or create a new spot in the same flow, and manage their own posts, spots and profile.

> Built in two weeks by Rashida (Backend & Platform), Amani (Map & Discovery) and Aser (Accounts & Content). The single source of truth for how the parts fit together is [`docs/CONTRACT.md`](docs/CONTRACT.md).

<!-- Screenshots: add 2-3 images to docs/screenshots/ before the demo (Day 13) -->
<!-- ![Map view](docs/screenshots/map.png) ![Spot popup](docs/screenshots/spot.png) ![Profile](docs/screenshots/profile.png) -->

## Stack

| Concern | Choice |
|---|---|
| Runtime | Node.js 24 LTS, pnpm |
| Framework | Next.js 16.5 (App Router, TypeScript strict, React 19) |
| Styling | Tailwind CSS v4, shadcn/ui, lucide-react, Geist |
| State | TanStack Query v5 (server state), Zustand v5 (UI state) |
| Validation | Zod v4 |
| Backend | Supabase: Postgres + PostGIS, Auth, Storage |
| Map | Leaflet with OpenStreetMap tiles |
| Deploy | Docker image (`output: "standalone"`) on Coolify, Oracle Cloud Always Free VM |

## Architecture

```mermaid
flowchart LR
  B["Browser<br/>React client components<br/>src/lib/api (data layer)"]
  N["Next.js server<br/>(Docker on Coolify)<br/>pages + proxy.ts"]
  S[("Supabase<br/>Postgres + PostGIS<br/>Auth · Storage")]
  G["OpenStreetMap tiles"]
  B -- "HTML / JS" --> N
  N -- "session refresh (cookies)" --> S
  B -- "data functions (publishable key + user JWT, RLS)" --> S
  B -- "public photo URLs" --> S
  B -- "map tiles, markers" --> G
```

- All data functions run **in the browser** and talk to Supabase directly with the public *publishable* key. Security comes from **Row Level Security** and Storage policies in the database, not from hidden server code. There are no server secrets.
- `src/proxy.ts` runs on the Next.js server for every page request: it refreshes the Supabase session cookie and applies the route guards (guests can't open `/u/*` or `/profile*`; signed-in users skip `/login` and `/signup`).
- `src/lib/api` exports every function from Contract Section 8. `NEXT_PUBLIC_USE_MOCKS=true` swaps in an in-memory mock with the same signatures and error codes.

## Run it locally

Requirements: Node.js 24, pnpm (`corepack enable pnpm`), Git.

```bash
git clone <repo-url> snapmap && cd snapmap
pnpm install
cp .env.example .env.local      # then edit .env.local
pnpm dev                        # http://localhost:3000
```

**Quickest start (no Supabase needed):** keep `NEXT_PUBLIC_USE_MOCKS=true`. Sign in with any email and the password `password123` (for example `lenawalks@example.com`). Mock data resets on a full page reload.

**Against the real backend:** set `NEXT_PUBLIC_USE_MOCKS=false` and fill in the Supabase URL and publishable key (ask Rashida). Seed users sign in as `seed1@snapmap.dev` … `seed5@snapmap.dev` with the password `snapmap-seed-2026`.

| Script | What it does |
|---|---|
| `pnpm dev` | Development server |
| `pnpm lint` | ESLint |
| `pnpm typecheck` | `next typegen` + `tsc --noEmit` |
| `pnpm build` | Production build (standalone) |
| `pnpm seed` | Creates seed users, 24 spots in 4 cities, photos (uses `.env.local`) |
| `pnpm security-check` | Tries 15 attacks with the publishable key; all must be BLOCKED |
| `pnpm db:types` | Regenerates `src/lib/supabase/database.types.ts` from the linked project |

## Environment variables

Maps use Leaflet and standard OpenStreetMap tiles. No map API key or billing account is needed. An internet connection is required for tiles. Keep attribution visible and follow the [tile usage policy](https://operations.osmfoundation.org/policies/tiles/). Use a dedicated tile provider for high traffic.

All are public browser values (Contract Section 5). In Coolify they must be **build variables**, because `NEXT_PUBLIC_*` values are baked in at build time.

| Name | Example | Owner |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | `https://abcd.supabase.co` | Rashida |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | `sb_publishable_...` | Rashida |
| `NEXT_PUBLIC_USE_MOCKS` | `true` / `false` | Rashida |

## Database overview

Migrations live in `supabase/migrations/` and are applied with `pnpm exec supabase db push`.

| Table | Purpose | Key rules |
|---|---|---|
| `profiles` | One row per user (username, display name, bio, avatar). Created by a trigger on sign-up. | Everyone reads; you update only your own row. |
| `pois` | Spots: name, description, category, `geography(Point)` location. | Everyone reads; creator edits; creator deletes **only if nobody else posted there**. |
| `posts` | A post at a spot with an optional caption. | Everyone reads; author edits/deletes. |
| `post_photos` | 1-10 photos per post (storage path, size, position). | Everyone reads; only the post's author adds/deletes, and only files in their own folder. |

Functions (RPC): `pois_in_view` (spots in a map rectangle, nearest or newest first), `pois_nearby` (50 m duplicate check), `create_poi`, `is_username_available`. All use `set search_path = ''` with schema-qualified PostGIS calls.

Storage: buckets `post-photos` (`{userId}/{postId}/{position}.webp`) and `avatars` (`{userId}/avatar-{timestamp}.webp`), both public-read, **500 KB max, `image/webp` only**, write/delete only inside your own `{userId}/` folder.

Column grants add a second layer: users can only ever change `profiles(username, display_name, bio, avatar_path)`, `pois(name, description, category)` and `posts(caption)`.

## Security check (A12)

Run with only the publishable key (`pnpm security-check`). Every attack must be refused.

| Attack | Result |
|---|---|
| Edit another user's post | Blocked |
| Delete another user's post | Blocked |
| Delete a spot someone else has posted at | Blocked |
| Delete a spot you did not create | Blocked |
| Upload into another user's folder | Blocked (RLS) |
| Overwrite / delete another user's photo file | Blocked |
| Upload a 600 KB file | Blocked (exceeds 500 KB limit) |
| Upload a non-WebP file | Blocked (mime type) |
| Create a post as another user / add photos to their post | Blocked (42501) |
| Edit another user's profile | Blocked |
| Guest creates a spot or a post | Blocked (42501) |
| Change a spot's `created_by` | Blocked (column grant) |

<!-- Rashida: re-run `pnpm security-check` against the hosted project on Day 8 and update the date here. -->
Last run: local Supabase stack, all 15 attacks blocked.

## Deploying (Coolify on Oracle Cloud)

1. **Server:** Oracle Cloud Always Free Ampere A1 VM (ARM, Ubuntu 24.04). Open ports 22, 80, 443 (and 8000 while setting up) in the VCN security list **and** in the VM's iptables.
2. **Coolify:** `curl -fsSL https://cdn.coollabs.io/coolify/install.sh | sudo bash`, then open `http://<server-ip>:8000`.
3. **App:** New Resource → Public/Private GitHub repository → branch `main` → **Build Pack: Dockerfile** → port `3000`.
4. **Environment:** add the three variables above and tick **Build Variable** on each.
5. **Domain:** a free DuckDNS name (for example `https://snapmap-team.duckdns.org`) pointing to the server IP. Coolify gets a Let's Encrypt certificate. HTTPS is required for location sharing. (Coolify's generated `sslip.io` URLs stay on plain HTTP.)
6. **Auto-deploy:** enable automatic deployment on push to `main` (GitHub App or webhook).
7. In Supabase **Authentication → URL Configuration**, set the Site URL to the HTTPS domain.

The image builds and runs anywhere Docker runs:

```bash
docker build -t snapmap \
  --build-arg NEXT_PUBLIC_SUPABASE_URL=... \
  --build-arg NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=... \
  --build-arg NEXT_PUBLIC_USE_MOCKS=false .
docker run -p 3000:3000 snapmap
```

## Moving to AWS later

The same Docker image runs unchanged; only where it runs changes. Supabase stays where it is.

- **AWS App Runner** (simplest): push the image to Amazon ECR, create an App Runner service from it on port 3000, attach a custom domain (HTTPS included).
- **Amazon ECS on Fargate:** push to ECR, create a task definition (port 3000, 0.5 vCPU / 1 GB is plenty) and a service behind an Application Load Balancer with an ACM certificate.
- **EC2 with Coolify:** install Coolify on an EC2 instance exactly as on Oracle and point the domain at it.

Because `NEXT_PUBLIC_*` values are build-time, build the image with the right `--build-arg`s (for example in a GitHub Actions job) before pushing it to ECR.

## Repository layout and ownership

See Contract Section 4. Rashida (P1) owns `src/proxy.ts`, `next.config.ts`, `Dockerfile`, CI, `supabase/`, `scripts/`, `src/lib/{types,constants,query-keys,ui-store}.ts`, `src/lib/supabase/`, `src/lib/api/` and `src/lib/hooks/`.

> **Note:** because the project uses the `src/` folder, Next.js 16 only runs the proxy from `src/proxy.ts` (next to `src/app`). A `proxy.ts` at the repository root is silently ignored.
