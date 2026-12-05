import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  Flame,
  Plus,
  RefreshCw,
  Timer,
  X,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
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

export const DashboardPage: React.FC = () => {
  const {
    profile,
    subjects,
    chapters,
    tasks,
    sessions,
    revisions,
    exams,
    addOrUpdateTask,
    recordStudySession,
    completeRevision,
    pushToast,
  } = useApp();
  const navigate = useNavigate();

  const [quickSessionOpen, setQuickSessionOpen] = useState(false);
  const [qsSubjectId, setQsSubjectId] = useState(subjects[0]?.id ?? '');
  const [qsChapterId, setQsChapterId] = useState('');
  const [qsMinutes, setQsMinutes] = useState(45);
  const [qsNotes, setQsNotes] = useState('');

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

  // Weekly activity chart data (last 7 days)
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

  // Continue studying & recently studied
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

  // Grounded academic prompt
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

  return (
    <div className="space-y-6">
      {/* Top Greeting & Countdown Strip */}
      <section className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {todayFormatted} · {profile?.academicYear ?? 'HSC'} · {profile?.board ?? 'Dhaka'} Board
          </p>
          <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            {greeting}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{academicFocusPrompt}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {daysUntilExam !== null && (
            <div className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#141827] flex items-center gap-3">
              <Calendar className="w-4 h-4 text-sky-500" />
              <div>
                <div className="font-mono-tabular text-sm font-bold text-slate-900 dark:text-white">
                  {daysUntilExam >= 0 ? `${daysUntilExam} days` : 'Exam period'}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">HSC Countdown</div>
              </div>
            </div>
          )}
          <button
            onClick={() => {
              setQsSubjectId(subjects[0]?.id ?? '');
              setQuickSessionOpen(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-medium transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Log Study Session</span>
          </button>
          <button
            onClick={() => navigate('/timer')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#141827] hover:bg-slate-100 dark:hover:bg-[#1B2033] text-sm font-medium transition-colors whitespace-nowrap"
          >
            <Timer className="w-4 h-4 text-violet-500" />
            <span>Start Timer</span>
          </button>
        </div>
      </section>

      {/* 6 Core Dashboard Metric Cards */}
      <section className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3.5">
        <div className="rounded-2xl border border-slate-200 dark:border-white/8 bg-white dark:bg-[#141827] p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Overall Progress</div>
          <div className="mt-2 font-mono-tabular text-2xl font-bold text-slate-900 dark:text-white">
            {summary.overallProgress}%
          </div>
          <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            {summary.inProgressChapters} in progress
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-white/8 bg-white dark:bg-[#141827] p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Today&apos;s Study Time</div>
          <div className="mt-2 font-mono-tabular text-2xl font-bold text-slate-900 dark:text-white">
            {formatMinutesToHours(summary.todayMinutes)}
          </div>
          <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            {formatMinutesToHours(summary.weeklyMinutes)} this week
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-white/8 bg-white dark:bg-[#141827] p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Daily Goal</div>
          <div className="mt-2 font-mono-tabular text-2xl font-bold text-slate-900 dark:text-white">
            {summary.dailyGoalPercent}%
          </div>
          <div className="mt-2 h-1.5 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
            <div
              className="h-full bg-violet-500 rounded-full"
              style={{ width: `${summary.dailyGoalPercent}%` }}
            />
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-white/8 bg-white dark:bg-[#141827] p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center justify-between">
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

        <div className="rounded-2xl border border-slate-200 dark:border-white/8 bg-white dark:bg-[#141827] p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Completed Chapters</div>
          <div className="mt-2 font-mono-tabular text-2xl font-bold text-emerald-600 dark:text-emerald-400">
            {summary.completedChapters}
          </div>
          <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            of {summary.totalChapters} total
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-white/8 bg-white dark:bg-[#141827] p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Remaining Chapters</div>
          <div className="mt-2 font-mono-tabular text-2xl font-bold text-slate-900 dark:text-white">
            {summary.remainingChapters}
          </div>
          <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            {summary.revisionPendingChapters} revision pending
          </div>
        </div>
      </section>

      {/* Main Analytics + Ring Row */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Overall Ring & Subject Progress Bars */}
        <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-white/8 bg-white dark:bg-[#141827] p-6 flex flex-col">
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
              size={126}
              strokeWidth={10}
              sublabel="Syllabus"
            />
            <div className="space-y-1.5 text-xs">
              <div className="text-slate-600 dark:text-slate-300">
                <span className="font-mono-tabular font-semibold text-slate-900 dark:text-white">
                  {summary.completedChapters}
                </span>{' '}
                completed
              </div>
              <div className="text-slate-600 dark:text-slate-300">
                <span className="font-mono-tabular font-semibold text-slate-900 dark:text-white">
                  {summary.inProgressChapters}
                </span>{' '}
                in progress
              </div>
              <div className="text-slate-600 dark:text-slate-300">
                <span className="font-mono-tabular font-semibold text-slate-900 dark:text-white">
                  {summary.remainingChapters}
                </span>{' '}
                remaining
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
                  className="w-full text-left group"
                >
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-medium text-slate-700 dark:text-slate-200 group-hover:text-violet-500 transition-colors truncate">
                      {subj.shortName}
                    </span>
                    <span className="font-mono-tabular text-slate-500 dark:text-slate-400">
                      {pct}%
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-100 dark:bg-white/8 overflow-hidden">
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
        <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-white/8 bg-white dark:bg-[#141827] p-6 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-display text-base font-semibold">Weekly Study Activity</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Hours logged over the last 7 days · Goal {(summary.dailyGoalMinutes / 60).toFixed(1)}h/day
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

          <div className="flex-1 min-h-[240px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weeklyChartData} margin={{ top: 10, right: 8, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.15)" vertical={false} />
                <XAxis dataKey="day" tick={{ fontSize: 12, fill: '#94A3B8' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 12, fill: '#94A3B8' }} axisLine={false} tickLine={false} unit="h" />
                <Tooltip
                  cursor={{ fill: 'rgba(139,92,246,0.08)' }}
                  contentStyle={{
                    backgroundColor: '#141827',
                    border: '1px solid rgba(255,255,255,0.12)',
                    borderRadius: '12px',
                    color: '#F8FAFC',
                    fontSize: '12px',
                  }}
                  formatter={(value) => [`${Number(value ?? 0)} hrs`, 'Studied']}
                />
                <Bar dataKey="hours" fill="#8B5CF6" radius={[6, 6, 0, 0]} maxBarSize={38} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Tasks, Continue Studying, Revisions */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Today's Tasks */}
        <div className="rounded-2xl border border-slate-200 dark:border-white/8 bg-white dark:bg-[#141827] p-5">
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
            <div className="py-8 text-center">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No tasks scheduled for today yet.
              </p>
              <button
                onClick={() => navigate('/planner')}
                className="mt-3 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-white/10 text-xs font-medium hover:bg-slate-100 dark:hover:bg-white/5"
              >
                Schedule Today
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-white/6">
              {summary.todayTasks.slice(0, 5).map((task) => {
                const subj = subjects.find((s) => s.id === task.subjectId);
                const done = task.status === 'Completed';
                return (
                  <button
                    key={task.id}
                    onClick={() => handleToggleTask(task.id)}
                    className="w-full py-3 flex items-start gap-3 text-left group"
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
        <div className="rounded-2xl border border-slate-200 dark:border-white/8 bg-white dark:bg-[#141827] p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-base font-semibold">Continue Studying</h2>
            <BookOpen className="w-4 h-4 text-slate-400" />
          </div>

          {continueChapters.length > 0 ? (
            <div className="space-y-3">
              {continueChapters.map((ch) => {
                const subj = subjects.find((s) => s.id === ch.subjectId);
                const pct = getChapterCompletion(ch);
                return (
                  <button
                    key={ch.id}
                    onClick={() => navigate(`/chapters/${ch.id}`)}
                    className="w-full p-3 rounded-xl border border-slate-200 dark:border-white/8 bg-slate-50 dark:bg-[#1B2033] hover:border-violet-500/40 transition-colors text-left"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        {subj?.shortName} · Ch {ch.chapterNumber}
                      </span>
                      <span className="font-mono-tabular text-xs font-semibold text-violet-600 dark:text-violet-400">
                        {pct}%
                      </span>
                    </div>
                    <div className="mt-1 text-sm font-medium text-slate-900 dark:text-white truncate">
                      {ch.title}
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="py-8 text-center">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Open any subject chapter to begin tracking progress.
              </p>
              <button
                onClick={() => navigate('/subjects')}
                className="mt-3 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-white/10 text-xs font-medium hover:bg-slate-100 dark:hover:bg-white/5"
              >
                Browse Subjects
              </button>
            </div>
          )}

          {recentlyStudiedSubjects.length > 0 && (
            <div className="mt-5 pt-4 border-t border-slate-100 dark:border-white/8">
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2.5">
                Recently Studied Subjects
              </div>
              <div className="flex flex-wrap gap-2">
                {recentlyStudiedSubjects.map((s) => (
                  <button
                    key={s.id}
                    onClick={() => navigate(`/subjects/${s.id}`)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-white/8 text-xs font-medium hover:border-violet-500/40"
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
        <div className="rounded-2xl border border-slate-200 dark:border-white/8 bg-white dark:bg-[#141827] p-5">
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
            <div className="py-8 text-center">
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
                    className="p-3 rounded-xl border border-slate-200 dark:border-white/8 bg-slate-50 dark:bg-[#1B2033] flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium truncate text-slate-900 dark:text-white">
                        {rev.chapterTitle}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {subj?.shortName} · {rev.intervalDays}d cycle ·{' '}
                        <span className={overdue ? 'text-rose-500 font-medium' : 'text-amber-500'}>
                          {overdue ? 'Overdue' : 'Due today'}
                        </span>
                      </div>
                    </div>
                    <button
                      onClick={() => completeRevision(rev.id)}
                      title="Mark revision completed"
                      className="min-h-[36px] px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium shrink-0 flex items-center gap-1"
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
        <div className="rounded-2xl border border-slate-200 dark:border-white/8 bg-white dark:bg-[#141827] p-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-500" />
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
            <div className="divide-y divide-slate-100 dark:divide-white/6">
              {summary.weakChapters.slice(0, 4).map((item) => (
                <button
                  key={item.chapter.id}
                  onClick={() => navigate(`/chapters/${item.chapter.id}`)}
                  className="w-full py-3 flex items-center justify-between gap-3 text-left hover:opacity-80"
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

        <div className="rounded-2xl border border-slate-200 dark:border-white/8 bg-white dark:bg-[#141827] p-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-sky-500" />
              <h2 className="font-display text-base font-semibold">Upcoming Exams & Deadlines</h2>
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
              No upcoming exams logged. Add chapter tests or model tests in Exams & Tests.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-white/6">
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
                    <span className="font-mono-tabular text-xs font-medium text-sky-600 dark:text-sky-400 shrink-0">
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <form
            onSubmit={handleQuickAddSession}
            className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#141827] p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-semibold">Log Study Session</h3>
              <button
                type="button"
                onClick={() => setQuickSessionOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                Subject
              </label>
              <select
                value={qsSubjectId}
                onChange={(e) => {
                  setQsSubjectId(e.target.value);
                  setQsChapterId('');
                }}
                className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#1B2033] px-3 py-2.5 text-sm"
              >
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                Chapter (Optional)
              </label>
              <select
                value={qsChapterId}
                onChange={(e) => setQsChapterId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#1B2033] px-3 py-2.5 text-sm"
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
              <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                Duration (Minutes)
              </label>
              <input
                type="number"
                min={1}
                max={720}
                value={qsMinutes}
                onChange={(e) => setQsMinutes(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#1B2033] px-3 py-2.5 text-sm font-mono-tabular"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                Session Notes
              </label>
              <input
                type="text"
                value={qsNotes}
                onChange={(e) => setQsNotes(e.target.value)}
                placeholder="What did you cover?"
                className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#1B2033] px-3 py-2.5 text-sm"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setQuickSessionOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-white/10 text-sm"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-medium"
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
