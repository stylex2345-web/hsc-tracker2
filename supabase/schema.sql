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
