-- Row Level Security (Shared Contract, Section 7.2)
-- "Everyone" includes guests (the anon role).

alter table public.profiles    enable row level security;
alter table public.pois        enable row level security;
alter table public.posts       enable row level security;
alter table public.post_photos enable row level security;

-- Explicit table privileges. (Supabase can be set to NOT expose new tables to the
-- Data API automatically, so we grant exactly what the app needs. RLS below still
-- decides which rows each user may touch.)
grant usage on schema public to anon, authenticated;
grant select on public.profiles, public.pois, public.posts, public.post_photos to anon, authenticated;
grant insert, delete on public.pois, public.posts, public.post_photos to authenticated;
revoke insert, delete on public.profiles from anon, authenticated;
revoke insert, delete, truncate on public.pois, public.posts, public.post_photos from anon;
revoke truncate on public.profiles, public.pois, public.posts, public.post_photos from authenticated;

-- Column-level hardening: users may only change the columns the app edits.
-- (RLS decides WHICH rows; these grants decide WHICH columns.)
revoke update on public.profiles    from anon, authenticated;
revoke update on public.pois        from anon, authenticated;
revoke update on public.posts       from anon, authenticated;
revoke update on public.post_photos from anon, authenticated;
grant update (username, display_name, bio, avatar_path) on public.profiles to authenticated;
grant update (name, description, category)              on public.pois     to authenticated;
grant update (caption)                                  on public.posts    to authenticated;

-- profiles ------------------------------------------------------------------
create policy "profiles: everyone can read"
  on public.profiles for select
  to anon, authenticated
  using (true);

-- insert: only the on_auth_user_created trigger (security definer), so no policy.

create policy "profiles: users update their own row"
  on public.profiles for update
  to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- delete: only through account deletion (auth.users cascade), so no policy.

-- pois ----------------------------------------------------------------------
create policy "pois: everyone can read"
  on public.pois for select
  to anon, authenticated
  using (true);

create policy "pois: logged-in users create their own"
  on public.pois for insert
  to authenticated
  with check (created_by = (select auth.uid()));

create policy "pois: creator can update"
  on public.pois for update
  to authenticated
  using (created_by = (select auth.uid()))
  with check (created_by = (select auth.uid()));

create policy "pois: creator can delete if nobody else posted there"
  on public.pois for delete
  to authenticated
  using (
    created_by = (select auth.uid())
    and not exists (
      select 1 from public.posts po
      where po.poi_id = pois.id
        and po.user_id <> (select auth.uid())
    )
  );

-- posts ---------------------------------------------------------------------
create policy "posts: everyone can read"
  on public.posts for select
  to anon, authenticated
  using (true);

create policy "posts: logged-in users create their own"
  on public.posts for insert
  to authenticated
  with check (user_id = (select auth.uid()));

create policy "posts: author can update"
  on public.posts for update
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "posts: author can delete"
  on public.posts for delete
  to authenticated
  using (user_id = (select auth.uid()));

-- post_photos ---------------------------------------------------------------
create policy "post_photos: everyone can read"
  on public.post_photos for select
  to anon, authenticated
  using (true);

create policy "post_photos: author of the post can insert"
  on public.post_photos for insert
  to authenticated
  with check (
    exists (
      select 1 from public.posts po
      where po.id = post_photos.post_id
        and po.user_id = (select auth.uid())
    )
    -- the file must live in the author's own folder: {userId}/{postId}/...
    and storage_path like (select auth.uid())::text || '/' || post_id::text || '/%'
  );

-- update: none.

create policy "post_photos: author of the post can delete"
  on public.post_photos for delete
  to authenticated
  using (
    exists (
      select 1 from public.posts po
      where po.id = post_photos.post_id
        and po.user_id = (select auth.uid())
    )
  );
