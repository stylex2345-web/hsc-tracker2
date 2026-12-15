import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Flag,
  GraduationCap,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { BoardExamMilestone, ExamRecord, UserProfile } from '../types';
import { addDaysLocal, formatLocalDate } from '../db/database';

interface ExamCountdownMilestoneWidgetProps {
  profile: UserProfile | null;
  overallProgress: number;
  remainingChapters: number;
  exams: ExamRecord[];
  onUpdateProfile: (next: UserProfile) => Promise<void>;
  onOpenExamTracker: () => void;
  onNotify: (title: string, description?: string) => void;
}

const DEFAULT_BOARD_MILESTONES: BoardExamMilestone[] = [
  {
    id: 'hsc-ms-syllabus',
    title: 'Complete First-Pass Syllabus Coverage',
    subtitle: 'Finish reading, notes & core chapter exercises across subjects',
    targetDaysBefore: 90,
    completed: false,
  },
  {
    id: 'hsc-ms-board-qb',
    title: 'Solve Board Question Bank (2019–2025)',
    subtitle: 'Practice CQ & MCQ papers across all selected board papers',
    targetDaysBefore: 60,
    completed: false,
  },
  {
    id: 'hsc-ms-model-tests',
    title: 'Complete Timed Full-Length Model Tests',
    subtitle: 'Simulate 3-hour board exam conditions & review weak topics',
    targetDaysBefore: 30,
    completed: false,
  },
  {
    id: 'hsc-ms-final-rev',
    title: 'Final Formula, Practical & Viva Revision',
    subtitle: 'Lock in derivations, lab notebooks & rapid revision sheets',
    targetDaysBefore: 14,
    completed: false,
  },
  {
    id: 'hsc-ms-admit-kit',
    title: 'Admit Card, Registration & Exam Kit Ready',
    subtitle: 'Verify board center, calculator, pens & schedule checklist',
    targetDaysBefore: 5,
    completed: false,
  },
];

interface CountdownBreakdown {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  isPastOrToday: boolean;
}

function computeCountdown(examDateStr: string, nowMs: number): CountdownBreakdown {
  const target = new Date(`${examDateStr}T10:00:00`);
  if (Number.isNaN(target.getTime())) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, isPastOrToday: true };
  }
  const diffMs = target.getTime() - nowMs;
  if (diffMs <= 0) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, isPastOrToday: true };
  }
  const totalSeconds = Math.floor(diffMs / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return { days, hours, minutes, seconds, isPastOrToday: false };
}

function padTwo(val: number): string {
  return String(val).padStart(2, '0');
}

