import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { CreatorProfileCard } from '../components/CreatorProfileCard';

export const AboutPage: React.FC = () => {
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
          About HSC Study OS
        </h1>
        <p className="mt-3 text-slate-600 dark:text-slate-300 leading-relaxed">
          HSC Study OS is an offline-first academic productivity workspace crafted specifically for Higher Secondary Certificate (HSC) students across all education boards in Bangladesh — Science, Humanities, and Business Studies.
        </p>

        <div className="mt-8 space-y-5 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          <section className="os-card p-6">
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              Shared Web, PWA &amp; Android Architecture
            </h2>
            <p className="mt-2">
              The web application, installable Progressive Web App (PWA), and Android APK share the exact same TypeScript codebase, IndexedDB local storage engine, syllabus structure, and analytics formulas. Your study data belongs exclusively to you.
            </p>
          </section>

          <section className="os-card p-6">
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              Syllabus Transparency
            </h2>
            <p className="mt-2">
              Official Bangladesh NCTB textbook chapters and topics are pre-populated across Science, Business Studies, Humanities, and Compulsory subjects, and remain fully editable so you can tailor short-syllabus priorities at any time.
            </p>
          </section>

          <CreatorProfileCard showAboutLink={false} />
        </div>
      </div>
    </div>
  );
};
