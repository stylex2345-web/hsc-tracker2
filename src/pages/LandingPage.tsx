import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BarChart3,
  BookOpenCheck,
  CalendarClock,
  CheckCircle2,
  ChevronRight,
  RefreshCw,
  Smartphone,
  Timer,
  UserPlus,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { PWAInstallButton } from '../components/PWAInstallButton';
import { TopCornerMenus } from '../components/TopCornerMenus';
import { VisitorCounterStrip } from '../components/VisitorCounterStrip';
import { HSC_SUBJECT_CATALOG, getCatalogForGroup } from '../data/syllabusData';
import { AcademicGroup } from '../types';
import heroDeskImg from '../assets/images/hsc_hero_desk_1796111614566.jpg';
import notebookDetailImg from '../assets/images/hsc_notebook_detail_1796111615569.jpg';

export const LandingPage: React.FC = () => {
  const { profile, authUser } = useApp();
  const navigate = useNavigate();
  const [previewGroup, setPreviewGroup] = useState<AcademicGroup>('Science');
  const [previewSubjectCode, setPreviewSubjectCode] = useState<string>('PHY-1');

  const previewSubjects = useMemo(
    () => getCatalogForGroup(previewGroup).filter((s) => s.verificationStatus !== 'unverified'),
    [previewGroup]
  );

  const activePreviewSubject = useMemo(() => {
    return (
      previewSubjects.find((s) => s.code === previewSubjectCode) ??
      previewSubjects.find((s) => s.category === previewGroup) ??
      previewSubjects[0]
    );
  }, [previewSubjects, previewSubjectCode, previewGroup]);

  const handleSelectPreviewGroup = (nextGroup: AcademicGroup) => {
    setPreviewGroup(nextGroup);
    const groupSubs = getCatalogForGroup(nextGroup).filter(
      (s) => s.category === nextGroup && s.verificationStatus !== 'unverified'
    );
    if (groupSubs[0]) setPreviewSubjectCode(groupSubs[0].code);
  };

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
      <header className="sticky top-0 z-30 border-b border-slate-200/85 dark:border-white/[0.07] bg-white/85 dark:bg-[#0B0D17]/85 backdrop-blur-xl">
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
              Offline &amp; Android
            </a>
            <Link to="/about" className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              About
            </Link>
          </nav>

          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            <TopCornerMenus variant="landing" />
            <button
              onClick={handlePrimaryCta}
              className="os-btn-primary px-3.5 sm:px-4 py-2 text-xs sm:text-sm whitespace-nowrap shrink-0"
            >
              {profile?.onboardingCompleted ? 'Open Dashboard' : 'Get Started'}
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="os-hero-glow relative overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-16 lg:pt-20 lg:pb-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-xs font-semibold text-violet-600 dark:text-violet-400 tracking-wide">
                Bangladesh HSC Preparation Workspace · Web &amp; Android
              </p>
              <h1
                className="mt-3 font-display font-bold tracking-tight text-slate-900 dark:text-white leading-[1.08]"
                style={{ fontSize: 'clamp(2.25rem, 4.2vw, 3.6rem)', textWrap: 'balance' }}
              >
                Plan smarter. Study consistently. Achieve your goal.
              </h1>
              <p className="mt-5 text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
                An offline-first academic operating system built for Science, Humanities, and Business Studies students in Bangladesh. Track chapters, focus sessions, spaced revisions, and board-style exam scores without accounts or distractions.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <button
                  onClick={handlePrimaryCta}
                  className="os-btn-primary px-6 py-3.5 text-sm font-semibold whitespace-nowrap"
                >
                  <span>Start Tracking Your HSC Preparation</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <Link
                  to="/account"
                  className="os-btn-secondary px-5 py-3.5 text-sm whitespace-nowrap"
                >
                  <UserPlus className="w-4 h-4 text-violet-500" />
                  <span>{authUser ? 'Account & Cloud Sync' : 'Create Account / Sign In'}</span>
                </Link>
                <PWAInstallButton variant="primary" />
              </div>

              <div className="mt-8 pt-6 border-t border-slate-200/85 dark:border-white/[0.08] flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-500 dark:text-slate-400">
                <span>No login required</span>
                <span aria-hidden="true">·</span>
                <span>100% offline IndexedDB storage</span>
                <span aria-hidden="true">·</span>
                <span>Shared Web, PWA &amp; Android codebase</span>
              </div>

              <VisitorCounterStrip variant="landing" className="mt-5" />
            </div>

            <div className="lg:col-span-6">
              <div className="group relative h-full min-h-[300px] lg:min-h-[440px] rounded-2xl overflow-hidden border border-slate-200/90 dark:border-white/12 bg-gradient-to-br from-[#141827] via-[#1B2033] to-[#0B0D17] shadow-[0_24px_60px_-20px_rgba(15,23,42,0.45)]">
                <img
                  src={heroDeskImg}
                  alt="Minimalist HSC study workspace with textbooks and analytics"
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.02]"
                  referrerPolicy="no-referrer"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#0B0D17]/85 via-[#0B0D17]/35 to-transparent"
                />
                <div className="absolute bottom-4 left-5 right-5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-200">
                  <span className="font-medium">NCTB-aligned Chapters · CQ &amp; MCQ Progress · Focus Timer</span>
                  <span className="font-mono-tabular text-sky-300">Offline Ready</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Capabilities Asymmetric Bento Grid */}
      <section id="capabilities" className="border-t border-slate-200/85 dark:border-white/[0.07] bg-white/60 dark:bg-[#101423] py-16 lg:py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white" style={{ textWrap: 'balance' }}>
              Everything required to manage two years of HSC coursework
            </h2>
            <p className="mt-3 text-sm sm:text-base text-slate-600 dark:text-slate-400">
              Built around how Bangladeshi college students actually prepare for Board CQ, MCQ, and Model Tests.
            </p>
          </div>

          <div className="mt-12 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-5">
            {/* Marquee Card 01 */}
            <div className="lg:col-span-6 os-card p-6 sm:p-7 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between">
                  <span className="font-mono-tabular text-xs font-semibold text-violet-600 dark:text-violet-400">
                    01.
                  </span>
                  <div className="w-9 h-9 rounded-xl bg-violet-500/12 text-violet-600 dark:text-violet-300 flex items-center justify-center">
                    <BookOpenCheck className="w-4 h-4" />
                  </div>
                </div>
                <h3 className="mt-4 font-display text-xl font-semibold text-slate-900 dark:text-white">
                  Chapter, Topic &amp; Stage Tracking
                </h3>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  Track textbook reading, lectures, personal notes, MCQ practice, CQ writing, chapter tests, and spaced revisions per chapter with Bangla and English titles across NCTB Full and Short syllabi.
                </p>
              </div>
              <div className="mt-5 pt-4 border-t border-slate-100 dark:border-white/[0.07] flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                <span>7 completion stages</span>
                <span aria-hidden="true">·</span>
                <span>Formulas &amp; definitions</span>
                <span aria-hidden="true">·</span>
                <span>JSON syllabus import</span>
              </div>
            </div>

            {/* Marquee Card 02 */}
            <div className="lg:col-span-6 os-card p-6 sm:p-7 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between">
                  <span className="font-mono-tabular text-xs font-semibold text-violet-600 dark:text-violet-400">
                    02.
                  </span>
                  <div className="w-9 h-9 rounded-xl bg-sky-500/12 text-sky-600 dark:text-sky-300 flex items-center justify-center">
                    <CalendarClock className="w-4 h-4" />
                  </div>
                </div>
                <h3 className="mt-4 font-display text-xl font-semibold text-slate-900 dark:text-white">
                  Smart Study Planner &amp; Academic Calendar
                </h3>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  Schedule daily, weekly, and monthly study blocks tied directly to subjects and chapters. Drag tasks across days, auto-roll unfinished tasks to today, and compare planned versus actual hours.
                </p>
              </div>
              <div className="mt-5 pt-4 border-t border-slate-100 dark:border-white/[0.07] flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                <span>Daily / Weekly / Monthly</span>
                <span aria-hidden="true">·</span>
                <span>Drag-and-drop rescheduling</span>
                <span aria-hidden="true">·</span>
                <span>Unified exam timeline</span>
              </div>
            </div>

            {/* Card 03 */}
            <div className="lg:col-span-4 os-card p-6">
              <div className="flex items-center justify-between">
                <span className="font-mono-tabular text-xs font-semibold text-violet-600 dark:text-violet-400">
                  03.
                </span>
                <div className="w-8 h-8 rounded-lg bg-indigo-500/12 text-indigo-600 dark:text-indigo-300 flex items-center justify-center">
                  <Timer className="w-4 h-4" />
                </div>
              </div>
              <h3 className="mt-3.5 font-display text-lg font-semibold text-slate-900 dark:text-white">
                Persistent Focus Timer
              </h3>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Pomodoro 25/5, 50/10, custom countdowns, and stopwatch modes that stay accurate across backgrounding and reloads.
              </p>
            </div>

            {/* Card 04 */}
            <div className="lg:col-span-4 os-card p-6">
              <div className="flex items-center justify-between">
                <span className="font-mono-tabular text-xs font-semibold text-violet-600 dark:text-violet-400">
                  04.
                </span>
                <div className="w-8 h-8 rounded-lg bg-emerald-500/12 text-emerald-600 dark:text-emerald-300 flex items-center justify-center">
                  <RefreshCw className="w-4 h-4" />
                </div>
              </div>
              <h3 className="mt-3.5 font-display text-lg font-semibold text-slate-900 dark:text-white">
                Spaced Revision Center
              </h3>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Automatically schedule 1, 3, 7, 15, and 30-day review cycles after finishing a chapter, prioritizing overdue topics.
              </p>
            </div>

            {/* Card 05 */}
            <div className="lg:col-span-4 os-card p-6">
              <div className="flex items-center justify-between">
                <span className="font-mono-tabular text-xs font-semibold text-violet-600 dark:text-violet-400">
                  05.
                </span>
                <div className="w-8 h-8 rounded-lg bg-amber-500/12 text-amber-600 dark:text-amber-300 flex items-center justify-center">
                  <BarChart3 className="w-4 h-4" />
                </div>
              </div>
              <h3 className="mt-3.5 font-display text-lg font-semibold text-slate-900 dark:text-white">
                Exam &amp; Weak Chapter Analytics
              </h3>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Record MCQ, CQ, and Model Test marks with Bangladesh HSC grading (A+ to F) and surface chapters needing focus.
              </p>
            </div>

            {/* Wide Card 06 */}
            <div className="lg:col-span-12 os-card p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-start gap-4">
                <div className="w-10 h-10 rounded-xl bg-sky-500/12 text-sky-600 dark:text-sky-300 flex items-center justify-center shrink-0">
                  <Smartphone className="w-5 h-5" />
                </div>
                <div>
                  <span className="font-mono-tabular text-xs font-semibold text-violet-600 dark:text-violet-400">
                    06.
                  </span>
                  <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                    Offline PWA, Android APK &amp; Optional Supabase Cloud Sync
                  </h3>
                  <p className="mt-1 text-sm text-slate-600 dark:text-slate-400 max-w-3xl">
                    Every feature runs locally inside your browser or Android phone without internet. Create a free student account only when you want cross-device cloud backup.
                  </p>
                </div>
              </div>
              <button
                onClick={handlePrimaryCta}
                className="os-btn-secondary px-4 py-2.5 text-xs whitespace-nowrap shrink-0 self-start md:self-center"
              >
                <span>Explore Workspace</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Syllabus Flexibility & Live NCTB Explorer Section */}
      <section id="syllabus" className="py-16 lg:py-24 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-5">
            <div className="group h-full min-h-[280px] rounded-2xl overflow-hidden border border-slate-200/90 dark:border-white/12 bg-gradient-to-br from-[#141827] via-[#1B2033] to-[#0B0D17] shadow-[0_20px_50px_-20px_rgba(15,23,42,0.4)]">
              <img
                src={notebookDetailImg}
                alt="Physics equations notebook and structured syllabus binder"
                className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.02]"
                referrerPolicy="no-referrer"
              />
            </div>
          </div>

          <div className="lg:col-span-7 flex flex-col justify-center">
            <p className="text-xs font-semibold text-violet-600 dark:text-violet-400 tracking-wide">
              NCTB Textbook Database · {HSC_SUBJECT_CATALOG.length} Subject Papers
            </p>
            <h2 className="mt-2 font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white" style={{ textWrap: 'balance' }}>
              Science, Humanities &amp; Business Studies — customizable to your exact board syllabus
            </h2>
            <p className="mt-4 text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
              Every 1st and 2nd paper comes pre-loaded with official NCTB textbook chapters, topics, and subtopics. Add or reorder chapters, switch between NCTB Full and Short syllabi, or import a JSON syllabus shared by your college or batch.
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

        {/* Interactive NCTB Syllabus Preview */}
        <div className="os-card p-6 sm:p-7">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-100 dark:border-white/[0.07]">
            <div>
              <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                Explore Included NCTB Chapters
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Select a stream and paper below to preview textbook chapters included out of the box.
              </p>
            </div>
            <div className="os-segmented self-start sm:self-auto">
              {(['Science', 'Business Studies', 'Humanities'] as AcademicGroup[]).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => handleSelectPreviewGroup(g)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-all ${
                    previewGroup === g
                      ? 'bg-white dark:bg-[#1B2033] text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {g}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-5 grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 max-h-72 overflow-y-auto pr-1 space-y-1.5">
              {previewSubjects.map((subj) => {
                const selected = activePreviewSubject?.code === subj.code;
                return (
                  <button
                    key={subj.code}
                    type="button"
                    onClick={() => setPreviewSubjectCode(subj.code)}
                    className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border text-left transition-all ${
                      selected
                        ? 'border-violet-500/60 bg-violet-500/10 text-slate-900 dark:text-white'
                        : 'border-transparent hover:bg-slate-100/70 dark:hover:bg-white/[0.04] text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <div className="min-w-0 flex items-center gap-2.5">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: subj.color }}
                        aria-hidden="true"
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold truncate">{subj.name}</div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {subj.code} · {subj.chapters.length} chapters
                        </div>
                      </div>
                    </div>
                    <ChevronRight className={`w-3.5 h-3.5 shrink-0 ${selected ? 'text-violet-500' : 'text-slate-400'}`} />
                  </button>
                );
              })}
            </div>

            <div className="lg:col-span-7 os-surface-subtle p-4 sm:p-5 flex flex-col justify-between">
              {activePreviewSubject && (
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200/70 dark:border-white/[0.07]">
                    <div>
                      <div className="font-display text-base font-semibold text-slate-900 dark:text-white">
                        {activePreviewSubject.name}
                      </div>
                      {activePreviewSubject.banglaName && (
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          {activePreviewSubject.banglaName}
                        </div>
                      )}
                    </div>
                    <span className="font-mono-tabular text-xs font-semibold text-violet-600 dark:text-violet-400">
                      {activePreviewSubject.chapters.length} Chapters
                    </span>
                  </div>
                  <div className="mt-3 max-h-52 overflow-y-auto pr-1 divide-y divide-slate-200/60 dark:divide-white/[0.05]">
                    {activePreviewSubject.chapters.map((ch) => (
                      <div key={ch.stableKey ?? ch.number} className="py-2 flex items-start justify-between gap-3 text-xs">
                        <div className="min-w-0">
                          <span className="font-mono-tabular font-semibold text-slate-500 dark:text-slate-400 mr-2">
                            {String(ch.number).padStart(2, '0')}.
                          </span>
                          <span className="font-medium text-slate-800 dark:text-slate-100">
                            {ch.title}
                          </span>
                          {ch.banglaTitle && (
                            <span className="block sm:inline sm:ml-2 text-slate-500 dark:text-slate-400">
                              {ch.banglaTitle}
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400 shrink-0 font-mono-tabular">
                          {ch.topics.length} topics
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Android & Offline */}
      <section id="android-offline" className="border-t border-slate-200/85 dark:border-white/[0.07] bg-white/60 dark:bg-[#101423] py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="os-card os-hero-glow p-7 sm:p-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-8">
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-sky-600 dark:text-sky-400">
                <Smartphone className="w-4 h-4" />
                <span>PWA + Capacitor Android Ready</span>
              </div>
              <h2 className="mt-2 font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
                Study anywhere, even with mobile data turned off
              </h2>
              <p className="mt-2.5 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                All notes, timers, syllabus progress, and exam logs live inside your device&apos;s IndexedDB database. Install it directly from your browser or run the included Capacitor Android build.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <PWAInstallButton variant="primary" />
              <button
                onClick={handlePrimaryCta}
                className="os-btn-primary px-6 py-3.5 text-sm font-semibold whitespace-nowrap shrink-0"
              >
                <span>Start Tracking Your HSC Preparation</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-200/85 dark:border-white/[0.07] py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
          <span>HSC Study OS · Plan smarter. Study consistently. Achieve your goal.</span>
          <div className="flex flex-wrap items-center gap-6">
            <a
              href="mailto:risatadnan5@gmail.com?subject=HSC%20Study%20OS%20-%20Suggestions%20%26%20Bug%20Report"
              className="hover:text-slate-900 dark:hover:text-white transition-colors"
            >
              Email Creator
            </a>
            <a
              href="https://www.facebook.com/risatadnan24/"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-slate-900 dark:hover:text-white transition-colors"
            >
              Creator Profile (Facebook)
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
