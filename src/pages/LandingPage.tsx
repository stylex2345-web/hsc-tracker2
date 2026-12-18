import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BarChart3,
  BookOpenCheck,
  CalendarClock,
  ChevronRight,
  RefreshCw,
  UserPlus,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { PWAInstallButton } from '../components/PWAInstallButton';
import { TopCornerMenus } from '../components/TopCornerMenus';
import { VisitorCounterStrip } from '../components/VisitorCounterStrip';
import { HSC_SUBJECT_CATALOG, getCatalogForGroup } from '../data/syllabusData';
import { AcademicGroup } from '../types';
import heroDeskImg from '../assets/images/hsc_hero_desk_1796111614566.jpg';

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
      {/* Clean 3-zone Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200/85 dark:border-white/[0.07] bg-white/85 dark:bg-[#0B0D17]/85 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          <Link
            to="/"
            className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0"
          >
            HSC Study OS
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-300">
            <a href="#features" className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Features
            </a>
            <a href="#syllabus" className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Syllabus
            </a>
            <Link to="/about" className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              About
            </Link>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <TopCornerMenus variant="landing" />
            <button
              onClick={handlePrimaryCta}
              className="os-btn-primary px-4 py-2 text-xs sm:text-sm whitespace-nowrap shrink-0"
            >
              {profile?.onboardingCompleted ? 'Open Dashboard' : 'Get Started'}
            </button>
          </div>
        </div>
      </header>

      {/* Calm, Focused Hero */}
      <section className="os-hero-glow relative overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-14 lg:pt-16 lg:pb-20 space-y-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-xs font-semibold text-violet-600 dark:text-violet-400 tracking-wide">
                Bangladesh HSC Study Workspace · Offline &amp; Android Ready
              </p>
              <h1
                className="mt-3 font-display font-bold tracking-tight text-slate-900 dark:text-white leading-[1.08]"
                style={{ fontSize: 'clamp(2.2rem, 4vw, 3.4rem)', textWrap: 'balance' }}
              >
                Plan smarter. Study consistently. Achieve your goal.
              </h1>
              <p className="mt-4 text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
                Track NCTB chapters, daily focus sessions, spaced revisions, and board exam scores in one calm, offline-ready workspace.
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-3">
                <button
                  onClick={handlePrimaryCta}
                  className="os-btn-primary px-6 py-3.5 text-sm font-semibold whitespace-nowrap"
                >
                  <span>{profile?.onboardingCompleted ? 'Open My Workspace' : 'Start Studying Free'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <Link
                  to="/account"
                  className="os-btn-secondary px-5 py-3.5 text-sm whitespace-nowrap"
                >
                  <UserPlus className="w-4 h-4 text-violet-500" />
                  <span>{authUser ? 'Account & Sync' : 'Sign In / Sync'}</span>
                </Link>
                <PWAInstallButton variant="primary" />
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="relative h-[280px] sm:h-[340px] lg:h-[400px] rounded-2xl overflow-hidden border border-slate-200/90 dark:border-white/12 bg-gradient-to-br from-[#141827] via-[#1B2033] to-[#0B0D17] shadow-[0_24px_60px_-20px_rgba(15,23,42,0.4)]">
                <img
                  src={heroDeskImg}
                  alt="Minimalist HSC study workspace with textbooks and analytics"
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#0B0D17]/85 via-[#0B0D17]/35 to-transparent"
                />
                <div className="absolute bottom-4 left-5 right-5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-200">
                  <span className="font-medium">No login required · 100% offline storage</span>
                  <span className="font-mono-tabular text-sky-300">Web &amp; Android</span>
                </div>
              </div>
            </div>
          </div>

          <VisitorCounterStrip variant="landing" />
        </div>
      </section>

      {/* Simple 4-Card Core Features Grid */}
      <section id="features" className="border-t border-slate-200/85 dark:border-white/[0.07] bg-white/60 dark:bg-[#101423] py-14 lg:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              Everything you need, nothing in the way
            </h2>
            <p className="mt-2.5 text-sm sm:text-base text-slate-600 dark:text-slate-400">
              Built for Science, Humanities, and Business Studies students preparing for HSC Board exams.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="os-card p-6 flex items-start gap-4">
              <div className="w-10 h-10 rounded-xl bg-violet-500/12 text-violet-600 dark:text-violet-300 flex items-center justify-center shrink-0">
                <BookOpenCheck className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                  NCTB Chapter &amp; Stage Tracker
                </h3>
                <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  Track reading, notes, MCQ, CQ, and tests per chapter across {HSC_SUBJECT_CATALOG.length} pre-loaded NCTB papers or custom subjects.
                </p>
              </div>
            </div>

            <div className="os-card p-6 flex items-start gap-4">
              <div className="w-10 h-10 rounded-xl bg-sky-500/12 text-sky-600 dark:text-sky-300 flex items-center justify-center shrink-0">
                <CalendarClock className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                  Daily Planner &amp; Focus Timer
                </h3>
                <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  Plan study blocks and run background-safe Pomodoro or custom timers that log directly to your daily streak.
                </p>
              </div>
            </div>

            <div className="os-card p-6 flex items-start gap-4">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-300 flex items-center justify-center shrink-0">
                <RefreshCw className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                  Smart Spaced Revisions
                </h3>
                <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  Automatically schedules 1, 3, 7, 15, and 30-day review reminders whenever you complete a chapter.
                </p>
              </div>
            </div>

            <div className="os-card p-6 flex items-start gap-4">
              <div className="w-10 h-10 rounded-xl bg-amber-500/12 text-amber-600 dark:text-amber-300 flex items-center justify-center shrink-0">
                <BarChart3 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                  Exam Countdown &amp; PDF Reports
                </h3>
                <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  Track board exam milestones, spot weak chapters early, and export clean offline PDF study reports anytime.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Interactive NCTB Syllabus Explorer */}
      <section id="syllabus" className="py-14 lg:py-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="os-card p-6 sm:p-7">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-100 dark:border-white/[0.07]">
            <div>
              <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-white">
                Preview Included NCTB Syllabus
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Pick your HSC group to browse pre-loaded 1st &amp; 2nd paper chapters.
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

            <div className="lg:col-span-7 os-surface-subtle p-4 sm:p-5">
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
                  <div className="mt-3 max-h-56 overflow-y-auto pr-1 divide-y divide-slate-200/60 dark:divide-white/[0.05]">
                    {activePreviewSubject.chapters.map((ch) => (
                      <div key={ch.stableKey ?? ch.number} className="py-2 flex items-start justify-between gap-3 text-xs">
                        <div className="min-w-0">
                          <span className="font-mono-tabular font-semibold text-slate-500 dark:text-slate-400 mr-2">
                            {String(ch.number).padStart(2, '0')}.
                          </span>
                          <span className="font-medium text-slate-800 dark:text-slate-100">
                            {ch.title}
                          </span>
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

      {/* Quiet Footer */}
      <footer className="border-t border-slate-200/85 dark:border-white/[0.07] py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
          <span>HSC Study OS · Plan smarter. Study consistently. Achieve your goal.</span>
          <div className="flex flex-wrap items-center gap-6">
            <a
              href="mailto:risatadnan5@gmail.com?subject=HSC%20Study%20OS%20-%20Suggestions%20%26%20Bug%20Report"
              className="hover:text-slate-900 dark:hover:text-white transition-colors"
            >
              Feedback / Email
            </a>
            <a
              href="https://www.facebook.com/risatadnan24/"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-slate-900 dark:hover:text-white transition-colors"
            >
              Facebook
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
