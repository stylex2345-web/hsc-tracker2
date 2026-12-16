import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Check,
  Cloud,
  CloudDownload,
  CloudUpload,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Mail,
  ShieldCheck,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { testCloudConnection, validateSupabaseConfig } from '../services/cloudSyncService';

const SUPABASE_SETUP_SQL = `-- Run once in Supabase Dashboard -> SQL Editor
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
end $$;`;

type AuthTab = 'signup' | 'signin' | 'reset';

interface AccountPageProps {
  standalone?: boolean;
}

export const AccountPage: React.FC<AccountPageProps> = ({ standalone = false }) => {
  const {
    profile,
    cloudConfig,
    effectiveCloudConfig,
    hasEnvSupabase,
    authUser,
    authLoading,
    isSyncingCloud,
    cloudBackupUpdatedAt,
    updateCloudConfig,
    signUpAccount,
    signInAccount,
    signOutAccount,
    requestPasswordReset,
    syncNowToCloud,
    restoreFromCloud,
    pushToast,
  } = useApp();
  const navigate = useNavigate();

  const [tab, setTab] = useState<AuthTab>('signup');
  const [fullName, setFullName] = useState(
    profile?.name && profile.name !== 'Student' ? profile.name : ''
  );
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: 'info' | 'error' | 'success'; text: string } | null>(
    null
  );

  const [showManualConfig, setShowManualConfig] = useState(!effectiveCloudConfig.enabled);
  const [manualUrl, setManualUrl] = useState(cloudConfig.supabaseUrl || '');
  const [manualKey, setManualKey] = useState(cloudConfig.supabaseAnonKey || '');
  const [testingConn, setTestingConn] = useState(false);

  const [confirmRestoreOpen, setConfirmRestoreOpen] = useState(false);
  const [showSql, setShowSql] = useState(false);
  const [copiedSql, setCopiedSql] = useState(false);

  const connectedHost = (() => {
    try {
      return effectiveCloudConfig.supabaseUrl ? new URL(effectiveCloudConfig.supabaseUrl).host : '';
    } catch {
      return '';
    }
  })();

  const handleSaveManualSupabase = async (e: React.FormEvent) => {
    e.preventDefault();
    const check = validateSupabaseConfig(manualUrl, manualKey);
    if (!check.ok) {
      setFeedback({ tone: 'error', text: check.message });
      return;
    }
    setTestingConn(true);
    const nextCfg = {
      ...cloudConfig,
      enabled: true,
      supabaseUrl: manualUrl.trim().replace(/\/$/, ''),
      supabaseAnonKey: manualKey.trim(),
    };
    const res = await testCloudConnection(nextCfg);
    setTestingConn(false);
    if (res.ok) {
      await updateCloudConfig(nextCfg);
      setShowManualConfig(false);
      setFeedback({ tone: 'success', text: res.message });
      pushToast({ title: 'Supabase Connected', tone: 'success' });
    } else {
      setFeedback({ tone: 'error', text: res.message });
    }
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (!effectiveCloudConfig.enabled) {
      setShowManualConfig(true);
      setFeedback({
        tone: 'error',
        text: 'Connect your Supabase URL and Publishable Key below (or configure Vercel env vars) first.',
      });
      return;
    }

    if (!email.trim() || !email.includes('@')) {
      setFeedback({ tone: 'error', text: 'Enter a valid email address.' });
      return;
    }

    if (tab === 'reset') {
      setSubmitting(true);
      const res = await requestPasswordReset(email);
      setSubmitting(false);
      setFeedback({ tone: res.ok ? 'success' : 'error', text: res.message });
      return;
    }

    if (password.length < 6) {
      setFeedback({ tone: 'error', text: 'Password must be at least 6 characters long.' });
      return;
    }

    if (tab === 'signup' && password !== confirmPassword) {
      setFeedback({ tone: 'error', text: 'Passwords do not match.' });
      return;
    }

    setSubmitting(true);
    if (tab === 'signup') {
      const res = await signUpAccount({ email, password, fullName });
      setSubmitting(false);
      setFeedback({
        tone: res.ok ? (res.needsEmailVerification ? 'info' : 'success') : 'error',
        text: res.message,
      });
      if (res.ok && !res.needsEmailVerification) {
        setPassword('');
        setConfirmPassword('');
      }
    } else {
      const res = await signInAccount({ email, password });
      setSubmitting(false);
      setFeedback({ tone: res.ok ? 'success' : 'error', text: res.message });
      if (res.ok) {
        setPassword('');
        if (res.restoredFromCloud) {
          navigate('/dashboard', { replace: true });
        }
      }
    }
  };

  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(SUPABASE_SETUP_SQL);
      setCopiedSql(true);
      pushToast({ title: 'SQL Copied', description: 'Paste into Supabase SQL Editor.', tone: 'success' });
      window.setTimeout(() => setCopiedSql(false), 2000);
    } catch {
      pushToast({ title: 'Copy Failed', description: 'Select and copy the SQL manually.', tone: 'warning' });
    }
  };

  const content = (
    <div className="space-y-6 max-w-3xl mx-auto">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Account &amp; Supabase Cloud Sync
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Create a student account to back up and sync your HSC study progress across devices with Supabase. Offline IndexedDB continues working even without signing in.
        </p>
      </div>

      {/* Supabase Connection Status Card */}
      <section className="os-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                effectiveCloudConfig.enabled
                  ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                  : 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
              }`}
            >
              <Cloud className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-semibold text-slate-900 dark:text-white">
                {effectiveCloudConfig.enabled
                  ? hasEnvSupabase
                    ? 'Supabase Connected (Environment Config)'
                    : 'Supabase Connected (Saved Project Config)'
                  : 'Supabase Not Connected Yet'}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {effectiveCloudConfig.enabled && connectedHost
                  ? `Project host: ${connectedHost}`
                  : 'Set VITE_SUPABASE_URL & VITE_SUPABASE_PUBLISHABLE_KEY in Vercel, or enter them manually below.'}
              </div>
            </div>
          </div>

          {!hasEnvSupabase && (
            <button
              type="button"
              onClick={() => setShowManualConfig((v) => !v)}
              className="os-btn-secondary px-3 py-1.5 text-xs"
            >
              {showManualConfig ? 'Hide Config' : effectiveCloudConfig.enabled ? 'Edit Config' : 'Connect Supabase'}
            </button>
          )}
        </div>

        {!hasEnvSupabase && showManualConfig && (
          <form onSubmit={handleSaveManualSupabase} className="pt-3 border-t border-slate-100 dark:border-white/[0.08] space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block">
                <span className="text-xs text-slate-500 dark:text-slate-400">VITE_SUPABASE_URL</span>
                <input
                  type="url"
                  value={manualUrl}
                  onChange={(e) => setManualUrl(e.target.value)}
                  placeholder="https://your-project.supabase.co"
                  className="os-input mt-1 w-full px-3 py-2 text-xs"
                />
              </label>
              <label className="block">
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  VITE_SUPABASE_PUBLISHABLE_KEY
                </span>
                <input
                  type="text"
                  value={manualKey}
                  onChange={(e) => setManualKey(e.target.value)}
                  placeholder="sb_publishable_... or anon key"
                  className="os-input mt-1 w-full px-3 py-2 text-xs"
                />
              </label>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                Only use public publishable/anon keys — never enter a secret or service_role key.
              </span>
              <button
                type="submit"
                disabled={testingConn}
                className="os-btn-primary px-4 py-2 text-xs"
              >
                {testingConn ? 'Testing...' : 'Test & Connect'}
              </button>
            </div>
          </form>
        )}
      </section>

      {/* Main Auth / Signed-In Card */}
      {authLoading ? (
        <div className="os-card p-8 space-y-3">
          <div className="h-5 w-44 rounded bg-slate-200 dark:bg-white/10 animate-pulse" />
          <div className="h-24 rounded-xl bg-slate-200 dark:bg-white/5 animate-pulse" />
        </div>
      ) : authUser ? (
        <div className="space-y-5">
          {/* Signed-in Profile */}
          <section className="os-card os-hero-glow p-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-100 dark:border-white/[0.08]">
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-violet-500/20 to-indigo-500/15 text-violet-600 dark:text-violet-300 font-display font-bold text-lg flex items-center justify-center shrink-0 ring-1 ring-inset ring-violet-500/25">
                  {(authUser.fullName || profile?.name || authUser.email).charAt(0).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h2 className="font-display text-base font-bold text-slate-900 dark:text-white truncate">
                      {authUser.fullName || profile?.name || 'HSC Student'}
                    </h2>
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      Active Account
                    </span>
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                    {authUser.email}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {profile?.onboardingCompleted ? (
                  <button
                    type="button"
                    onClick={() => navigate('/dashboard')}
                    className="os-btn-primary px-3.5 py-2 text-xs"
                  >
                    <LayoutDashboard className="w-3.5 h-3.5" />
                    <span>Open Dashboard</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => navigate('/onboarding')}
                    className="os-btn-primary px-3.5 py-2 text-xs"
                  >
                    <span>Finish Study Setup</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={signOutAccount}
                  className="os-btn-secondary px-3.5 py-2 text-xs"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>

            {/* Cloud Sync Controls */}
            <div className="pt-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="os-surface-subtle p-3.5">
                  <div className="text-slate-500 dark:text-slate-400">Last Synced From This Device</div>
                  <div className="font-mono-tabular font-medium text-slate-900 dark:text-white mt-1">
                    {effectiveCloudConfig.lastSyncedAt
                      ? new Date(effectiveCloudConfig.lastSyncedAt).toLocaleString()
                      : 'Not synced yet'}
                  </div>
                </div>
                <div className="os-surface-subtle p-3.5">
                  <div className="text-slate-500 dark:text-slate-400">Supabase Cloud Backup</div>
                  <div className="font-mono-tabular font-medium text-slate-900 dark:text-white mt-1">
                    {cloudBackupUpdatedAt
                      ? `Available (${new Date(cloudBackupUpdatedAt).toLocaleString()})`
                      : 'No snapshot uploaded yet'}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  disabled={isSyncingCloud}
                  onClick={syncNowToCloud}
                  className="os-btn-primary px-4 py-2.5 text-xs"
                >
                  <CloudUpload className="w-4 h-4" />
                  <span>{isSyncingCloud ? 'Syncing...' : 'Sync Local Progress to Cloud'}</span>
                </button>

                <button
                  type="button"
                  disabled={isSyncingCloud || !cloudBackupUpdatedAt}
                  onClick={() => {
                    if (profile?.onboardingCompleted) {
                      setConfirmRestoreOpen(true);
                    } else {
                      restoreFromCloud();
                    }
                  }}
                  className="os-btn-secondary px-4 py-2.5 text-xs"
                >
                  <CloudDownload className="w-4 h-4 text-sky-500" />
                  <span>Restore From Cloud to Device</span>
                </button>
              </div>
            </div>
          </section>
        </div>
      ) : (
        <section className="os-card p-6">
          {/* Tabs */}
          <div className="flex flex-wrap gap-2 border-b border-slate-100 dark:border-white/[0.08] pb-4">
            {(
              [
                { id: 'signup', label: 'Create Account', icon: UserPlus },
                { id: 'signin', label: 'Sign In', icon: UserCheck },
                { id: 'reset', label: 'Reset Password', icon: KeyRound },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setTab(item.id);
                    setFeedback(null);
                  }}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-medium transition-all ${
                    active
                      ? 'os-btn-primary'
                      : 'bg-slate-100 dark:bg-[#1B2033] text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          <form onSubmit={handleAuthSubmit} className="mt-5 space-y-4">
            {tab === 'signup' && (
              <label className="block">
                <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  Full Name
                </span>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g., Tanvir Ahmed"
                  className="os-input mt-1.5 w-full px-3.5 py-2.5 text-sm"
                />
              </label>
            )}

            <label className="block">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                Email Address
              </span>
              <div className="relative mt-1.5">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="student@example.com"
                  className="os-input w-full pl-10 pr-3.5 py-2.5 text-sm"
                />
              </div>
            </label>

            {tab !== 'reset' && (
              <label className="block">
                <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  Password
                </span>
                <div className="relative mt-1.5">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    autoComplete={tab === 'signup' ? 'new-password' : 'current-password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="os-input w-full pl-3.5 pr-10 py-2.5 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </label>
            )}

            {tab === 'signup' && (
              <label className="block">
                <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  Confirm Password
                </span>
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                  className="os-input mt-1.5 w-full px-3.5 py-2.5 text-sm"
                />
              </label>
            )}

            {feedback && (
              <div
                className={`p-3.5 rounded-xl border text-xs leading-relaxed ${
                  feedback.tone === 'error'
                    ? 'border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-300'
                    : feedback.tone === 'success'
                      ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                      : 'border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300'
                }`}
              >
                {feedback.text}
              </div>
            )}

            <div className="pt-1 flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Existing local study progress on this device will stay preserved.
              </span>
              <button
                type="submit"
                disabled={submitting}
                className="os-btn-primary px-5 py-2.5 text-sm"
              >
                {tab === 'signup' && <UserPlus className="w-4 h-4" />}
                {tab === 'signin' && <UserCheck className="w-4 h-4" />}
                {tab === 'reset' && <Mail className="w-4 h-4" />}
                <span>
                  {submitting
                    ? 'Please wait...'
                    : tab === 'signup'
                      ? 'Create Account'
                      : tab === 'signin'
                        ? 'Sign In'
                        : 'Send Reset Link'}
                </span>
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Supabase SQL & Vercel Deployment Helper */}
      <section className="os-card p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              Supabase Table Setup (Required Once for Cloud Sync)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Run this SQL in your Supabase Dashboard SQL Editor to enable per-user backups with Row-Level Security.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopySql}
              className="os-btn-secondary px-3 py-1.5 text-xs"
            >
              {copiedSql ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedSql ? 'Copied' : 'Copy SQL'}</span>
            </button>
            <button
              type="button"
              onClick={() => setShowSql((v) => !v)}
              className="os-btn-secondary px-3 py-1.5 text-xs"
            >
              {showSql ? 'Hide SQL' : 'View SQL'}
            </button>
          </div>
        </div>

        {showSql && (
          <pre className="p-3.5 rounded-xl bg-slate-900 text-slate-100 text-[11px] overflow-x-auto leading-relaxed">
            <code>{SUPABASE_SETUP_SQL}</code>
          </pre>
        )}
      </section>

      {/* Restore Confirmation Modal */}
      {confirmRestoreOpen && (
        <div className="os-modal-backdrop" onClick={() => setConfirmRestoreOpen(false)}>
          <div onClick={(e) => e.stopPropagation()} className="os-modal-panel max-w-sm p-6">
            <h3 className="font-display text-lg font-semibold">Restore Cloud Backup?</h3>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
              This will replace local subjects, chapters, tasks, sessions, and exams on this device with your saved Supabase cloud snapshot.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmRestoreOpen(false)}
                className="os-btn-secondary px-4 py-2 text-sm"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  setConfirmRestoreOpen(false);
                  const res = await restoreFromCloud();
                  if (res.ok) {
                    navigate('/dashboard');
                  }
                }}
                className="os-btn-primary px-4 py-2 text-sm"
              >
                Restore Now
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );

  if (!standalone) {
    return content;
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0B0D17] text-slate-900 dark:text-[#F8FAFC] px-4 py-8">
      <div className="max-w-3xl mx-auto">
        <div className="mb-6">
          <Link
            to={profile?.onboardingCompleted ? '/dashboard' : '/'}
            className="inline-flex items-center gap-2 text-sm text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{profile?.onboardingCompleted ? 'Back to Dashboard' : 'Back to Home'}</span>
          </Link>
        </div>

        {content}
      </div>
    </div>
  );
};
