import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { TopCornerMenus } from '../components/TopCornerMenus';
import { CreatorProfileCard } from '../components/CreatorProfileCard';

export const PrivacyPage: React.FC = () => {
  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0B0D17] text-slate-900 dark:text-[#F8FAFC] px-4 py-10">
      <div className="max-w-3xl mx-auto">
        <div className="flex items-center justify-between gap-4">
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-sm text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Home</span>
          </Link>
          <TopCornerMenus variant="landing" />
        </div>

        <h1 className="mt-6 font-display text-3xl font-bold">Privacy Policy</h1>
        <p className="mt-3 text-slate-600 dark:text-slate-300 leading-relaxed">
          HSC Study OS is built with a strict local-first privacy architecture. We do not collect telemetry, track analytics, sell student profiles, or require account creation.
        </p>

        <div className="mt-8 space-y-5 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#141827] p-6">
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              1. Local Device Storage Only
            </h2>
            <p className="mt-2">
              All subjects, chapters, study sessions, notes, test marks, and calendar plans are stored directly inside your browser or device IndexedDB database.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#141827] p-6">
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              2. Optional Cloud Sync
            </h2>
            <p className="mt-2">
              Cloud synchronization is disabled by default. If you optionally configure your own Supabase project URL and public key in Settings, backups are transmitted only to your personal database instance.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#141827] p-6">
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              3. Full Data Portability
            </h2>
            <p className="mt-2">
              You can export your complete study backup as JSON, download study statistics as CSV, or permanently wipe all stored records at any time from Settings.
            </p>
          </div>

          <CreatorProfileCard variant="banner" />
        </div>
      </div>
    </div>
  );
};