function formatShortDate(dateStr: string): string {
  const dt = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(dt.getTime())) return dateStr;
  return dt.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export const ExamCountdownMilestoneWidget: React.FC<ExamCountdownMilestoneWidgetProps> = ({
  profile,
  overallProgress,
  remainingChapters,
  exams,
  onUpdateProfile,
  onOpenExamTracker,
  onNotify,
}) => {
  const fallbackDate = useMemo(() => {
    const dt = new Date();
    dt.setMonth(dt.getMonth() + 6);
    return formatLocalDate(dt);
  }, []);

  const examDate = profile?.examDate && /^\d{4}-\d{2}-\d{2}$/.test(profile.examDate)
    ? profile.examDate
    : fallbackDate;

  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [editingDate, setEditingDate] = useState(false);
  const [draftExamDate, setDraftExamDate] = useState(examDate);
  const [addingMilestone, setAddingMilestone] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newDaysBefore, setNewDaysBefore] = useState(21);

  useEffect(() => {
    setDraftExamDate(examDate);
  }, [examDate]);

  useEffect(() => {
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const countdown = useMemo(() => computeCountdown(examDate, nowMs), [examDate, nowMs]);
  const todayStr = formatLocalDate(new Date(nowMs));

  const milestones = useMemo<BoardExamMilestone[]>(() => {
    if (profile?.boardMilestones && profile.boardMilestones.length > 0) {
      return profile.boardMilestones;
    }
    return DEFAULT_BOARD_MILESTONES;
  }, [profile?.boardMilestones]);

  const completedCount = useMemo(
    () => milestones.filter((m) => m.completed).length,
    [milestones]
  );
  const milestonePercent = milestones.length > 0
    ? Math.round((completedCount / milestones.length) * 100)
    : 0;

  const completedModelTests = useMemo(
    () =>
      exams.filter(
        (e) =>
          e.isCompleted &&
          (e.examType === 'Model Test' || e.examType === 'Full Test' || e.examType === 'Mock Exam')
      ).length,
    [exams]
  );

  const prepPhase = useMemo(() => {
    if (countdown.isPastOrToday) {
      return {
        label: 'Exam Window Active',
        toneClass: 'text-emerald-600 dark:text-emerald-400',
      };
    }
    if (countdown.days <= 30) {
      return {
        label: 'Final Board Sprint',
        toneClass: 'text-rose-600 dark:text-rose-400',
      };
    }
    if (countdown.days <= 60) {
      return {
        label: 'Model Test Phase',
        toneClass: 'text-amber-600 dark:text-amber-400',
      };
    }
    if (countdown.days <= 120) {
      return {
        label: 'Intensive Prep Phase',
        toneClass: 'text-sky-600 dark:text-sky-400',
      };
    }
    return {
      label: 'Syllabus Foundation Phase',
      toneClass: 'text-violet-600 dark:text-violet-300',
    };
  }, [countdown.days, countdown.isPastOrToday]);

  const paceText = useMemo(() => {
    if (remainingChapters === 0) {
      return 'All syllabus chapters complete · Focus on timed mock papers';
    }
    if (countdown.isPastOrToday || countdown.days <= 0) {
      return `${remainingChapters} chapters remaining · Prioritize high-yield revision`;
    }
    const weeksLeft = Math.max(1, countdown.days / 7);
    const chaptersPerWeek = (remainingChapters / weeksLeft).toFixed(1);
    return `Target pace: ~${chaptersPerWeek} chapters/week to finish ${remainingChapters} remaining`;
  }, [remainingChapters, countdown.days, countdown.isPastOrToday]);

  const handleSaveExamDate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !/^\d{4}-\d{2}-\d{2}$/.test(draftExamDate)) return;
    await onUpdateProfile({
      ...profile,
      examDate: draftExamDate,
      updatedAt: new Date().toISOString(),
    });
    setEditingDate(false);
    onNotify('HSC Exam Date Updated', `Target countdown set to ${formatShortDate(draftExamDate)}.`);
  };

  const handleToggleMilestone = async (milestoneId: string) => {
    if (!profile) return;
    const base = profile.boardMilestones && profile.boardMilestones.length > 0
      ? profile.boardMilestones
      : DEFAULT_BOARD_MILESTONES;
    const next = base.map((m) =>
      m.id === milestoneId ? { ...m, completed: !m.completed } : m
    );
    await onUpdateProfile({
      ...profile,
      boardMilestones: next,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleAddMilestone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !newTitle.trim()) return;
    const base = profile.boardMilestones && profile.boardMilestones.length > 0
      ? profile.boardMilestones
      : DEFAULT_BOARD_MILESTONES;
    const safeDays = Math.max(0, Math.min(730, Math.round(Number(newDaysBefore) || 0)));
    const nextItem: BoardExamMilestone = {
      id: `hsc-ms-custom-${Date.now()}`,
      title: newTitle.trim(),
      subtitle: safeDays > 0 ? `Target: ${safeDays} days before board exam` : 'Target: Exam day',
      targetDaysBefore: safeDays,
      completed: false,
      isCustom: true,
    };
    const next = [...base, nextItem].sort((a, b) => b.targetDaysBefore - a.targetDaysBefore);
    await onUpdateProfile({
      ...profile,
      boardMilestones: next,
      updatedAt: new Date().toISOString(),
    });
    setNewTitle('');
    setNewDaysBefore(21);
    setAddingMilestone(false);
    onNotify('Board Milestone Added', nextItem.title);
  };

  const handleDeleteMilestone = async (milestoneId: string) => {
    if (!profile) return;
    const base = profile.boardMilestones && profile.boardMilestones.length > 0
      ? profile.boardMilestones
      : DEFAULT_BOARD_MILESTONES;
    const next = base.filter((m) => m.id !== milestoneId);
    await onUpdateProfile({
      ...profile,
      boardMilestones: next,
      updatedAt: new Date().toISOString(),
    });
  };

  return (
    <section
      id="hsc-exam-countdown"
      aria-label="HSC Exam Countdown Timer and Board Exam Milestone Tracker"
      className="os-card relative overflow-hidden p-5 sm:p-6"
    >
      {/* Subtle sky-to-violet atmospheric accent */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-90 dark:opacity-100"
        style={{
          backgroundImage:
            'radial-gradient(48% 85% at 8% 15%, rgba(56, 189, 248, 0.11) 0%, transparent 72%), radial-gradient(45% 80% at 92% 85%, rgba(99, 102, 241, 0.09) 0%, transparent 72%)',
        }}
      />

      <div className="relative grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        {/* Left: Prominent Live HSC Exam Countdown Timer */}
        <div className="xl:col-span-5 flex flex-col justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-11 h-11 rounded-xl bg-sky-500/12 border border-sky-500/25 flex items-center justify-center shrink-0">
                  <GraduationCap className="w-5 h-5 text-sky-500 dark:text-sky-400" />
                </div>
                <div className="min-w-0">
                  <h2 className="font-display text-base sm:text-lg font-semibold text-slate-900 dark:text-white leading-tight">
                    HSC Exam Countdown
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    {profile?.board ?? 'Dhaka'} Board · {profile?.academicYear ?? 'HSC 2027'} ·{' '}
                    <span className={`font-semibold ${prepPhase.toneClass}`}>{prepPhase.label}</span>
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setEditingDate((v) => !v)}
                className="os-btn-secondary min-h-[36px] px-3 py-1.5 text-xs whitespace-nowrap shrink-0"
              >
                <Pencil className="w-3.5 h-3.5 text-sky-500" />
                <span>{editingDate ? 'Close' : 'Set Date'}</span>
              </button>
            </div>

            {editingDate && (
              <form
                onSubmit={handleSaveExamDate}
                className="os-surface-subtle mt-3 p-3 flex flex-wrap items-center gap-2"
              >
                <label className="text-xs font-medium text-slate-600 dark:text-slate-300 shrink-0">
                  Board Exam Start:
                </label>
                <input
                  type="date"
                  value={draftExamDate}
                  onChange={(e) => setDraftExamDate(e.target.value)}
                  className="os-input px-2.5 py-1.5 text-xs font-mono-tabular flex-1 min-w-[140px]"
                  required
                />
                <button
                  type="submit"
                  className="os-btn-primary px-3 py-1.5 text-xs whitespace-nowrap"
                >
                  Save Date
                </button>
              </form>
            )}

            {/* Live Ticking Digital Countdown Grid */}
            <div className="mt-4 grid grid-cols-4 gap-2 sm:gap-3">
              {[
                { label: 'Days', value: String(countdown.days) },
                { label: 'Hours', value: padTwo(countdown.hours) },
                { label: 'Minutes', value: padTwo(countdown.minutes) },
                { label: 'Seconds', value: padTwo(countdown.seconds) },
              ].map((unit) => (
                <div
                  key={unit.label}
                  className="os-surface-subtle px-2 py-3 sm:py-3.5 text-center"
                >
                  <div className="font-mono-tabular text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white leading-none">
                    {unit.value}
                  </div>
                  <div className="mt-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    {unit.label}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Exam Date, Readiness & Required Pace Summary */}
          <div className="pt-3 border-t border-slate-200/80 dark:border-white/[0.08] space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300">
              <span className="inline-flex items-center gap-1.5 font-mono-tabular">
                <Calendar className="w-3.5 h-3.5 text-sky-500 shrink-0" />
                <span>Exam Date: {formatShortDate(examDate)} · 10:00 AM</span>
              </span>
              <span className="font-mono-tabular font-semibold text-violet-600 dark:text-violet-300">
                Syllabus {overallProgress}%
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span>{paceText}</span>
              </span>
              <button
                type="button"
                onClick={onOpenExamTracker}
                className="text-xs font-medium text-violet-600 dark:text-violet-400 hover:underline whitespace-nowrap shrink-0"
              >
                Open Exams
              </button>
            </div>
          </div>
        </div>

        {/* Vertical hairline divider on xl */}
        <div className="hidden xl:flex xl:col-span-1 justify-center">
          <div className="w-px h-full bg-slate-200/85 dark:bg-white/[0.08]" />
        </div>

        {/* Right: Board Exam Milestone Tracker */}
        <div className="xl:col-span-6 flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2 min-w-0">
                <Flag className="w-4 h-4 text-violet-500 shrink-0" />
                <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  Board Exam Milestone Tracker
                </h3>
                <span className="font-mono-tabular text-xs font-semibold text-violet-600 dark:text-violet-300">
                  {completedCount}/{milestones.length} · {milestonePercent}%
                </span>
              </div>

              <button
                type="button"
                onClick={() => setAddingMilestone((v) => !v)}
                className="os-btn-secondary min-h-[36px] px-3 py-1.5 text-xs whitespace-nowrap shrink-0"
              >
                {addingMilestone ? (
                  <>
                    <X className="w-3.5 h-3.5" />
                    <span>Cancel</span>
                  </>
                ) : (
                  <>
                    <Plus className="w-3.5 h-3.5 text-violet-500" />
                    <span>Add Milestone</span>
                  </>
                )}
              </button>
            </div>

            {/* Milestone Progress Bar */}
            <div className="h-1.5 rounded-full bg-slate-200/85 dark:bg-white/[0.08] overflow-hidden mb-3.5">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  milestonePercent === 100
                    ? 'bg-emerald-500'
                    : 'bg-gradient-to-r from-sky-500 via-indigo-500 to-violet-500'
                }`}
                style={{ width: `${milestonePercent}%` }}
              />
            </div>

            {addingMilestone && (
              <form
                onSubmit={handleAddMilestone}
                className="os-surface-subtle mb-3 p-3 flex flex-col sm:flex-row sm:items-center gap-2"
              >
                <input
                  type="text"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="Milestone title (e.g. Complete Physics Practical)"
                  className="os-input px-3 py-2 text-xs flex-1 min-w-0"
                  required
                />
                <div className="flex items-center gap-2 shrink-0">
                  <input
                    type="number"
                    min={0}
                    max={730}
                    value={newDaysBefore}
                    onChange={(e) => setNewDaysBefore(Number(e.target.value))}
                    aria-label="Days before exam"
                    className="os-input w-20 px-2.5 py-2 text-xs font-mono-tabular"
                  />
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
                    days prior
                  </span>
                  <button
                    type="submit"
                    className="os-btn-primary px-3 py-2 text-xs whitespace-nowrap"
                  >
                    Add
                  </button>
                </div>
              </form>
            )}

            {/* Milestone Checklist */}
            <div className="divide-y divide-slate-100 dark:divide-white/[0.06]">
              {milestones.map((m) => {
                const targetDate = addDaysLocal(examDate, -m.targetDaysBefore);
                const msUntilTarget =
                  new Date(`${targetDate}T00:00:00`).getTime() -
                  new Date(`${todayStr}T00:00:00`).getTime();
                const daysToTarget = Math.round(msUntilTarget / 86400000);

                let statusLabel = '';
                let statusColor = 'text-slate-500 dark:text-slate-400';
                if (m.completed) {
                  statusLabel = 'Completed';
                  statusColor = 'text-emerald-600 dark:text-emerald-400 font-semibold';
                } else if (daysToTarget < 0) {
                  statusLabel = `${Math.abs(daysToTarget)}d past target`;
                  statusColor = 'text-rose-600 dark:text-rose-400 font-semibold';
                } else if (daysToTarget === 0) {
                  statusLabel = 'Target today';
                  statusColor = 'text-amber-600 dark:text-amber-400 font-semibold';
                } else {
                  statusLabel = `Due in ${daysToTarget}d`;
                  statusColor =
                    daysToTarget <= 14
                      ? 'text-amber-600 dark:text-amber-400 font-medium'
                      : 'text-slate-500 dark:text-slate-400';
                }

                // Helpful live telemetry suffix on built-in milestones
                const liveHint =
                  m.id === 'hsc-ms-syllabus'
                    ? ` · Live syllabus: ${overallProgress}%`
                    : m.id === 'hsc-ms-model-tests' && completedModelTests > 0
                      ? ` · ${completedModelTests} logged`
                      : '';

                return (
                  <div
                    key={m.id}
                    className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-2.5"
                  >
                    <button
                      type="button"
                      onClick={() => handleToggleMilestone(m.id)}
                      className="flex-1 min-w-0 min-h-[44px] flex items-start gap-3 text-left group rounded-xl px-2 -mx-2 py-1.5 hover:bg-slate-50/80 dark:hover:bg-white/[0.025] transition-colors"
                    >
                      <span
                        className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                          m.completed
                            ? 'bg-emerald-500 border-emerald-500 text-white'
                            : 'border-slate-300 dark:border-white/20 bg-white dark:bg-[#1B2033] group-hover:border-violet-500'
                        }`}
                      >
                        {m.completed ? (
                          <Check className="w-3.5 h-3.5 stroke-[2.75]" />
                        ) : (
                          <CheckCircle2 className="w-3.5 h-3.5 text-transparent group-hover:text-violet-400/70" />
                        )}
                      </span>

                      <div className="min-w-0 flex-1">
                        <div
                          className={`text-sm font-medium leading-snug truncate ${
                            m.completed
                              ? 'line-through text-slate-400 dark:text-slate-500'
                              : 'text-slate-900 dark:text-white'
                          }`}
                        >
                          {m.title}
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {m.subtitle}
                          {liveHint}
                        </div>
                      </div>
                    </button>

                    <div className="flex items-center gap-2 shrink-0">
                      <div className="text-right font-mono-tabular leading-tight">
                        <div className={`text-[11px] ${statusColor}`}>{statusLabel}</div>
                        <div className="text-[10px] text-slate-400 dark:text-slate-500">
                          {formatShortDate(targetDate)}
                        </div>
                      </div>

                      {m.isCustom && (
                        <button
                          type="button"
                          onClick={() => handleDeleteMilestone(m.id)}
                          aria-label={`Remove ${m.title}`}
                          className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
