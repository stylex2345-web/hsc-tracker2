import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useApp } from '../context/AppContext';
import {
  calculateStreaks,
  filterByDateRange,
  formatMinutesToHours,
  getSubjectCompletion,
} from '../services/analyticsService';

type DateRange = '7d' | '30d' | '90d' | 'year' | 'all';

export const AnalyticsPage: React.FC = () => {
  const { profile, subjects, chapters, sessions, revisions, exams } = useApp();
  const [range, setRange] = useState<DateRange>('30d');

  const filteredSessions = useMemo(() => filterByDateRange(sessions, range), [sessions, range]);
  const filteredExams = useMemo(() => filterByDateRange(exams, range), [exams, range]);

  const metrics = useMemo(() => {
    const lifetimeMinutes = sessions.reduce((s, x) => s + x.durationMinutes, 0);
    const rangeMinutes = filteredSessions.reduce((s, x) => s + x.durationMinutes, 0);

    const uniqueDays = new Set(filteredSessions.map((s) => s.date)).size || 1;
    const avgDailyMinutes = Math.round(rangeMinutes / uniqueDays);
    const avgWeeklyMinutes = Math.round((rangeMinutes / Math.max(1, uniqueDays)) * 7);

    const completedChapters = chapters.filter(
      (c) => c.status === 'Completed' || c.status === 'Mastered'
    ).length;
    const completedRevisions = revisions.filter((r) => r.status === 'Completed').length;

    const dailyGoal = profile?.dailyGoalMinutes ?? 240;
    const { currentStreak, longestStreak } = calculateStreaks(sessions, dailyGoal);

    const minutesByDate = new Map<string, number>();
    for (const s of filteredSessions) {
      minutesByDate.set(s.date, (minutesByDate.get(s.date) ?? 0) + s.durationMinutes);
    }
    const daysRecorded = minutesByDate.size;
    const goalMetDays = Array.from(minutesByDate.values()).filter((m) => m >= dailyGoal).length;
    const goalCompletionRate = daysRecorded ? Math.round((goalMetDays / daysRecorded) * 100) : 0;

    const scoredExams = filteredExams.filter((e) => e.isCompleted && typeof e.percentage === 'number');
    const avgExamScore = scoredExams.length
      ? Math.round(scoredExams.reduce((s, e) => s + (e.percentage ?? 0), 0) / scoredExams.length)
      : null;

    const timeBySubj = subjects.map((s) => ({
      subject: s,
      minutes: filteredSessions
        .filter((sess) => sess.subjectId === s.id)
        .reduce((acc, sess) => acc + sess.durationMinutes, 0),
    }));
    const sortedByTime = [...timeBySubj].sort((a, b) => b.minutes - a.minutes);
    const mostStudied = sortedByTime[0]?.minutes > 0 ? sortedByTime[0].subject.shortName : '—';
    const leastStudied =
      sortedByTime.length > 0 ? sortedByTime[sortedByTime.length - 1].subject.shortName : '—';

    return {
      lifetimeMinutes,
      rangeMinutes,
      avgDailyMinutes,
      avgWeeklyMinutes,
      completedChapters,
      completedRevisions,
      currentStreak,
      longestStreak,
      goalCompletionRate,
      avgExamScore,
      mostStudied,
      leastStudied,
    };
  }, [sessions, filteredSessions, chapters, revisions, profile, filteredExams, subjects]);

  const dailyStudySeries = useMemo(() => {
    const map = new Map<string, number>();
    for (const s of filteredSessions) {
      map.set(s.date, (map.get(s.date) ?? 0) + s.durationMinutes);
    }
    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-21)
      .map(([date, mins]) => ({
        date: date.slice(5),
        hours: Number((mins / 60).toFixed(2)),
      }));
  }, [filteredSessions]);

  const subjectDistribution = useMemo(() => {
    return subjects
      .map((s) => ({
        name: s.shortName,
        minutes: filteredSessions
          .filter((sess) => sess.subjectId === s.id)
          .reduce((acc, sess) => acc + sess.durationMinutes, 0),
        color: s.color,
      }))
      .filter((x) => x.minutes > 0);
  }, [subjects, filteredSessions]);

  const subjectProgressData = useMemo(() => {
    return subjects.map((s) => ({
      name: s.shortName,
      completion: getSubjectCompletion(s.id, chapters),
      color: s.color,
    }));
  }, [subjects, chapters]);

  const examTrendData = useMemo(() => {
    return filteredExams
      .filter((e) => e.isCompleted && typeof e.percentage === 'number')
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((e) => ({
        date: e.date.slice(5),
        score: e.percentage,
      }));
  }, [filteredExams]);

  const weakSubjects = useMemo(() => {
    return subjects
      .map((s) => {
        const comp = getSubjectCompletion(s.id, chapters);
        const mins = filteredSessions
          .filter((sess) => sess.subjectId === s.id)
          .reduce((a, b) => a + b.durationMinutes, 0);
        const subExams = filteredExams.filter(
          (e) => e.subjectId === s.id && e.isCompleted && typeof e.percentage === 'number'
        );
        const avgExam = subExams.length
          ? Math.round(subExams.reduce((a, b) => a + (b.percentage ?? 0), 0) / subExams.length)
          : null;
        return { subject: s, comp, mins, avgExam };
      })
      .filter((x) => (x.avgExam !== null && x.avgExam < 65) || (x.comp < 25 && subjects.length > 0))
      .slice(0, 4);
  }, [subjects, chapters, filteredSessions, filteredExams]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Study Analytics
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            All metrics calculated directly from your saved IndexedDB records.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-[#141827] border border-slate-200 dark:border-white/8 overflow-x-auto">
          {(
            [
              { id: '7d', label: '7 Days' },
              { id: '30d', label: '30 Days' },
              { id: '90d', label: '90 Days' },
              { id: 'year', label: 'This Year' },
              { id: 'all', label: 'All Time' },
            ] as const
          ).map((r) => (
            <button
              key={r.id}
              onClick={() => setRange(r.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                range === r.id
                  ? 'bg-white dark:bg-[#1B2033] text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3.5">
        {[
          { label: 'Lifetime Study', value: formatMinutesToHours(metrics.lifetimeMinutes) },
          { label: 'Range Study', value: formatMinutesToHours(metrics.rangeMinutes) },
          { label: 'Avg Daily (Active)', value: formatMinutesToHours(metrics.avgDailyMinutes) },
          { label: 'Completed Chapters', value: `${metrics.completedChapters}/${chapters.length}` },
          { label: 'Completed Revisions', value: String(metrics.completedRevisions) },
          { label: 'Current / Best Streak', value: `${metrics.currentStreak}d / ${metrics.longestStreak}d` },
          { label: 'Avg Exam Score', value: metrics.avgExamScore !== null ? `${metrics.avgExamScore}%` : '—' },
          { label: 'Goal Completion Rate', value: `${metrics.goalCompletionRate}%` },
          { label: 'Most Studied', value: metrics.mostStudied },
          { label: 'Least Studied', value: metrics.leastStudied },
        ].map((m) => (
          <div key={m.label} className="rounded-2xl border border-slate-200 dark:border-white/8 bg-white dark:bg-[#141827] p-4">
            <div className="text-xs text-slate-500 dark:text-slate-400">{m.label}</div>
            <div className="mt-1.5 font-mono-tabular text-lg font-bold text-slate-900 dark:text-white truncate">
              {m.value}
            </div>
          </div>
        ))}
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-slate-200 dark:border-white/8 bg-white dark:bg-[#141827] p-6">
          <h2 className="font-display text-base font-semibold mb-4">Daily Study Hours</h2>
          {dailyStudySeries.length === 0 ? (
            <p className="text-xs text-slate-500 py-14 text-center">No study sessions logged in this period.</p>
          ) : (
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={dailyStudySeries}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.15)" vertical={false} />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#94A3B8' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#94A3B8' }} axisLine={false} tickLine={false} unit="h" />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#141827',
                      border: '1px solid rgba(255,255,255,0.12)',
                      borderRadius: '12px',
                      color: '#F8FAFC',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="hours" fill="#6366F1" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-white/8 bg-white dark:bg-[#141827] p-6">
          <h2 className="font-display text-base font-semibold mb-4">Study Time Distribution</h2>
          {subjectDistribution.length === 0 ? (
            <p className="text-xs text-slate-500 py-14 text-center">Record study sessions to see subject time breakdown.</p>
          ) : (
            <div className="h-60 flex items-center">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={subjectDistribution}
                    dataKey="minutes"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={52}
                    outerRadius={84}
                    paddingAngle={2}
                  >
                    {subjectDistribution.map((entry, idx) => (
                      <Cell key={idx} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value) => [formatMinutesToHours(Number(value ?? 0)), 'Time']}
                    contentStyle={{
                      backgroundColor: '#141827',
                      border: '1px solid rgba(255,255,255,0.12)',
                      borderRadius: '12px',
                      color: '#F8FAFC',
                      fontSize: '12px',
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-white/8 bg-white dark:bg-[#141827] p-6">
          <h2 className="font-display text-base font-semibold mb-4">Subject-Wise Completion (%)</h2>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={subjectProgressData} layout="vertical" margin={{ left: 16 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.15)" horizontal={false} />
                <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 11, fill: '#94A3B8' }} unit="%" />
                <YAxis type="category" dataKey="name" width={92} tick={{ fontSize: 11, fill: '#94A3B8' }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#141827',
                    border: '1px solid rgba(255,255,255,0.12)',
                    borderRadius: '12px',
                    color: '#F8FAFC',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="completion" radius={[0, 6, 6, 0]}>
                  {subjectProgressData.map((entry, idx) => (
                    <Cell key={idx} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-white/8 bg-white dark:bg-[#141827] p-6">
          <h2 className="font-display text-base font-semibold mb-4">Test Score Trends</h2>
          {examTrendData.length === 0 ? (
            <p className="text-xs text-slate-500 py-14 text-center">No scored exams recorded in this range.</p>
          ) : (
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={examTrendData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.15)" vertical={false} />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#94A3B8' }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#94A3B8' }} unit="%" />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#141827',
                      border: '1px solid rgba(255,255,255,0.12)',
                      borderRadius: '12px',
                      color: '#F8FAFC',
                      fontSize: '12px',
                    }}
                  />
                  <Line type="monotone" dataKey="score" stroke="#38BDF8" strokeWidth={2.5} dot={{ r: 4 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Data-driven Weak Subjects Summary */}
      <div className="rounded-2xl border border-slate-200 dark:border-white/8 bg-white dark:bg-[#141827] p-6">
        <h2 className="font-display text-base font-semibold mb-3">Subjects Needing Attention</h2>
        {weakSubjects.length === 0 ? (
          <p className="text-xs text-slate-500">All subjects are currently progressing well.</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {weakSubjects.map((w) => (
              <div key={w.subject.id} className="p-3.5 rounded-xl border border-slate-200 dark:border-white/8 bg-slate-50 dark:bg-[#1B2033]">
                <div className="text-sm font-semibold truncate">{w.subject.name}</div>
                <div className="text-xs text-slate-500 mt-1">
                  Completion: {w.comp}% · Study: {formatMinutesToHours(w.mins)}
                  {w.avgExam !== null ? ` · Avg Exam: ${w.avgExam}%` : ''}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
