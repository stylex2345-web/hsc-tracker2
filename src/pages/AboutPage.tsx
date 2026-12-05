import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { TopCornerMenus } from '../components/TopCornerMenus';
import { CreatorProfileCard } from '../components/CreatorProfileCard';

export const AboutPage: React.FC = () => {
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

        <h1 className="mt-6 font-display text-3xl font-bold">About HSC Study OS</h1>
        <p className="mt-3 text-slate-600 dark:text-slate-300 leading-relaxed">
          HSC Study OS is an offline-first academic productivity workspace crafted specifically for Higher Secondary Certificate (HSC) students across all education boards in Bangladesh — Science, Humanities, and Business Studies.
        </p>

        <div className="mt-8 space-y-6 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          <section className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#141827] p-6">
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              Shared Web, PWA & Android Architecture
            </h2>
            <p className="mt-2">
              The web application, installable Progressive Web App (PWA), and Android APK share the exact same TypeScript codebase, IndexedDB local storage engine, syllabus structure, and analytics formulas. Your study data belongs exclusively to you.
            </p>
          </section>

          <section className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#141827] p-6">
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              Syllabus Transparency
            </h2>
            <p className="mt-2">
              Pre-populated chapter lists are clearly labeled as editable sample HSC syllabus data so students can adjust chapters, topics, and short-syllabus priorities at any time without waiting for an app update.
            </p>
          </section>

          <CreatorProfileCard variant="banner" showAboutLink={false} />
        </div>
      </div>
    </div>
  );
};
