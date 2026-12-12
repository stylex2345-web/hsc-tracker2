import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';

export const PrivacyPage: React.FC = () => {
  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0B0D17] os-hero-glow text-slate-900 dark:text-[#F8FAFC] px-4 py-10 sm:py-14">
      <div className="max-w-3xl mx-auto">
        <Link
          to="/"
          className="os-btn-secondary px-3.5 py-2 text-xs"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Home</span>
        </Link>

        <h1 className="mt-6 font-display text-3xl sm:text-4xl font-bold tracking-tight">
          Privacy Policy
        </h1>
        <p className="mt-3 text-slate-600 dark:text-slate-300 leading-relaxed">
          HSC Study OS is built with a strict local-first privacy architecture. We do not collect personal study telemetry, sell student profiles, or require account creation.
        </p>

        <div className="mt-8 space-y-5 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          <div className="os-card p-6">
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              1. Local Device Storage Only
            </h2>
            <p className="mt-2">
              All subjects, chapters, study sessions, notes, test marks, and calendar plans are stored directly inside your browser or device IndexedDB database.
            </p>
          </div>

          <div className="os-card p-6">
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              2. Optional Cloud Sync
            </h2>
            <p className="mt-2">
              Cloud synchronization is completely optional. If you sign in to sync progress across devices, your encrypted workspace backup is transmitted only to your authenticated account storage.
            </p>
          </div>

          <div className="os-card p-6">
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              3. Full Data Portability
            </h2>
            <p className="mt-2">
              You can export your complete study backup as JSON, download study statistics as CSV, or permanently wipe all stored records at any time from Settings.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
