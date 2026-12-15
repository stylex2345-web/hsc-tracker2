import React, { useEffect, useId, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Clock,
  Flame,
  Layers,
  Plus,
  RefreshCw,
  Target,
  Timer,
  X,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useApp } from '../context/AppContext';
import {
  computeDashboardSummary,
  formatMinutesToHours,
  getChapterCompletion,
  getDaysUntilExam,
  getSubjectCompletion,
} from '../services/analyticsService';
import { addDaysLocal, formatLocalDate } from '../db/database';
import { ProgressRing } from '../components/ProgressRing';
import { SubjectIcon } from '../components/SubjectIcon';
import { VisitorCounterStrip } from '../components/VisitorCounterStrip';
import { StreakConsistencyWidget } from '../components/StreakConsistencyWidget';
import { ExamCountdownMilestoneWidget } from '../components/ExamCountdownMilestoneWidget';

const QUICK_DURATION_PRESETS = [25, 45, 60, 90];

export const DashboardPage: React.FC = () => {
  const {
    profile,
    subjects,
    chapters,
    tasks,
    sessions,
    revisions,
    exams,
    resolvedDark,
    updateProfile,
    addOrUpdateTask,
    recordStudySession,
    completeRevision,
    pushToast,
  } = useApp();
  const navigate = useNavigate();
  const barGradId = useId();

  const [quickSessionOpen, setQuickSessionOpen] = useState(false);
  const [qsSubjectId, setQsSubjectId] = useState(subjects[0]?.id ?? '');
  const [qsChapterId, setQsChapterId] = useState('');
  const [qsMinutes, setQsMinutes] = useState(45);
  const [qsNotes, setQsNotes] = useState('');

  useEffect(() => {
    if (!quickSessionOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setQuickSessionOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [quickSessionOpen]);

  const summary = useMemo(
    () => computeDashboardSummary(profile, subjects, chapters, tasks, sessions, revisions, exams),
    [profile, subjects, chapters, tasks, sessions, revisions, exams]
  );

  const daysUntilExam = getDaysUntilExam(profile?.examDate);

  const greeting = useMemo(() => {
    const hr = new Date().getHours();
    const base = hr < 12 ? 'Good morning' : hr < 17 ? 'Good afternoon' : 'Good evening';
    return profile?.name && profile.name !== 'Student' ? `${base}, ${profile.name}` : base;
  }, [profile?.name]);

  const todayFormatted = useMemo(
    () =>
      new Date().toLocaleDateString('en-GB', {
        weekday: 'long',
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      }),
    []
  );

  const weeklyChartData = useMemo(() => {
    const todayStr = formatLocalDate(new Date());
    const rows = [];
    for (let i = 6; i >= 0; i--) {
      const dateStr = addDaysLocal(todayStr, -i);
      const mins = sessions
        .filter((s) => s.date === dateStr)
        .reduce((acc, s) => acc + s.durationMinutes, 0);
      const dt = new Date(dateStr + 'T00:00:00');
      rows.push({
        day: dt.toLocaleDateString('en-US', { weekday: 'short' }),
        hours: Number((mins / 60).toFixed(2)),
        minutes: mins,
      });
    }
    return rows;
  }, [sessions]);

  const continueChapters = useMemo(() => {
    return chapters
      .filter((c) => c.status === 'In Progress' || c.status === 'Started')
      .sort((a, b) => (b.lastStudiedAt ?? '').localeCompare(a.lastStudiedAt ?? ''))
      .slice(0, 4);
  }, [chapters]);

  const recentlyStudiedSubjects = useMemo(() => {
    const seen = new Set<string>();
    const ordered: typeof subjects = [];
    const sortedSessions = [...sessions].sort((a, b) => b.endTime.localeCompare(a.endTime));
    for (const s of sortedSessions) {
      if (!seen.has(s.subjectId)) {
        const subj = subjects.find((x) => x.id === s.subjectId);
        if (subj) {
          seen.add(s.subjectId);
          ordered.push(subj);
        }
      }
      if (ordered.length >= 4) break;
    }
    return ordered;
  }, [sessions, subjects]);

  const quickRevisions = useMemo(() => {
    return [...summary.overdueRevisions, ...summary.dueTodayRevisions].slice(0, 5);
  }, [summary.overdueRevisions, summary.dueTodayRevisions]);

  const academicFocusPrompt = useMemo(() => {
    if (summary.overdueRevisions.length > 0) {
      return `You have ${summary.overdueRevisions.length} overdue revision${summary.overdueRevisions.length > 1 ? 's' : ''}. Clearing a short review cycle keeps retention sharp.`;
    }
    if (summary.todayMinutes >= summary.dailyGoalMinutes && summary.dailyGoalMinutes > 0) {
      return 'Daily study goal reached. Use remaining energy for light MCQ review or wrap up cleanly.';
    }
    if (summary.weakChapters.length > 0) {
      return `${summary.weakChapters[0].chapter.title} currently carries the highest priority score for review.`;
    }
    return 'Steady daily consistency compounds faster than marathon sessions before exams.';
  }, [summary]);

  const handleToggleTask = async (taskId: string) => {
    const target = tasks.find((t) => t.id === taskId);
    if (!target) return;
    await addOrUpdateTask({
      ...target,
      status: target.status === 'Completed' ? 'Pending' : 'Completed',
      actualMinutes: target.status === 'Completed' ? 0 : target.estimatedMinutes,
    });
  };

  const handleQuickAddSession = async (e: React.FormEvent) => {
    e.preventDefault();
    const subjectId = qsSubjectId || subjects[0]?.id;
    if (!subjectId) return;
    const now = new Date();
    const start = new Date(now.getTime() - qsMinutes * 60000);
    await recordStudySession({
      subjectId,
      chapterId: qsChapterId || undefined,
      mode: 'custom',
      startTime: start.toISOString(),
      endTime: now.toISOString(),
      durationMinutes: Math.max(1, qsMinutes),
      notes: qsNotes.trim() || 'Manual study session',
      date: formatLocalDate(now),
    });
    setQuickSessionOpen(false);
    setQsNotes('');
    pushToast({
      title: 'Study Session Logged',
      description: `Added ${qsMinutes} minutes to your study tracker.`,
      tone: 'success',
    });
  };

  const subjectChaptersForModal = useMemo(
    () => chapters.filter((c) => c.subjectId === (qsSubjectId || subjects[0]?.id)),
    [chapters, qsSubjectId, subjects]
  );

  const dailyGoalHours = Number((summary.dailyGoalMinutes / 60).toFixed(1));

  return (
    <div className="space-y-6">
      {/* Command Header */}
      <section className="os-card os-hero-glow p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {todayFormatted} · {profile?.academicYear ?? 'HSC'} · {profile?.board ?? 'Dhaka'} Board
          </p>
          <h1 className="mt-1.5 font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            {greeting}
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300 max-w-2xl leading-relaxed">
            {academicFocusPrompt}
          </p>

          <div className="mt-4 max-w-md">
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="text-slate-500 dark:text-slate-400 font-medium">
                Today&apos;s Target ({formatMinutesToHours(summary.todayMinutes)} / {formatMinutesToHours(summary.dailyGoalMinutes)})
              </span>
              <span className="font-mono-tabular font-semibold text-violet-600 dark:text-violet-300">
                {summary.dailyGoalPercent}%
              </span>
            </div>
            <div className="h-2 rounded-full bg-slate-200/80 dark:bg-white/[0.08] overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-violet-500 via-indigo-500 to-sky-400 transition-all duration-500"
                style={{ width: `${summary.dailyGoalPercent}%` }}
              />
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {daysUntilExam !== null && (
            <button
              type="button"
              onClick={() =>
                document
                  .getElementById('hsc-exam-countdown')
                  ?.scrollIntoView({ behavior: 'smooth', block: 'center' })
              }
              className="os-surface-subtle px-4 py-2.5 flex items-center gap-3 text-left hover:border-sky-500/45 transition-colors"
            >
              <div className="w-8 h-8 rounded-lg bg-sky-500/12 flex items-center justify-center shrink-0">
                <Calendar className="w-4 h-4 text-sky-500" />
              </div>
              <div>
                <div className="font-mono-tabular text-sm font-bold text-slate-900 dark:text-white leading-tight">
                  {daysUntilExam >= 0 ? `${daysUntilExam} days` : 'Exam period'}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">HSC Countdown</div>
              </div>
            </button>
          )}
          <button
            onClick={() => {
              setQsSubjectId(subjects[0]?.id ?? '');
              setQuickSessionOpen(true);
            }}
            className="os-btn-primary px-4 py-2.5 text-sm whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Log Study Session</span>
          </button>
          <button
            onClick={() => navigate('/timer')}
            className="os-btn-secondary px-4 py-2.5 text-sm whitespace-nowrap"
          >
            <Timer className="w-4 h-4 text-violet-500" />
            <span>Start Timer</span>
          </button>
        </div>
      </section>

      {/* Live & Total Visitors */}
      <VisitorCounterStrip variant="dashboard" />

      {/* Daily Study Streak Flame & Consistency Tracker */}
      <StreakConsistencyWidget
        sessions={sessions}
        dailyGoalMinutes={summary.dailyGoalMinutes}
        todayMinutes={summary.todayMinutes}
        onStartTimer={() => navigate('/timer')}
        onLogSession={() => {
          setQsSubjectId(subjects[0]?.id ?? '');
          setQuickSessionOpen(true);
        }}
      />

      {/* HSC Exam Countdown Timer & Board Exam Milestone Tracker */}
      <ExamCountdownMilestoneWidget
        profile={profile}
        overallProgress={summary.overallProgress}
        remainingChapters={summary.remainingChapters}
        exams={exams}
        onUpdateProfile={updateProfile}
        onOpenExamTracker={() => navigate('/exams')}
        onNotify={(title, description) =>
          pushToast({ title, description, tone: 'success' })
        }
      />

      {/* 6 Core Dashboard Metric Cards */}
      <section className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3.5">
        <div className="os-card os-card-interactive p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Overall Progress</span>
            <Layers className="w-3.5 h-3.5 text-violet-500" />
          </div>
          <div className="mt-2 font-mono-tabular text-2xl font-bold text-slate-900 dark:text-white">
            {summary.overallProgress}%
          </div>
          <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            {summary.inProgressChapters} in progress
          </div>
        </div>

        <div className="os-card os-card-interactive p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Today&apos;s Study</span>
            <Clock className="w-3.5 h-3.5 text-sky-500" />
          </div>
          <div className="mt-2 font-mono-tabular text-2xl font-bold text-slate-900 dark:text-white">
            {formatMinutesToHours(summary.todayMinutes)}
          </div>
          <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            {formatMinutesToHours(summary.weeklyMinutes)} this week
          </div>
        </div>

        <div className="os-card os-card-interactive p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Daily Goal</span>
            <Target className="w-3.5 h-3.5 text-indigo-500" />
          </div>
          <div className="mt-2 font-mono-tabular text-2xl font-bold text-slate-900 dark:text-white">
            {summary.dailyGoalPercent}%
          </div>
          <div className="mt-2 h-1.5 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-violet-500 to-sky-400 rounded-full transition-all duration-300"
              style={{ width: `${summary.dailyGoalPercent}%` }}
            />
          </div>
        </div>

        <div className="os-card os-card-interactive p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Study Streak</span>
            <Flame className="w-3.5 h-3.5 text-amber-500" />
          </div>
          <div className="mt-2 font-mono-tabular text-2xl font-bold text-slate-900 dark:text-white">
            {summary.currentStreak}d
          </div>
          <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            Best: {summary.longestStreak}d
          </div>
        </div>

        <div className="os-card os-card-interactive p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Completed</span>
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
          </div>
          <div className="mt-2 font-mono-tabular text-2xl font-bold text-emerald-600 dark:text-emerald-400">
            {summary.completedChapters}
          </div>
          <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            of {summary.totalChapters} chapters
          </div>
        </div>

        <div className="os-card os-card-interactive p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Remaining</span>
            <RefreshCw className="w-3.5 h-3.5 text-slate-400" />
          </div>
          <div className="mt-2 font-mono-tabular text-2xl font-bold text-slate-900 dark:text-white">
            {summary.remainingChapters}
          </div>
          <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            {summary.revisionPendingChapters} revision due
          </div>
        </div>
      </section>

      {/* Main Analytics + Ring Row */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Overall Ring & Subject Progress Bars */}
        <div className="lg:col-span-5 os-card p-6 flex flex-col">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-semibold">Syllabus Mastery</h2>
            <button
              onClick={() => navigate('/subjects')}
              className="text-xs font-medium text-violet-600 dark:text-violet-400 hover:underline inline-flex items-center gap-1"
            >
              <span>All Subjects</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="my-5 flex items-center gap-6">
            <ProgressRing
              value={summary.overallProgress}
              size={130}
              strokeWidth={10}
              sublabel="Syllabus"
            />
            <div className="space-y-2 text-xs">
              <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
                <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" aria-hidden="true" />
                <span className="font-mono-tabular font-semibold text-slate-900 dark:text-white">
                  {summary.completedChapters}
                </span>
                <span>completed</span>
              </div>
              <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
                <span className="w-2 h-2 rounded-full bg-violet-500 shrink-0" aria-hidden="true" />
                <span className="font-mono-tabular font-semibold text-slate-900 dark:text-white">
                  {summary.inProgressChapters}
                </span>
                <span>in progress</span>
              </div>
              <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
                <span className="w-2 h-2 rounded-full bg-slate-300 dark:bg-slate-600 shrink-0" aria-hidden="true" />
                <span className="font-mono-tabular font-semibold text-slate-900 dark:text-white">
                  {summary.remainingChapters}
                </span>
                <span>remaining</span>
              </div>
            </div>
          </div>

          <div className="space-y-3 mt-auto max-h-60 overflow-y-auto pr-1">
            {subjects.slice(0, 6).map((subj) => {
              const pct = getSubjectCompletion(subj.id, chapters);
              return (
                <button
                  key={subj.id}
                  onClick={() => navigate(`/subjects/${subj.id}`)}
                  className="w-full text-left group p-1.5 -mx-1.5 rounded-xl hover:bg-slate-50 dark:hover:bg-white/[0.03] transition-colors"
                >
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="font-medium text-slate-700 dark:text-slate-200 group-hover:text-violet-600 dark:group-hover:text-violet-300 transition-colors truncate flex items-center gap-1.5">
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: subj.color }}
                        aria-hidden="true"
                      />
                      <span className="truncate">{subj.shortName}</span>
                    </span>
                    <span className="font-mono-tabular text-slate-500 dark:text-slate-400">
                      {pct}%
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-100 dark:bg-white/[0.07] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{ width: `${pct}%`, backgroundColor: subj.color }}
                    />
                  </div>
                </button>
              );
            })}
            {subjects.length === 0 && (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No subjects configured yet. Add subjects in My Subjects.
              </p>
            )}
          </div>
        </div>

        {/* Weekly Activity Chart */}
        <div className="lg:col-span-7 os-card p-6 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-display text-base font-semibold">Weekly Study Activity</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Hours logged over the last 7 days · Goal {dailyGoalHours}h/day
              </p>
            </div>
            <button
              onClick={() => navigate('/analytics')}
              className="text-xs font-medium text-violet-600 dark:text-violet-400 hover:underline inline-flex items-center gap-1"
            >
              <span>Full Analytics</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex-1 min-h-[245px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weeklyChartData} margin={{ top: 12, right: 8, left: -18, bottom: 0 }}>
                <defs>
                  <linearGradient id={barGradId} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#A78BFA" stopOpacity={0.95} />
                    <stop offset="100%" stopColor="#6366F1" stopOpacity={0.75} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke={resolvedDark ? 'rgba(148,163,184,0.14)' : 'rgba(15,23,42,0.08)'}
                  vertical={false}
                />
                <XAxis
                  dataKey="day"
                  tick={{ fontSize: 12, fill: resolvedDark ? '#94A3B8' : '#64748B' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 12, fill: resolvedDark ? '#94A3B8' : '#64748B' }}
                  axisLine={false}
                  tickLine={false}
                  unit="h"
                />
                {dailyGoalHours > 0 && (
                  <ReferenceLine
                    y={dailyGoalHours}
                    stroke="#38BDF8"
                    strokeDasharray="4 4"
                    strokeOpacity={0.7}
                  />
                )}
                <Tooltip
                  cursor={{ fill: resolvedDark ? 'rgba(139,92,246,0.09)' : 'rgba(99,102,241,0.06)' }}
                  contentStyle={{
                    backgroundColor: resolvedDark ? '#141827' : '#FFFFFF',
                    border: resolvedDark
                      ? '1px solid rgba(255,255,255,0.12)'
                      : '1px solid rgba(15,23,42,0.1)',
                    borderRadius: '12px',
                    color: resolvedDark ? '#F8FAFC' : '#0F172A',
                    fontSize: '12px',
                    boxShadow: resolvedDark
                      ? '0 10px 30px rgba(0,0,0,0.4)'
                      : '0 10px 25px rgba(15,23,42,0.08)',
                  }}
                  formatter={(value) => [`${Number(value ?? 0)} hrs`, 'Studied']}
                />
                <Bar dataKey="hours" fill={`url(#${barGradId})`} radius={[8, 8, 2, 2]} maxBarSize={40} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Tasks, Continue Studying, Revisions */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Today's Tasks */}
        <div className="os-card p-5 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-base font-semibold">Today&apos;s Tasks</h2>
            <button
              onClick={() => navigate('/planner')}
              className="text-xs font-medium text-violet-600 dark:text-violet-400 hover:underline"
            >
              Planner
            </button>
          </div>

          {summary.todayTasks.length === 0 ? (
            <div className="py-8 text-center my-auto">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No tasks scheduled for today yet.
              </p>
              <button
                onClick={() => navigate('/planner')}
                className="os-btn-secondary mt-3 px-3.5 py-2 text-xs"
              >
                Schedule Today
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-white/[0.06]">
              {summary.todayTasks.slice(0, 5).map((task) => {
                const subj = subjects.find((s) => s.id === task.subjectId);
                const done = task.status === 'Completed';
                return (
                  <button
                    key={task.id}
                    onClick={() => handleToggleTask(task.id)}
                    className="w-full py-3 min-h-[44px] flex items-start gap-3 text-left group hover:bg-slate-50/70 dark:hover:bg-white/[0.02] -mx-2 px-2 rounded-xl transition-colors"
                  >
                    <CheckCircle2
                      className={`w-4 h-4 mt-0.5 shrink-0 transition-colors ${
                        done ? 'text-emerald-500' : 'text-slate-400 group-hover:text-violet-500'
                      }`}
                    />
                    <div className="min-w-0 flex-1">
                      <div
                        className={`text-sm font-medium truncate ${
                          done ? 'line-through text-slate-400' : 'text-slate-800 dark:text-slate-100'
                        }`}
                      >
                        {task.title}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {subj?.shortName ?? 'General'} · {task.startTime} · {task.priority}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Continue Studying & Recent Subjects */}
        <div className="os-card p-5 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-base font-semibold">Continue Studying</h2>
            <BookOpen className="w-4 h-4 text-slate-400" />
          </div>

          {continueChapters.length > 0 ? (
            <div className="space-y-2.5">
              {continueChapters.map((ch) => {
                const subj = subjects.find((s) => s.id === ch.subjectId);
                const pct = getChapterCompletion(ch);
                return (
                  <button
                    key={ch.id}
                    onClick={() => navigate(`/chapters/${ch.id}`)}
                    className="os-surface-subtle w-full p-3 hover:border-violet-500/40 transition-all text-left group active:scale-[0.99]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        {subj?.shortName} · Ch {ch.chapterNumber}
                      </span>
                      <span className="font-mono-tabular text-xs font-semibold text-violet-600 dark:text-violet-400">
                        {pct}%
                      </span>
                    </div>
                    <div className="mt-1 flex items-center justify-between gap-2">
                      <span className="text-sm font-medium text-slate-900 dark:text-white truncate">
                        {ch.title}
                      </span>
                      <ChevronRight className="w-3.5 h-3.5 text-slate-400 group-hover:translate-x-0.5 group-hover:text-violet-500 transition-all shrink-0" />
                    </div>
                    <div className="mt-2 h-1 rounded-full bg-slate-200 dark:bg-white/[0.07] overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${pct}%`, backgroundColor: subj?.color ?? '#8B5CF6' }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="py-8 text-center my-auto">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Open any subject chapter to begin tracking progress.
              </p>
              <button
                onClick={() => navigate('/subjects')}
                className="os-btn-secondary mt-3 px-3.5 py-2 text-xs"
              >
                Browse Subjects
              </button>
            </div>
          )}

          {recentlyStudiedSubjects.length > 0 && (
            <div className="mt-5 pt-4 border-t border-slate-100 dark:border-white/[0.07]">
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2.5">
                Recently Studied Subjects
              </div>
              <div className="flex flex-wrap gap-2">
                {recentlyStudiedSubjects.map((s) => (
                  <button
                    key={s.id}
                    onClick={() => navigate(`/subjects/${s.id}`)}
                    className="os-btn-secondary px-2.5 py-1.5 text-xs"
                  >
                    <SubjectIcon name={s.iconName} className="w-3.5 h-3.5" color={s.color} />
                    <span>{s.shortName}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Quick Revision List */}
        <div className="os-card p-5 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-base font-semibold">Quick Revision Queue</h2>
            <button
              onClick={() => navigate('/revisions')}
              className="text-xs font-medium text-violet-600 dark:text-violet-400 hover:underline"
            >
              Revision Center
            </button>
          </div>

          {quickRevisions.length === 0 ? (
            <div className="py-8 text-center my-auto">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No revisions due today. Completed chapters automatically schedule spaced reviews.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {quickRevisions.map((rev) => {
                const subj = subjects.find((s) => s.id === rev.subjectId);
                const overdue = rev.scheduledDate < formatLocalDate(new Date());
                return (
                  <div
                    key={rev.id}
                    className="os-surface-subtle p-3 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium truncate text-slate-900 dark:text-white">
                        {rev.chapterTitle}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {subj?.shortName} · {rev.intervalDays}d cycle ·{' '}
                        <span className={overdue ? 'text-rose-500 font-semibold' : 'text-amber-500 font-medium'}>
                          {overdue ? 'Overdue' : 'Due today'}
                        </span>
                      </div>
                    </div>
                    <button
                      onClick={() => completeRevision(rev.id)}
                      title="Mark revision completed"
                      className="min-h-[36px] px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 active:scale-[0.97] text-white text-xs font-medium shrink-0 flex items-center gap-1 transition-all"
                    >
                      <RefreshCw className="w-3 h-3" />
                      <span>Done</span>
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Weak Chapters & Upcoming Exams */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="os-card p-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-amber-500/12 flex items-center justify-center">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
              </div>
              <h2 className="font-display text-base font-semibold">Weak Chapters Requiring Focus</h2>
            </div>
            <button
              onClick={() => navigate('/weak-chapters')}
              className="text-xs font-medium text-violet-600 dark:text-violet-400 hover:underline"
            >
              View All
            </button>
          </div>
          {summary.weakChapters.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-4">
              No weak chapters detected yet. Chapters with low understanding, low test scores, or overdue revisions will appear here automatically.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-white/[0.06]">
              {summary.weakChapters.slice(0, 4).map((item) => (
                <button
                  key={item.chapter.id}
                  onClick={() => navigate(`/chapters/${item.chapter.id}`)}
                  className="w-full py-3 min-h-[44px] flex items-center justify-between gap-3 text-left hover:bg-slate-50/70 dark:hover:bg-white/[0.02] -mx-2 px-2 rounded-xl transition-colors"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-900 dark:text-white truncate">
                      {item.chapter.title}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                      {item.subject?.shortName} · {item.reasons[0]}
                    </div>
                  </div>
                  <span className="font-mono-tabular text-xs font-semibold text-amber-600 dark:text-amber-400 shrink-0">
                    Priority {item.priorityScore}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="os-card p-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-sky-500/12 flex items-center justify-center">
                <Clock className="w-3.5 h-3.5 text-sky-500" />
              </div>
              <h2 className="font-display text-base font-semibold">Upcoming Exams &amp; Deadlines</h2>
            </div>
            <button
              onClick={() => navigate('/exams')}
              className="text-xs font-medium text-violet-600 dark:text-violet-400 hover:underline"
            >
              Exam Tracker
            </button>
          </div>
          {summary.upcomingExams.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-4">
              No upcoming exams logged. Add chapter tests or model tests in Exams &amp; Tests.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-white/[0.06]">
              {summary.upcomingExams.slice(0, 4).map((ex) => {
                const subj = subjects.find((s) => s.id === ex.subjectId);
                const daysLeft = getDaysUntilExam(ex.date);
                return (
                  <div key={ex.id} className="py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-slate-900 dark:text-white truncate">
                        {ex.name}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {subj?.shortName ?? 'Subject'} · {ex.examType} · {ex.totalMarks} marks
                      </div>
                    </div>
                    <span className="font-mono-tabular text-xs font-semibold text-sky-600 dark:text-sky-400 shrink-0">
                      {daysLeft === 0 ? 'Today' : `${daysLeft}d left`}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Quick-Add Study Session Modal */}
      {quickSessionOpen && (
        <div
          className="os-modal-backdrop"
          onClick={() => setQuickSessionOpen(false)}
        >
          <form
            onSubmit={handleQuickAddSession}
            onClick={(e) => e.stopPropagation()}
            className="os-modal-panel max-w-md p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-semibold">Log Study Session</h3>
              <button
                type="button"
                onClick={() => setQuickSessionOpen(false)}
                aria-label="Close modal"
                className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/5"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                Subject
              </label>
              <select
                value={qsSubjectId}
                onChange={(e) => {
                  setQsSubjectId(e.target.value);
                  setQsChapterId('');
                }}
                className="os-input w-full px-3 py-2.5 text-sm"
              >
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                Chapter (Optional)
              </label>
              <select
                value={qsChapterId}
                onChange={(e) => setQsChapterId(e.target.value)}
                className="os-input w-full px-3 py-2.5 text-sm"
              >
                <option value="">General Subject Study</option>
                {subjectChaptersForModal.map((c) => (
                  <option key={c.id} value={c.id}>
                    Ch {c.chapterNumber}: {c.title}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                Duration (Minutes)
              </label>
              <div className="flex items-center gap-2 mb-2">
                {QUICK_DURATION_PRESETS.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setQsMinutes(m)}
                    className={`flex-1 py-1.5 rounded-lg text-xs font-mono-tabular font-medium border transition-colors ${
                      qsMinutes === m
                        ? 'border-violet-500 bg-violet-500/15 text-violet-700 dark:text-violet-200'
                        : 'border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-400 hover:border-violet-500/40'
                    }`}
                  >
                    {m}m
                  </button>
                ))}
              </div>
              <input
                type="number"
                min={1}
                max={720}
                value={qsMinutes}
                onChange={(e) => setQsMinutes(Number(e.target.value))}
                className="os-input w-full px-3 py-2.5 text-sm font-mono-tabular"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                Session Notes
              </label>
              <input
                type="text"
                value={qsNotes}
                onChange={(e) => setQsNotes(e.target.value)}
                placeholder="What did you cover?"
                className="os-input w-full px-3 py-2.5 text-sm"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setQuickSessionOpen(false)}
                className="os-btn-secondary px-4 py-2 text-sm"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="os-btn-primary px-5 py-2 text-sm"
              >
                Save Session
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
