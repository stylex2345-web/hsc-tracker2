import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check, Bell, Sparkles, UserCheck } from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  AcademicGroup,
  EducationBoard,
  SyllabusVersion,
  ThemePreference,
  UserProfile,
} from '../types';
import {
  HSC_SUBJECT_CATALOG,
  buildSubjectsAndChaptersForCodes,
  getCatalogForGroup,
  getDefaultOptionalCodeForGroup,
  getDefaultSubjectCodesForGroup,
} from '../data/syllabusData';
import { createDefaultProfile } from '../db/database';
import { requestNotificationPermission } from '../services/notificationsService';
import { TopCornerMenus } from '../components/TopCornerMenus';
import { CreatorProfileCard } from '../components/CreatorProfileCard';

const BOARDS: EducationBoard[] = [
  'Dhaka',
  'Chattogram',
  'Cumilla',
  'Rajshahi',
  'Jashore',
  'Barishal',
  'Sylhet',
  'Dinajpur',
  'Mymensingh',
  'Madrasah',
  'Technical',
  'Other',
];

const YEARS = ['HSC 2026', 'HSC 2027', 'HSC 2028', 'HSC 2029', 'Custom'];

export const OnboardingPage: React.FC = () => {
  const { profile, completeOnboarding, updateProfile } = useApp();
  const navigate = useNavigate();

  const initial = useMemo(() => profile ?? createDefaultProfile(), [profile]);

  const [step, setStep] = useState(1);
  const [name, setName] = useState(initial.name === 'Student' ? '' : initial.name);
  const [academicYear, setAcademicYear] = useState(initial.academicYear);
  const [customYear, setCustomYear] = useState('');
  const [board, setBoard] = useState<EducationBoard>(initial.board);
  const [group, setGroup] = useState<AcademicGroup>(initial.group);
  const [selectedCodes, setSelectedCodes] = useState<string[]>(initial.selectedSubjectIds);
  const [optionalCode, setOptionalCode] = useState<string>(initial.optionalSubjectId);
  const [syllabusVersion, setSyllabusVersion] = useState<SyllabusVersion>(
    initial.syllabusVersion === 'nctb-short' ? 'nctb-short' : 'nctb-full'
  );
  const [dailyGoalMinutes, setDailyGoalMinutes] = useState<number>(initial.dailyGoalMinutes);
  const [preferredSchedule, setPreferredSchedule] = useState<UserProfile['preferredSchedule']>(
    initial.preferredSchedule
  );
  const [preferredStudySlot, setPreferredStudySlot] = useState(initial.preferredStudySlot);
  const [examDate, setExamDate] = useState(initial.examDate);
  const [theme, setTheme] = useState<ThemePreference>(initial.theme);
  const [notificationsEnabled, setNotificationsEnabled] = useState(initial.notificationsEnabled);
  const [withDemoData, setWithDemoData] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleGroupChange = (nextGroup: AcademicGroup) => {
    setGroup(nextGroup);
    const defaults = getDefaultSubjectCodesForGroup(nextGroup);
    setSelectedCodes(defaults);
    setOptionalCode(getDefaultOptionalCodeForGroup(nextGroup));
  };

  const toggleSubjectCode = (code: string) => {
    setSelectedCodes((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]
    );
  };

  const handleThemeSelect = (t: ThemePreference) => {
    setTheme(t);
    if (profile) {
      updateProfile({ ...profile, theme: t });
    }
  };

  const handleEnableNotifications = async (enable: boolean) => {
    if (enable) {
      await requestNotificationPermission();
    }
    setNotificationsEnabled(enable);
  };

  const handleFinish = async () => {
    setIsSubmitting(true);
    const finalYear = academicYear === 'Custom' ? customYear.trim() || 'HSC Custom' : academicYear;
    const finalCodes = selectedCodes.length > 0 ? selectedCodes : getDefaultSubjectCodesForGroup(group);

    const nextProfile: UserProfile = {
      ...initial,
      name: name.trim() || 'Student',
      academicYear: finalYear,
      board,
      group,
      selectedSubjectIds: finalCodes,
      optionalSubjectId: optionalCode,
      syllabusVersion,
      dailyGoalMinutes,
      preferredSchedule,
      preferredStudySlot,
      examDate,
      theme,
      notificationsEnabled,
      notificationPrefs: {
        ...initial.notificationPrefs,
        dailyStudyTime: preferredStudySlot,
      },
      onboardingCompleted: true,
    };

    const { subjects, chapters } = buildSubjectsAndChaptersForCodes(
      finalCodes,
      optionalCode,
      syllabusVersion
    );
    await completeOnboarding(nextProfile, subjects, chapters, withDemoData);
    setIsSubmitting(false);
    navigate('/dashboard', { replace: true });
  };

  const availableSubjects = useMemo(() => {
    return getCatalogForGroup(group);
  }, [group]);

  const optionalCandidates = useMemo(() => {
    return HSC_SUBJECT_CATALOG.filter(
      (s) => selectedCodes.includes(s.code) && s.category !== 'Compulsory'
    );
  }, [selectedCodes]);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0B0D17] text-slate-900 dark:text-[#F8FAFC] flex flex-col justify-center px-4 py-8">
      <div className="max-w-2xl w-full mx-auto">
        {/* Progress Header */}
        <div className="flex items-center justify-between gap-3 mb-4 text-xs text-slate-500 dark:text-slate-400">
          <div>
            <span className="font-display font-semibold text-sm text-slate-900 dark:text-white">
              HSC Study OS Setup
            </span>
            <span className="ml-2.5 font-mono-tabular">Step {step} of 10</span>
          </div>
          <TopCornerMenus variant="landing" />
        </div>
        <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden mb-6">
          <div
            className="h-full bg-gradient-to-r from-violet-500 via-indigo-500 to-sky-400 transition-all duration-300"
            style={{ width: `${(step / 10) * 100}%` }}
          />
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#141827] p-6 sm:p-8">
          {step === 1 && (
            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
                Welcome to HSC Study OS
              </h1>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
                Let&apos;s tailor your syllabus, daily study target, and exam countdown in under a minute. Everything stays private on your device — no account needed.
              </p>
              <label className="block mt-6">
                <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  What should we call you? (Optional)
                </span>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Tanvir, Rafi, Nusrat"
                  className="mt-2 w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#1B2033] px-4 py-3 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-violet-500"
                />
              </label>
              <div className="mt-5 p-3.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#1B2033] flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs text-slate-600 dark:text-slate-300">
                  Want to create a cloud account or restore an existing backup?
                </div>
                <Link
                  to="/account"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-violet-600/15 text-violet-700 dark:text-violet-300 text-xs font-medium hover:bg-violet-600/25 transition-colors whitespace-nowrap"
                >
                  <UserCheck className="w-3.5 h-3.5" />
                  <span>Create Account / Sign In</span>
                </Link>
              </div>
            </div>
          )}

          {step === 2 && (
            <div>
              <h2 className="font-display text-xl sm:text-2xl font-bold">Select your academic year</h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                You can update this anytime in Settings.
              </p>
              <div className="mt-5 grid grid-cols-2 sm:grid-cols-3 gap-3">
                {YEARS.map((y) => (
                  <button
                    key={y}
                    type="button"
                    onClick={() => setAcademicYear(y)}
                    className={`p-4 rounded-xl border text-left text-sm font-medium transition-colors ${
                      academicYear === y
                        ? 'border-violet-500 bg-violet-500/12 text-violet-700 dark:text-violet-300'
                        : 'border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#1B2033] text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {y === 'Custom' ? 'Other / Custom' : y}
                  </button>
                ))}
              </div>
              {academicYear === 'Custom' && (
                <input
                  type="text"
                  value={customYear}
                  onChange={(e) => setCustomYear(e.target.value)}
                  placeholder="Enter custom batch or year (e.g., HSC 2030)"
                  className="mt-4 w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#1B2033] px-4 py-3 text-sm"
                />
              )}
            </div>
          )}

          {step === 3 && (
            <div>
              <h2 className="font-display text-xl sm:text-2xl font-bold">Select your education board</h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                Choose your Bangladesh Education Board.
              </p>
              <div className="mt-5 grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {BOARDS.map((b) => (
                  <button
                    key={b}
                    type="button"
                    onClick={() => setBoard(b)}
                    className={`px-3.5 py-3 rounded-xl border text-left text-sm font-medium transition-colors ${
                      board === b
                        ? 'border-violet-500 bg-violet-500/12 text-violet-700 dark:text-violet-300'
                        : 'border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#1B2033] text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {b}
                  </button>
                ))}
              </div>
            </div>
          )}

          {step === 4 && (
            <div>
              <h2 className="font-display text-xl sm:text-2xl font-bold">Select your academic group</h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                This prepares your relevant subject catalog.
              </p>
              <div className="mt-5 grid grid-cols-1 gap-3">
                {(
                  [
                    { id: 'Science', desc: 'Physics, Chemistry, Biology, Higher Mathematics + Compulsory' },
                    { id: 'Humanities', desc: 'Economics, Civics, History, Sociology, Logic, Geography & more + Compulsory' },
                    { id: 'Business Studies', desc: 'Accounting, Finance, Business Org & Management, Production & Marketing + Compulsory' },
                  ] as const
                ).map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => handleGroupChange(g.id)}
                    className={`p-4 rounded-xl border text-left transition-colors ${
                      group === g.id
                        ? 'border-violet-500 bg-violet-500/12'
                        : 'border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#1B2033]'
                    }`}
                  >
                    <div className="font-semibold text-sm text-slate-900 dark:text-white">{g.id}</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">{g.desc}</div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {step === 5 && (
            <div>
              <h2 className="font-display text-xl sm:text-2xl font-bold">Confirm your subjects & syllabus</h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                Choose your syllabus version and customize compulsory, group, or optional subjects.
              </p>

              <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setSyllabusVersion('nctb-full')}
                  className={`p-3 rounded-xl border text-left transition-colors ${
                    syllabusVersion === 'nctb-full'
                      ? 'border-violet-500 bg-violet-500/12 text-slate-900 dark:text-white'
                      : 'border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#1B2033] text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <div className="text-xs font-semibold">NCTB Full Syllabus</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    All textbook chapters in official sequence
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setSyllabusVersion('nctb-short')}
                  className={`p-3 rounded-xl border text-left transition-colors ${
                    syllabusVersion === 'nctb-short'
                      ? 'border-violet-500 bg-violet-500/12 text-slate-900 dark:text-white'
                      : 'border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#1B2033] text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <div className="text-xs font-semibold">NCTB Short / Priority Chapters</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Focuses on core board-shortlisted chapters first
                  </div>
                </button>
              </div>

              <div className="mt-4 max-h-80 overflow-y-auto pr-1 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {availableSubjects.map((s) => {
                  const active = selectedCodes.includes(s.code);
                  const chCount =
                    syllabusVersion === 'nctb-short' && s.chapters.some((c) => c.isShortSyllabus)
                      ? s.chapters.filter((c) => c.isShortSyllabus).length
                      : s.chapters.length;
                  return (
                    <button
                      key={s.code}
                      type="button"
                      onClick={() => toggleSubjectCode(s.code)}
                      className={`flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl border text-left text-xs sm:text-sm transition-colors ${
                        active
                          ? 'border-violet-500 bg-violet-500/12 text-slate-900 dark:text-white'
                          : 'border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#1B2033] text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="truncate font-medium">{s.name}</div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                          {s.verificationStatus === 'unverified'
                            ? 'UNVERIFIED · Add chapters manually'
                            : `${chCount} chapters${s.verificationStatus === 'partial' ? ' · Edition note' : ''}`}
                        </div>
                      </div>
                      {active && <Check className="w-4 h-4 text-violet-500 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {step === 6 && (
            <div>
              <h2 className="font-display text-xl sm:text-2xl font-bold">Select your optional (4th) subject</h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                Mark which group subject is your optional 4th subject.
              </p>
              <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-72 overflow-y-auto">
                {optionalCandidates.map((s) => (
                  <button
                    key={s.code}
                    type="button"
                    onClick={() => setOptionalCode(s.code)}
                    className={`px-3.5 py-3 rounded-xl border text-left text-sm transition-colors ${
                      optionalCode === s.code
                        ? 'border-violet-500 bg-violet-500/12 text-violet-700 dark:text-violet-300 font-medium'
                        : 'border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#1B2033] text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {s.name}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setOptionalCode('')}
                  className={`px-3.5 py-3 rounded-xl border text-left text-sm transition-colors ${
                    optionalCode === ''
                      ? 'border-violet-500 bg-violet-500/12 text-violet-700 dark:text-violet-300 font-medium'
                      : 'border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#1B2033] text-slate-700 dark:text-slate-300'
                  }`}
                >
                  Decide later
                </button>
              </div>
            </div>
          )}

          {step === 7 && (
            <div>
              <h2 className="font-display text-xl sm:text-2xl font-bold">Set your daily study goal</h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                Choose a sustainable daily target outside college/coaching hours.
              </p>
              <div className="mt-6 text-center">
                <span className="font-mono-tabular text-4xl font-bold text-violet-600 dark:text-violet-400">
                  {(dailyGoalMinutes / 60).toFixed(1)} hrs
                </span>
                <span className="block text-xs text-slate-500 dark:text-slate-400 mt-1">
                  ({dailyGoalMinutes} minutes per day)
                </span>
              </div>
              <input
                type="range"
                min={60}
                max={600}
                step={30}
                value={dailyGoalMinutes}
                onChange={(e) => setDailyGoalMinutes(Number(e.target.value))}
                className="mt-6 w-full accent-violet-600"
              />
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                {[120, 180, 240, 300, 360].map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setDailyGoalMinutes(m)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium border ${
                      dailyGoalMinutes === m
                        ? 'border-violet-500 bg-violet-500/15 text-violet-600 dark:text-violet-300'
                        : 'border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {m / 60}h / day
                  </button>
                ))}
              </div>
            </div>
          )}

          {step === 8 && (
            <div>
              <h2 className="font-display text-xl sm:text-2xl font-bold">Preferred study schedule</h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                When do you usually do your deepest study?
              </p>
              <div className="mt-5 grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {(['Morning', 'Afternoon', 'Evening', 'Night Owl', 'Flexible'] as const).map((slot) => (
                  <button
                    key={slot}
                    type="button"
                    onClick={() => setPreferredSchedule(slot)}
                    className={`p-3.5 rounded-xl border text-sm font-medium transition-colors ${
                      preferredSchedule === slot
                        ? 'border-violet-500 bg-violet-500/12 text-violet-700 dark:text-violet-300'
                        : 'border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#1B2033] text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {slot}
                  </button>
                ))}
              </div>
              <label className="block mt-5">
                <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  Preferred daily reminder time
                </span>
                <input
                  type="time"
                  value={preferredStudySlot}
                  onChange={(e) => setPreferredStudySlot(e.target.value)}
                  className="mt-2 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#1B2033] px-4 py-2.5 text-sm"
                />
              </label>
            </div>
          )}

          {step === 9 && (
            <div>
              <h2 className="font-display text-xl sm:text-2xl font-bold">Set your HSC exam countdown date</h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                Pick your estimated or official HSC final exam start date.
              </p>
              <input
                type="date"
                value={examDate}
                onChange={(e) => setExamDate(e.target.value)}
                className="mt-5 w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#1B2033] px-4 py-3 text-sm"
              />
            </div>
          )}

          {step === 10 && (
            <div>
              <h2 className="font-display text-xl sm:text-2xl font-bold">Theme, reminders & starting workspace</h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                Final preferences — you can change every single option later in Settings.
              </p>

              <div className="mt-5">
                <span className="text-xs font-medium text-slate-600 dark:text-slate-300">Theme</span>
                <div className="mt-2 grid grid-cols-3 gap-2.5">
                  {(['dark', 'light', 'system'] as ThemePreference[]).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => handleThemeSelect(t)}
                      className={`py-2.5 rounded-xl border text-sm font-medium capitalize transition-colors ${
                        theme === t
                          ? 'border-violet-500 bg-violet-500/12 text-violet-700 dark:text-violet-300'
                          : 'border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#1B2033]'
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-5 flex items-center justify-between gap-4 p-4 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#1B2033]">
                <div className="flex items-start gap-3">
                  <Bell className="w-4 h-4 text-violet-500 mt-0.5 shrink-0" />
                  <div>
                    <div className="text-sm font-medium">Study & revision reminders</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      Uses local device notifications when permitted.
                    </div>
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={notificationsEnabled}
                  onChange={(e) => handleEnableNotifications(e.target.checked)}
                  className="w-5 h-5 accent-violet-600"
                />
              </div>

              <div className="mt-4 flex items-center justify-between gap-4 p-4 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#1B2033]">
                <div className="flex items-start gap-3">
                  <Sparkles className="w-4 h-4 text-amber-500 mt-0.5 shrink-0" />
                  <div>
                    <div className="text-sm font-medium">Load sample demonstration data (optional)</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      Adds clearly labeled sample sessions & test records so you can preview charts right away. Leave unchecked for a clean 0% start.
                    </div>
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={withDemoData}
                  onChange={(e) => setWithDemoData(e.target.checked)}
                  className="w-5 h-5 accent-violet-600"
                />
              </div>
            </div>
          )}

          {/* Footer Controls */}
          <div className="mt-8 pt-5 border-t border-slate-200 dark:border-white/8 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => (step > 1 ? setStep(step - 1) : navigate('/'))}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>{step === 1 ? 'Back' : 'Previous'}</span>
            </button>

            {step < 10 ? (
              <button
                type="button"
                onClick={() => setStep(step + 1)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-medium transition-colors"
              >
                <span>Continue</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                disabled={isSubmitting}
                onClick={handleFinish}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 disabled:opacity-60 text-white text-sm font-semibold transition-colors"
              >
                <span>{isSubmitting ? 'Preparing Workspace...' : 'Launch HSC Study OS'}</span>
                <Check className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        <CreatorProfileCard variant="compact" className="mt-5" />
      </div>
    </div>
  );
};
