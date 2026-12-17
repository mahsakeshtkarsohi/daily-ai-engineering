-- Run in the Supabase SQL Editor. Only explicitly shared scores belong here.
begin;

create table if not exists public.leaderboard_entries (
  id bigint generated always as identity primary key,
  username text not null check (username collate "C" ~ '^[A-Za-z0-9][A-Za-z0-9 _.-]{1,23}$'),
  course_id text not null check (course_id collate "C" ~ '^[A-Za-z0-9_-]{1,128}$'),
  module_id text not null check (module_id collate "C" ~ '^[A-Za-z0-9_-]{1,128}$'),
  scope text not null check (scope = 'full' or scope collate "C" ~ '^section:[A-Za-z0-9_-]+$'),
  correct integer not null check (correct >= 0),
  total integer not null check (total > 0 and correct <= total),
  percentage integer not null check (
    percentage between 0 and 100 and percentage = round((correct::numeric * 100) / nullif(total, 0))
  ),
  created_at timestamptz not null default now()
);

create index if not exists leaderboard_entries_rank_idx
  on public.leaderboard_entries (course_id, module_id, scope, percentage desc, correct desc, created_at asc);

alter table public.leaderboard_entries enable row level security;

-- Browser roles can read and append only. There are no UPDATE or DELETE
-- policies or grants for anon, so they cannot change or erase other entries.
revoke all on public.leaderboard_entries from public, anon, authenticated;
grant select on public.leaderboard_entries to anon, authenticated;
grant insert (username, course_id, module_id, scope, correct, total, percentage)
  on public.leaderboard_entries to anon, authenticated;

drop policy if exists leaderboard_entries_read on public.leaderboard_entries;
create policy leaderboard_entries_read on public.leaderboard_entries
  for select to anon, authenticated using (true);

drop policy if exists leaderboard_entries_submit on public.leaderboard_entries;
create policy leaderboard_entries_submit on public.leaderboard_entries
  for insert to anon, authenticated with check (
    username <> '' and course_id <> '' and module_id <> '' and scope <> ''
    and total > 0 and correct between 0 and total and percentage between 0 and 100
  );

create or replace view public.leaderboard_best with (security_invoker = true) as
  select distinct on (course_id, module_id, scope, lower(username collate "C"))
    username, course_id, module_id, scope, correct, total, percentage, created_at
  from public.leaderboard_entries
  order by course_id, module_id, scope, lower(username collate "C"),
    percentage desc, correct desc, created_at asc, id asc;

revoke all on public.leaderboard_best from public, anon, authenticated;
grant select on public.leaderboard_best to anon, authenticated;

commit;
