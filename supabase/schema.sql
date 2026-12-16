-- HSC Study OS — Supabase Database & Row-Level Security Setup
-- Run this SQL once in your Supabase Dashboard -> SQL Editor.

-- 1. Encrypted-at-rest full study workspace backup per authenticated user
create table if not exists public.hsc_study_backups (
  user_id uuid primary key references auth.users(id) on delete cascade,
  payload jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.hsc_study_backups enable row level security;

drop policy if exists "Users manage own backup" on public.hsc_study_backups;
create policy "Users manage own backup"
  on public.hsc_study_backups
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 2. Optional lightweight student profile metadata table
create table if not exists public.student_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default 'Student',
  academic_year text not null default 'HSC 2027',
  board text not null default 'Dhaka',
  academic_group text not null default 'Science',
  updated_at timestamptz not null default now()
);

alter table public.student_profiles enable row level security;

drop policy if exists "Users manage own profile" on public.student_profiles;
create policy "Users manage own profile"
  on public.student_profiles
  for all
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- 3. Accurate Total Visitors counter (seeded at 290 baseline, counts every visit including repeat visits)
create table if not exists public.site_visitor_stats (
  id text primary key,
  total_visitors bigint not null default 290 check (total_visitors >= 0),
  updated_at timestamptz not null default now()
);

insert into public.site_visitor_stats (id, total_visitors)
values ('global', 290)
on conflict (id) do update
  set total_visitors = case
    when public.site_visitor_stats.total_visitors < 290
      then public.site_visitor_stats.total_visitors + 290
    else public.site_visitor_stats.total_visitors
  end,
  updated_at = now();

alter table public.site_visitor_stats enable row level security;

drop policy if exists "Anyone can read visitor stats" on public.site_visitor_stats;
create policy "Anyone can read visitor stats"
  on public.site_visitor_stats
  for select
  using (true);

create table if not exists public.site_unique_visitors (
  visitor_id text primary key,
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  visit_count integer not null default 1
);

alter table public.site_unique_visitors
  add column if not exists visit_count integer not null default 1;

alter table public.site_unique_visitors enable row level security;

create or replace function public.record_site_visit(p_visitor_id text)
returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare
  v_clean_id text := trim(coalesce(p_visitor_id, ''));
  v_total bigint;
begin
  if char_length(v_clean_id) < 4 or char_length(v_clean_id) > 128 then
    raise exception 'Invalid visitor identifier';
  end if;

  insert into public.site_unique_visitors (visitor_id, first_seen_at, last_seen_at, visit_count)
  values (v_clean_id, now(), now(), 1)
  on conflict (visitor_id) do update
    set last_seen_at = now(),
        visit_count = public.site_unique_visitors.visit_count + 1;

  insert into public.site_visitor_stats (id, total_visitors, updated_at)
  values ('global', 291, now())
  on conflict (id) do update
    set total_visitors = greatest(public.site_visitor_stats.total_visitors, 290) + 1,
        updated_at = now()
  returning total_visitors into v_total;

  return coalesce(v_total, 291);
end;
$$;

create or replace function public.get_total_visitors()
returns bigint
language sql
security definer
set search_path = public
as $$
  select coalesce((select total_visitors from public.site_visitor_stats where id = 'global'), 290);
$$;

grant execute on function public.record_site_visit(text) to anon, authenticated;
grant execute on function public.get_total_visitors() to anon, authenticated;

do $$
begin
  alter publication supabase_realtime add table public.site_visitor_stats;
exception
  when duplicate_object then null;
  when undefined_object then null;
end $$;


