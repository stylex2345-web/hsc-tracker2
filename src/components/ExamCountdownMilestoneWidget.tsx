import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  Check,
  CheckCircle2,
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

  const examDate =
    profile?.examDate && /^\d{4}-\d{2}-\d{2}$/.test(profile.examDate)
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

  const completedCount = useMemo(() => milestones.filter((m) => m.completed).length, [milestones]);
  const milestonePercent =
    milestones.length > 0 ? Math.round((completedCount / milestones.length) * 100) : 0;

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
      return { label: 'Exam Window Active', toneClass: 'text-emerald-600 dark:text-emerald-400' };
    }
    if (countdown.days <= 30) {
      return { label: 'Final Sprint', toneClass: 'text-rose-600 dark:text-rose-400' };
    }
    if (countdown.days <= 60) {
      return { label: 'Model Test Phase', toneClass: 'text-amber-600 dark:text-amber-400' };
    }
    if (countdown.days <= 120) {
      return { label: 'Intensive Prep', toneClass: 'text-sky-600 dark:text-sky-400' };
    }
    return { label: 'Foundation Phase', toneClass: 'text-violet-600 dark:text-violet-300' };
  }, [countdown.days, countdown.isPastOrToday]);

  const handleSaveExamDate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !/^\d{4}-\d{2}-\d{2}$/.test(draftExamDate)) return;
    await onUpdateProfile({
      ...profile,
      examDate: draftExamDate,
      updatedAt: new Date().toISOString(),
    });
    setEditingDate(false);
    onNotify('HSC Exam Date Updated', `Countdown set to ${formatShortDate(draftExamDate)}.`);
  };

  const handleToggleMilestone = async (milestoneId: string) => {
    if (!profile) return;
    const base =
      profile.boardMilestones && profile.boardMilestones.length > 0
        ? profile.boardMilestones
        : DEFAULT_BOARD_MILESTONES;
    const next = base.map((m) => (m.id === milestoneId ? { ...m, completed: !m.completed } : m));
    await onUpdateProfile({
      ...profile,
      boardMilestones: next,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleAddMilestone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !newTitle.trim()) return;
    const base =
      profile.boardMilestones && profile.boardMilestones.length > 0
        ? profile.boardMilestones
        : DEFAULT_BOARD_MILESTONES;
    const safeDays = Math.max(0, Math.min(730, Math.round(Number(newDaysBefore) || 0)));
    const nextItem: BoardExamMilestone = {
      id: `hsc-ms-custom-${Date.now()}`,
      title: newTitle.trim(),
      subtitle: safeDays > 0 ? `Target: ${safeDays} days before exam` : 'Target: Exam day',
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
    onNotify('Milestone Added', nextItem.title);
  };

  const handleDeleteMilestone = async (milestoneId: string) => {
    if (!profile) return;
    const base =
      profile.boardMilestones && profile.boardMilestones.length > 0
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
      className="os-card relative overflow-hidden p-5 sm:p-6 flex flex-col justify-between gap-4 h-full"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-90 dark:opacity-100"
        style={{
          backgroundImage:
            'radial-gradient(55% 75% at 10% 10%, rgba(56, 189, 248, 0.1) 0%, transparent 72%)',
        }}
      />

      {/* Top: Live Exam Countdown */}
      <div className="relative">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-sky-500/12 border border-sky-500/25 flex items-center justify-center shrink-0">
              <GraduationCap className="w-5 h-5 text-sky-500 dark:text-sky-400" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white leading-tight">
                HSC Exam Countdown
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {formatShortDate(examDate)} ·{' '}
                <span className={`font-semibold ${prepPhase.toneClass}`}>{prepPhase.label}</span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setEditingDate((v) => !v)}
            className="os-btn-secondary min-h-[34px] px-2.5 py-1 text-xs whitespace-nowrap shrink-0"
          >
            <Pencil className="w-3 h-3 text-sky-500" />
            <span>{editingDate ? 'Close' : 'Set Date'}</span>
          </button>
        </div>

        {editingDate && (
          <form
            onSubmit={handleSaveExamDate}
            className="os-surface-subtle mt-3 p-2.5 flex flex-wrap items-center gap-2"
          >
            <input
              type="date"
              value={draftExamDate}
              onChange={(e) => setDraftExamDate(e.target.value)}
              className="os-input px-2.5 py-1.5 text-xs font-mono-tabular flex-1 min-w-[140px]"
              required
            />
            <button type="submit" className="os-btn-primary px-3 py-1.5 text-xs whitespace-nowrap">
              Save
            </button>
          </form>
        )}

        <div className="mt-3.5 grid grid-cols-4 gap-2">
          {[
            { label: 'Days', value: String(countdown.days) },
            { label: 'Hours', value: padTwo(countdown.hours) },
            { label: 'Mins', value: padTwo(countdown.minutes) },
            { label: 'Secs', value: padTwo(countdown.seconds) },
          ].map((unit) => (
            <div key={unit.label} className="os-surface-subtle px-2 py-2.5 text-center">
              <div className="font-mono-tabular text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white leading-none">
                {unit.value}
              </div>
              <div className="mt-1 text-[10px] font-medium text-slate-500 dark:text-slate-400">
                {unit.label}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Bottom: Compact Board Exam Milestones */}
      <div className="relative pt-4 border-t border-slate-200/80 dark:border-white/[0.08]">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
          <div className="flex items-center gap-2 min-w-0">
            <Flag className="w-4 h-4 text-violet-500 shrink-0" />
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              Board Milestones
            </h3>
            <span className="font-mono-tabular text-xs font-semibold text-violet-600 dark:text-violet-300">
              {completedCount}/{milestones.length}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenExamTracker}
              className="text-xs font-medium text-violet-600 dark:text-violet-400 hover:underline whitespace-nowrap"
            >
              Exams
            </button>
            <button
              type="button"
              onClick={() => setAddingMilestone((v) => !v)}
              className="os-btn-secondary min-h-[32px] px-2.5 py-1 text-xs whitespace-nowrap"
            >
              {addingMilestone ? (
                <>
                  <X className="w-3 h-3" />
                  <span>Close</span>
                </>
              ) : (
                <>
                  <Plus className="w-3 h-3 text-violet-500" />
                  <span>Add</span>
                </>
              )}
            </button>
          </div>
        </div>

        <div className="h-1.5 rounded-full bg-slate-200/85 dark:bg-white/[0.08] overflow-hidden mb-2.5">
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
            className="os-surface-subtle mb-2.5 p-2.5 flex flex-col sm:flex-row sm:items-center gap-2"
          >
            <input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="New milestone..."
              className="os-input px-2.5 py-1.5 text-xs flex-1 min-w-0"
              required
            />
            <div className="flex items-center gap-1.5 shrink-0">
              <input
                type="number"
                min={0}
                max={730}
                value={newDaysBefore}
                onChange={(e) => setNewDaysBefore(Number(e.target.value))}
                aria-label="Days before exam"
                className="os-input w-16 px-2 py-1.5 text-xs font-mono-tabular"
              />
              <span className="text-[11px] text-slate-500 dark:text-slate-400">d prior</span>
              <button type="submit" className="os-btn-primary px-2.5 py-1.5 text-xs">
                Save
              </button>
            </div>
          </form>
        )}

        <div className="max-h-44 overflow-y-auto pr-1 divide-y divide-slate-100 dark:divide-white/[0.06]">
          {milestones.map((m) => {
            const targetDate = addDaysLocal(examDate, -m.targetDaysBefore);
            const msUntilTarget =
              new Date(`${targetDate}T00:00:00`).getTime() -
              new Date(`${todayStr}T00:00:00`).getTime();
            const daysToTarget = Math.round(msUntilTarget / 86400000);

            let statusLabel = '';
            let statusColor = 'text-slate-500 dark:text-slate-400';
            if (m.completed) {
              statusLabel = 'Done';
              statusColor = 'text-emerald-600 dark:text-emerald-400 font-semibold';
            } else if (daysToTarget < 0) {
              statusLabel = `${Math.abs(daysToTarget)}d late`;
              statusColor = 'text-rose-600 dark:text-rose-400 font-semibold';
            } else if (daysToTarget === 0) {
              statusLabel = 'Today';
              statusColor = 'text-amber-600 dark:text-amber-400 font-semibold';
            } else {
              statusLabel = `In ${daysToTarget}d`;
            }

            const liveHint =
              m.id === 'hsc-ms-syllabus'
                ? ` · ${overallProgress}%`
                : m.id === 'hsc-ms-model-tests' && completedModelTests > 0
                  ? ` · ${completedModelTests} done`
                  : m.id === 'hsc-ms-syllabus' && remainingChapters > 0
                    ? ` · ${remainingChapters} ch left`
                    : '';

            return (
              <div key={m.id} className="py-1.5 first:pt-0 last:pb-0 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => handleToggleMilestone(m.id)}
                  className="flex-1 min-w-0 min-h-[38px] flex items-center gap-2.5 text-left group rounded-lg px-1.5 -mx-1.5 hover:bg-slate-50/80 dark:hover:bg-white/[0.025] transition-colors"
                >
                  <span
                    className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-colors ${
                      m.completed
                        ? 'bg-emerald-500 border-emerald-500 text-white'
                        : 'border-slate-300 dark:border-white/20 bg-white dark:bg-[#1B2033] group-hover:border-violet-500'
                    }`}
                  >
                    {m.completed ? (
                      <Check className="w-3 h-3 stroke-[2.75]" />
                    ) : (
                      <CheckCircle2 className="w-3 h-3 text-transparent group-hover:text-violet-400/70" />
                    )}
                  </span>
                  <span
                    className={`text-xs font-medium truncate ${
                      m.completed
                        ? 'line-through text-slate-400 dark:text-slate-500'
                        : 'text-slate-800 dark:text-slate-100'
                    }`}
                  >
                    {m.title}
                    {liveHint && (
                      <span className="text-[11px] text-slate-400 dark:text-slate-500 font-normal">
                        {liveHint}
                      </span>
                    )}
                  </span>
                </button>

                <div className="flex items-center gap-1.5 shrink-0">
                  <span className={`font-mono-tabular text-[11px] ${statusColor}`}>
                    {statusLabel}
                  </span>
                  {m.isCustom && (
                    <button
                      type="button"
                      onClick={() => handleDeleteMilestone(m.id)}
                      aria-label={`Remove ${m.title}`}
                      className="p-1 rounded text-slate-400 hover:text-rose-500 transition-colors"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-2 pt-2 border-t border-slate-100 dark:border-white/[0.06] flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 font-mono-tabular">
          <span className="inline-flex items-center gap-1">
            <Calendar className="w-3 h-3 text-sky-500" />
            {remainingChapters} chapters left
          </span>
          <span>Syllabus {overallProgress}%</span>
        </div>
      </div>
    </section>
  );
};
