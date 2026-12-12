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

-- 3. Accurate Total Visitors counter + deduplicated unique visitor ledger
create table if not exists public.site_visitor_stats (
  id text primary key,
  total_visitors bigint not null default 0 check (total_visitors >= 0),
  updated_at timestamptz not null default now()
);

insert into public.site_visitor_stats (id, total_visitors)
values ('global', 0)
on conflict (id) do nothing;

alter table public.site_visitor_stats enable row level security;

drop policy if exists "Anyone can read visitor stats" on public.site_visitor_stats;
create policy "Anyone can read visitor stats"
  on public.site_visitor_stats
  for select
  using (true);

create table if not exists public.site_unique_visitors (
  visitor_id text primary key,
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);

alter table public.site_unique_visitors enable row level security;

create or replace function public.record_site_visit(p_visitor_id text)
returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare
  v_clean_id text := trim(coalesce(p_visitor_id, ''));
  v_inserted text;
  v_total bigint;
begin
  if char_length(v_clean_id) < 8 or char_length(v_clean_id) > 128 then
    raise exception 'Invalid visitor identifier';
  end if;

  insert into public.site_unique_visitors (visitor_id, first_seen_at, last_seen_at)
  values (v_clean_id, now(), now())
  on conflict (visitor_id) do nothing
  returning visitor_id into v_inserted;

  if v_inserted is not null then
    insert into public.site_visitor_stats (id, total_visitors, updated_at)
    values ('global', 1, now())
    on conflict (id) do update
      set total_visitors = public.site_visitor_stats.total_visitors + 1,
          updated_at = now()
    returning total_visitors into v_total;
  else
    update public.site_unique_visitors
    set last_seen_at = now()
    where visitor_id = v_clean_id;

    select total_visitors into v_total
    from public.site_visitor_stats
    where id = 'global';
  end if;

  return coalesce(v_total, 0);
end;
$$;

create or replace function public.get_total_visitors()
returns bigint
language sql
security definer
set search_path = public
as $$
  select coalesce((select total_visitors from public.site_visitor_stats where id = 'global'), 0);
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

