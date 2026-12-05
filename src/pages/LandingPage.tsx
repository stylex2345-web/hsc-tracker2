import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Smartphone, UserPlus } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { PWAInstallButton } from '../components/PWAInstallButton';
import { TopCornerMenus } from '../components/TopCornerMenus';

export const LandingPage: React.FC = () => {
  const { profile, authUser } = useApp();
  const navigate = useNavigate();

  const handlePrimaryCta = () => {
    if (profile?.onboardingCompleted) {
      navigate('/dashboard');
    } else {
      navigate('/onboarding');
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0B0D17] text-slate-900 dark:text-[#F8FAFC]">
      {/* Strict 3-zone Top Bar Contract */}
      <header className="sticky top-0 z-30 border-b border-slate-200 dark:border-white/8 bg-white/90 dark:bg-[#0B0D17]/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          <Link
            to="/"
            className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0"
          >
            HSC Study OS
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-300">
            <a href="#capabilities" className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Capabilities
            </a>
            <a href="#syllabus" className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Syllabus
            </a>
            <a href="#android-offline" className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Offline & Android
            </a>
            <Link to="/about" className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              About
            </Link>
          </nav>

          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            <TopCornerMenus variant="landing" />
            <button
              onClick={handlePrimaryCta}
              className="px-3.5 sm:px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0"
            >
              {profile?.onboardingCompleted ? 'Open Dashboard' : 'Get Started'}
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-16 lg:pt-20 lg:pb-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center">
            <p className="text-xs font-medium text-violet-600 dark:text-violet-400 tracking-wide">
              Bangladesh HSC Preparation Workspace · Web & Android
            </p>
            <h1
              className="mt-3 font-display font-bold tracking-tight text-slate-900 dark:text-white leading-[1.12]"
              style={{ fontSize: 'clamp(2.25rem, 4vw, 3.5rem)', textWrap: 'balance' }}
            >
              Plan smarter. Study consistently. Achieve your goal.
            </h1>
            <p className="mt-5 text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
              An offline-first personal operating system built for Science, Humanities, and Business Studies students in Bangladesh. Track chapters, focus sessions, spaced revisions, and board-style exam scores without accounts or distractions.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <button
                onClick={handlePrimaryCta}
                className="inline-flex items-center gap-2.5 px-6 py-3.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-semibold transition-colors whitespace-nowrap"
              >
                <span>Start Tracking Your HSC Preparation</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <Link
                to="/account"
                className="inline-flex items-center gap-2 px-5 py-3.5 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#141827] hover:border-violet-500/40 text-sm font-medium text-slate-800 dark:text-slate-100 transition-colors whitespace-nowrap"
              >
                <UserPlus className="w-4 h-4 text-violet-500" />
                <span>{authUser ? 'Account & Cloud Sync' : 'Create Account / Sign In'}</span>
              </Link>
              <PWAInstallButton variant="primary" />
            </div>

            <div className="mt-8 pt-6 border-t border-slate-200 dark:border-white/8 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-500 dark:text-slate-400">
              <span>No login required</span>
              <span aria-hidden="true">·</span>
              <span>100% offline IndexedDB storage</span>
              <span aria-hidden="true">·</span>
              <span>Shared Web, PWA & Android codebase</span>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="h-full min-h-[300px] lg:min-h-[420px] rounded-2xl overflow-hidden border border-slate-200 dark:border-white/10 bg-[#141827]">
              <img
                src="/src/assets/images/hsc_hero_desk_1796111614566.jpg"
                alt="Minimalist HSC study workspace with textbooks and analytics"
                className="w-full h-full object-cover"
                referrerPolicy="no-referrer"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Capabilities Grid */}
      <section id="capabilities" className="border-t border-slate-200 dark:border-white/8 bg-white dark:bg-[#141827]/50 py-16 lg:py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white" style={{ textWrap: 'balance' }}>
              Everything required to manage two years of HSC coursework
            </h2>
            <p className="mt-3 text-sm sm:text-base text-slate-600 dark:text-slate-400">
              Built around how Bangladeshi college students actually prepare for Board CQ, MCQ, and Model Tests.
            </p>
          </div>

          <div className="mt-12 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[
              {
                num: '01.',
                title: 'Chapter & Task Tracking',
                desc: 'Track textbook reading, concept clarity, lectures, personal notes, MCQ practice, CQ writing, chapter tests, and revisions per chapter.',
              },
              {
                num: '02.',
                title: 'Smart Study Planner',
                desc: 'Schedule daily, weekly, and monthly blocks tied directly to subjects and chapters, with planned versus actual study hours.',
              },
              {
                num: '03.',
                title: 'Persistent Focus Timer',
                desc: 'Pomodoro 25/5, 50/10, custom countdowns, and stopwatch modes that survive backgrounding and page reloads without losing seconds.',
              },
              {
                num: '04.',
                title: 'Spaced Revision Center',
                desc: 'Automatically schedule 1, 3, 7, 15, and 30-day review cycles after finishing a chapter, prioritizing overdue topics.',
              },
              {
                num: '05.',
                title: 'Exam & Weak Chapter Analytics',
                desc: 'Record MCQ, CQ, and Model Test marks with Bangladesh HSC grading (A+ to F) and automatically surface chapters needing attention.',
              },
              {
                num: '06.',
                title: 'Offline PWA & Android APK',
                desc: 'Works seamlessly without internet on desktop browsers, installable PWAs, and Android phones via Capacitor native integration.',
              },
            ].map((item) => (
              <div
                key={item.num}
                className="rounded-2xl border border-slate-200 dark:border-white/8 bg-slate-50 dark:bg-[#141827] p-6"
              >
                <span className="font-mono-tabular text-xs font-semibold text-violet-600 dark:text-violet-400">
                  {item.num}
                </span>
                <h3 className="mt-2 font-display text-lg font-semibold text-slate-900 dark:text-white">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  {item.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Syllabus Flexibility Section */}
      <section id="syllabus" className="py-16 lg:py-24 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-5">
            <div className="h-full min-h-[280px] rounded-2xl overflow-hidden border border-slate-200 dark:border-white/10 bg-[#141827]">
              <img
                src="/src/assets/images/hsc_notebook_detail_1796111615569.jpg"
                alt="Physics equations notebook and structured syllabus binder"
                className="w-full h-full object-cover"
                referrerPolicy="no-referrer"
              />
            </div>
          </div>

          <div className="lg:col-span-7 flex flex-col justify-center">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white" style={{ textWrap: 'balance' }}>
              Science, Humanities & Business Studies — customizable to your exact board syllabus
            </h2>
            <p className="mt-4 text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
              Every 1st and 2nd paper comes pre-loaded with an editable sample HSC syllabus. Add or reorder chapters, edit chapter names, track topics and subtopics, or import a JSON syllabus shared by your college or batch.
            </p>
            <ul className="mt-6 space-y-3 text-sm text-slate-700 dark:text-slate-300">
              {[
                'Covers Compulsory (Bangla, English, ICT), Science, Business Studies, and 18 Humanities papers',
                'Supports custom subjects, 4th optional subject selection, and JSON syllabus import/export',
                'Full JSON backup, CSV analytics export, and zero vendor lock-in',
              ].map((pt) => (
                <li key={pt} className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                  <span>{pt}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Android & Offline */}
      <section id="android-offline" className="border-t border-slate-200 dark:border-white/8 bg-white dark:bg-[#141827]/50 py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-8">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 text-xs font-medium text-sky-600 dark:text-sky-400">
              <Smartphone className="w-4 h-4" />
              <span>PWA + Capacitor Android Ready</span>
            </div>
            <h2 className="mt-2 font-display text-2xl font-bold text-slate-900 dark:text-white">
              Study anywhere, even with mobile data turned off
            </h2>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
              All notes, timers, syllabus progress, and exam logs live inside your device&apos;s IndexedDB database. Install it directly from your browser or build the included Capacitor Android project.
            </p>
          </div>
          <button
            onClick={handlePrimaryCta}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
          >
            <span>Start Tracking Your HSC Preparation</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-200 dark:border-white/8 py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
          <span>HSC Study OS · Plan smarter. Study consistently. Achieve your goal.</span>
          <div className="flex flex-wrap items-center gap-6">
            <a
              href="https://www.facebook.com/risatadnan24/"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-slate-900 dark:hover:text-white transition-colors"
            >
              Creator Profile (Suggestions &amp; Bugs)
            </a>
            <Link to="/about" className="hover:text-slate-900 dark:hover:text-white transition-colors">
              About
            </Link>
            <Link to="/privacy" className="hover:text-slate-900 dark:hover:text-white transition-colors">
              Privacy
            </Link>
            <Link to="/dashboard" className="hover:text-slate-900 dark:hover:text-white transition-colors">
              Dashboard
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
};
