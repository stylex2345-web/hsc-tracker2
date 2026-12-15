import React, { useId, useMemo, useState } from 'react';
import { FileDown } from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { PdfExportModal } from '../components/PdfExportModal';
import { useApp } from '../context/AppContext';
import { addDaysLocal, formatLocalDate } from '../db/database';
import {
  calculateStreaks,
  filterByDateRange,
  formatMinutesToHours,
  getSubjectCompletion,
} from '../services/analyticsService';

type DateRange = '7d' | '30d' | '90d' | 'year' | 'all';

interface HeatmapCell {
  date: string;
  label: string;
  minutes: number;
  level: 0 | 1 | 2 | 3 | 4;
}

export const AnalyticsPage: React.FC = () => {
  const { profile, subjects, chapters, sessions, revisions, exams, resolvedDark } = useApp();
  const [range, setRange] = useState<DateRange>('30d');
  const [hoveredDay, setHoveredDay] = useState<HeatmapCell | null>(null);
  const [pdfModalOpen, setPdfModalOpen] = useState(false);
  const barGradId = useId();
  const examAreaGradId = useId();

  const filteredSessions = useMemo(() => filterByDateRange(sessions, range), [sessions, range]);
  const filteredExams = useMemo(() => filterByDateRange(exams, range), [exams, range]);

  const tooltipStyle = useMemo(
    () => ({
      backgroundColor: resolvedDark ? '#141827' : '#FFFFFF',
      border: resolvedDark ? '1px solid rgba(255,255,255,0.12)' : '1px solid rgba(15,23,42,0.1)',
      borderRadius: '12px',
      color: resolvedDark ? '#F8FAFC' : '#0F172A',
      fontSize: '12px',
      boxShadow: resolvedDark ? '0 10px 30px rgba(0,0,0,0.4)' : '0 10px 25px rgba(15,23,42,0.08)',
    }),
    [resolvedDark]
  );

  const axisTickColor = resolvedDark ? '#94A3B8' : '#64748B';
  const gridStroke = resolvedDark ? 'rgba(148,163,184,0.14)' : 'rgba(15,23,42,0.08)';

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

  const heatmapWeeks = useMemo(() => {
    const minutesMap = new Map<string, number>();
    for (const s of sessions) {
      minutesMap.set(s.date, (minutesMap.get(s.date) ?? 0) + s.durationMinutes);
    }
    const todayStr = formatLocalDate(new Date());
    const days: HeatmapCell[] = [];
    for (let offset = 83; offset >= 0; offset--) {
      const dateStr = addDaysLocal(todayStr, -offset);
      const mins = minutesMap.get(dateStr) ?? 0;
      const level: 0 | 1 | 2 | 3 | 4 =
        mins === 0 ? 0 : mins < 60 ? 1 : mins < 120 ? 2 : mins < 240 ? 3 : 4;
      const dt = new Date(`${dateStr}T00:00:00`);
      days.push({
        date: dateStr,
        label: dt.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }),
        minutes: mins,
        level,
      });
    }
    const weeks: HeatmapCell[][] = [];
    for (let i = 0; i < days.length; i += 7) {
      weeks.push(days.slice(i, i + 7));
    }
    const activeDaysCount = days.filter((d) => d.minutes > 0).length;
    const total84Minutes = days.reduce((acc, d) => acc + d.minutes, 0);
    return { weeks, activeDaysCount, total84Minutes };
  }, [sessions]);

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
    const items = subjects
      .map((s) => ({
        name: s.shortName,
        minutes: filteredSessions
          .filter((sess) => sess.subjectId === s.id)
          .reduce((acc, sess) => acc + sess.durationMinutes, 0),
        color: s.color,
      }))
      .filter((x) => x.minutes > 0)
      .sort((a, b) => b.minutes - a.minutes);
    const total = items.reduce((acc, x) => acc + x.minutes, 0) || 1;
    return items.map((x) => ({
      ...x,
      share: Math.round((x.minutes / total) * 100),
    }));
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

  const levelClass = (level: 0 | 1 | 2 | 3 | 4) => {
    switch (level) {
      case 0:
        return 'bg-slate-200/75 dark:bg-white/[0.06] border-slate-200/70 dark:border-white/[0.05]';
      case 1:
        return 'bg-violet-300/65 dark:bg-violet-500/25 border-violet-300/70 dark:border-violet-500/30';
      case 2:
        return 'bg-violet-400/80 dark:bg-violet-500/50 border-violet-400/80 dark:border-violet-400/50';
      case 3:
        return 'bg-violet-500 dark:bg-violet-500/80 border-violet-500 dark:border-violet-400/80';
      case 4:
        return 'bg-indigo-600 dark:bg-sky-400 border-indigo-600 dark:border-sky-300';
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Study Analytics
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            All metrics calculated directly from your saved IndexedDB records.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="os-segmented overflow-x-auto">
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
                className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-all ${
                  range === r.id
                    ? 'bg-white dark:bg-[#1B2033] text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setPdfModalOpen(true)}
            className="os-btn-primary px-3.5 py-2 text-xs whitespace-nowrap shrink-0"
          >
            <FileDown className="w-3.5 h-3.5" />
            <span>Export PDF</span>
          </button>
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
          <div key={m.label} className="os-card os-card-interactive p-4">
            <div className="text-xs text-slate-500 dark:text-slate-400">{m.label}</div>
            <div className="mt-1.5 font-mono-tabular text-lg font-bold text-slate-900 dark:text-white truncate">
              {m.value}
            </div>
          </div>
        ))}
      </div>

      {/* 12-Week Study Consistency Heatmap */}
      <div className="os-card p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="font-display text-base font-semibold">12-Week Study Consistency</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {heatmapWeeks.activeDaysCount} active days · {formatMinutesToHours(heatmapWeeks.total84Minutes)} logged over the last 84 days
            </p>
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-4">
            <div className="text-xs font-mono-tabular text-slate-600 dark:text-slate-300 min-w-[175px] sm:text-right">
              {hoveredDay
                ? `${hoveredDay.label}: ${hoveredDay.minutes > 0 ? formatMinutesToHours(hoveredDay.minutes) : 'Rest day'}`
                : 'Hover a square to inspect day'}
            </div>
            <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
              <span>Less</span>
              {([0, 1, 2, 3, 4] as const).map((lvl) => (
                <span
                  key={lvl}
                  className={`w-3 h-3 rounded-[4px] border ${levelClass(lvl)}`}
                  aria-hidden="true"
                />
              ))}
              <span>More</span>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto pb-1">
          <div className="inline-grid grid-flow-col gap-1.5 min-w-full sm:min-w-0">
            {heatmapWeeks.weeks.map((week, wIdx) => (
              <div key={wIdx} className="grid grid-rows-7 gap-1.5">
                {week.map((day) => (
                  <button
                    key={day.date}
                    type="button"
                    onMouseEnter={() => setHoveredDay(day)}
                    onFocus={() => setHoveredDay(day)}
                    onMouseLeave={() => setHoveredDay(null)}
                    aria-label={`${day.label}: ${formatMinutesToHours(day.minutes)}`}
                    className={`w-4 h-4 sm:w-5 sm:h-5 rounded-[5px] border transition-transform hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 ${levelClass(day.level)}`}
                  />
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="os-card p-6">
          <h2 className="font-display text-base font-semibold mb-4">Daily Study Hours</h2>
          {dailyStudySeries.length === 0 ? (
            <p className="text-xs text-slate-500 py-14 text-center">No study sessions logged in this period.</p>
          ) : (
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={dailyStudySeries}>
                  <defs>
                    <linearGradient id={barGradId} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#818CF8" stopOpacity={0.95} />
                      <stop offset="100%" stopColor="#6366F1" stopOpacity={0.75} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: axisTickColor }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: axisTickColor }} axisLine={false} tickLine={false} unit="h" />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="hours" fill={`url(#${barGradId})`} radius={[6, 6, 2, 2]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="os-card p-6">
          <h2 className="font-display text-base font-semibold mb-4">Study Time Distribution</h2>
          {subjectDistribution.length === 0 ? (
            <p className="text-xs text-slate-500 py-14 text-center">Record study sessions to see subject time breakdown.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
              <div className="sm:col-span-6 h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={subjectDistribution}
                      dataKey="minutes"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={50}
                      outerRadius={80}
                      paddingAngle={2}
                    >
                      {subjectDistribution.map((entry, idx) => (
                        <Cell key={idx} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(value) => [formatMinutesToHours(Number(value ?? 0)), 'Time']}
                      contentStyle={tooltipStyle}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="sm:col-span-6 space-y-2 max-h-56 overflow-y-auto pr-1">
                {subjectDistribution.slice(0, 7).map((item) => (
                  <div
                    key={item.name}
                    className="flex items-center justify-between gap-2 text-xs py-1 border-b border-slate-100 dark:border-white/[0.06] last:border-b-0"
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: item.color }}
                        aria-hidden="true"
                      />
                      <span className="font-medium text-slate-700 dark:text-slate-200 truncate">
                        {item.name}
                      </span>
                    </span>
                    <span className="font-mono-tabular text-slate-500 dark:text-slate-400 shrink-0">
                      {formatMinutesToHours(item.minutes)} · {item.share}%
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="os-card p-6">
          <h2 className="font-display text-base font-semibold mb-4">Subject-Wise Completion (%)</h2>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={subjectProgressData} layout="vertical" margin={{ left: 16 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} horizontal={false} />
                <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 11, fill: axisTickColor }} unit="%" />
                <YAxis type="category" dataKey="name" width={92} tick={{ fontSize: 11, fill: axisTickColor }} />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar dataKey="completion" radius={[0, 6, 6, 0]}>
                  {subjectProgressData.map((entry, idx) => (
                    <Cell key={idx} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="os-card p-6">
          <h2 className="font-display text-base font-semibold mb-4">Test Score Trends</h2>
          {examTrendData.length === 0 ? (
            <p className="text-xs text-slate-500 py-14 text-center">No scored exams recorded in this range.</p>
          ) : (
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={examTrendData}>
                  <defs>
                    <linearGradient id={examAreaGradId} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#38BDF8" stopOpacity={0.35} />
                      <stop offset="100%" stopColor="#38BDF8" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: axisTickColor }} axisLine={false} tickLine={false} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: axisTickColor }} axisLine={false} tickLine={false} unit="%" />
                  <Tooltip formatter={(value) => [`${Number(value ?? 0)}%`, 'Score']} contentStyle={tooltipStyle} />
                  <Area
                    type="monotone"
                    dataKey="score"
                    stroke="#38BDF8"
                    strokeWidth={2.5}
                    fill={`url(#${examAreaGradId})`}
                    dot={{ r: 3.5, fill: '#38BDF8', strokeWidth: 2, stroke: resolvedDark ? '#141827' : '#FFFFFF' }}
                    activeDot={{ r: 5 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Data-driven Weak Subjects Summary */}
      <div className="os-card p-6">
        <h2 className="font-display text-base font-semibold mb-3">Subjects Needing Attention</h2>
        {weakSubjects.length === 0 ? (
          <p className="text-xs text-slate-500">All subjects are currently progressing well.</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {weakSubjects.map((w) => (
              <div key={w.subject.id} className="os-surface-subtle p-3.5">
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
      <PdfExportModal
        open={pdfModalOpen}
        onClose={() => setPdfModalOpen(false)}
        initialRange={range}
        preset="analytics"
      />
    </div>
  );
};
