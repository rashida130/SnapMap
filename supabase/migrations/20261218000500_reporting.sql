begin;

-- Anonymous readers need only the author summary used by public galleries.
revoke select on public.profiles from anon, public;
grant select (id, username, display_name, avatar_path) on public.profiles to anon;

create table public.post_reports (
  id uuid primary key default gen_random_uuid(),
  post_id uuid references public.posts(id) on delete set null,
  reporter_id uuid references public.profiles(id) on delete set null,
  reason text not null check (reason in ('Spam','Harassment','Inappropriate content','Copyright','Other')),
  details text not null default '' check (char_length(details) <= 500),
  created_at timestamptz not null default now(),
  status text not null default 'pending' check (status in ('pending','dismissed','removed')),
  unique (post_id, reporter_id)
);

alter table public.post_reports enable row level security;
revoke all on public.post_reports from public, anon, authenticated;
-- No client policies. Project admins review the queue from the Supabase dashboard.
create function public.report_post(target uuid, category text, note text default '')
returns void language plpgsql security definer set search_path = '' as $$
declare
  reporter uuid := auth.uid();
begin
  if reporter is null or not exists (
    select 1 from public.posts where id = target and user_id <> reporter
  ) then
    raise exception 'Post unavailable for reporting' using errcode = '42501';
  end if;
  insert into public.post_reports(post_id, reporter_id, reason, details)
  values (target, reporter, category, trim(note))
  on conflict (post_id, reporter_id) do nothing;
end;
$$;
revoke all on function public.report_post(uuid,text,text) from public, anon;
grant execute on function public.report_post(uuid,text,text) to authenticated;
commit;
