-- Storage buckets and folder policies (Shared Contract, Section 7.4)
-- Both buckets: public read, 500 KB max, image/webp only,
-- write/delete only inside your own {userId}/ folder.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('post-photos', 'post-photos', true, 512000, array['image/webp']),
  ('avatars',     'avatars',     true, 512000, array['image/webp'])
on conflict (id) do update
  set public             = excluded.public,
      file_size_limit    = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Public buckets are readable through the public URL without a policy.
-- This SELECT policy lets owners see their own objects through the API,
-- which Storage needs for remove() and upsert.
create policy "snapmap storage: owners can read own files"
  on storage.objects for select
  to authenticated
  using (
    bucket_id in ('post-photos', 'avatars')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "snapmap storage: upload into own folder"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id in ('post-photos', 'avatars')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "snapmap storage: update own files"
  on storage.objects for update
  to authenticated
  using (
    bucket_id in ('post-photos', 'avatars')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id in ('post-photos', 'avatars')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "snapmap storage: delete own files"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id in ('post-photos', 'avatars')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
