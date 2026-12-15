import React, { useMemo, useState } from 'react';
import { Check, Flame, Plus, Timer, TrendingUp } from 'lucide-react';
import { StudySession } from '../types';
import { addDaysLocal, formatLocalDate } from '../db/database';
import { calculateStreaks, formatMinutesToHours } from '../services/analyticsService';

interface StreakConsistencyWidgetProps {
  sessions: StudySession[];
  dailyGoalMinutes: number;
  todayMinutes: number;
  onStartTimer: () => void;
  onLogSession: () => void;
}

interface DayTile {
  dateStr: string;
  weekdayShort: string;
  weekdaySingle: string;
  dayNum: string;
  fullLabel: string;
  minutes: number;
  goalPercent: number;
  status: 'goal' | 'active' | 'rest';
  isToday: boolean;
}

export const StreakConsistencyWidget: React.FC<StreakConsistencyWidgetProps> = ({
  sessions,
  dailyGoalMinutes,
  todayMinutes,
  onStartTimer,
  onLogSession,
}) => {
  const safeGoalMinutes = Math.max(30, dailyGoalMinutes || 240);
  const todayStr = formatLocalDate(new Date());
  const [selectedDate, setSelectedDate] = useState<string>(todayStr);

  const { currentStreak, longestStreak, goalStreak } = useMemo(
    () => calculateStreaks(sessions, safeGoalMinutes),
    [sessions, safeGoalMinutes]
  );

  const days = useMemo<DayTile[]>(() => {
    const map = new Map<string, number>();
    for (const s of sessions) {
      map.set(s.date, (map.get(s.date) ?? 0) + s.durationMinutes);
    }

    const list: DayTile[] = [];
    for (let offset = -13; offset <= 0; offset++) {
      const dateStr = addDaysLocal(todayStr, offset);
      const mins = Math.round(map.get(dateStr) ?? 0);
      const dt = new Date(dateStr + 'T00:00:00');
      const weekdayShort = dt.toLocaleDateString('en-US', { weekday: 'short' });
      const fullLabel = dt.toLocaleDateString('en-GB', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
      });
      const goalPercent = Math.min(100, Math.round((mins / safeGoalMinutes) * 100));
      const status: DayTile['status'] =
        mins >= safeGoalMinutes ? 'goal' : mins > 0 ? 'active' : 'rest';

      list.push({
        dateStr,
        weekdayShort,
        weekdaySingle: weekdayShort.slice(0, 1),
        dayNum: String(dt.getDate()),
        fullLabel,
        minutes: mins,
        goalPercent,
        status,
        isToday: dateStr === todayStr,
      });
    }
    return list;
  }, [sessions, safeGoalMinutes, todayStr]);

  const metrics = useMemo(() => {
    const activeDays = days.filter((d) => d.minutes > 0).length;
    const goalDays = days.filter((d) => d.status === 'goal').length;
    const totalMinutes = days.reduce((acc, d) => acc + d.minutes, 0);
    const consistencyRate = Math.round((activeDays / days.length) * 100);
    const avgPerActiveDay = activeDays > 0 ? Math.round(totalMinutes / activeDays) : 0;
    return {
      activeDays,
      goalDays,
      totalMinutes,
      consistencyRate,
      avgPerActiveDay,
    };
  }, [days]);

  const inspectedDay = useMemo(
    () => days.find((d) => d.dateStr === selectedDate) ?? days[days.length - 1],
    [days, selectedDate]
  );

  const hasStudiedToday = todayMinutes > 0;
  const hasMetGoalToday = todayMinutes >= safeGoalMinutes;
  const remainingTodayMinutes = Math.max(0, safeGoalMinutes - todayMinutes);
  const flameLit = currentStreak > 0;

  const statusHeadline = hasMetGoalToday
    ? "Today's study goal & streak secured"
    : hasStudiedToday
      ? `${formatMinutesToHours(todayMinutes)} logged today · ${formatMinutesToHours(remainingTodayMinutes)} left for goal`
      : currentStreak > 0
        ? `Log a session today to keep your ${currentStreak}-day streak alive`
        : 'Log your first session today to start your study streak';

  return (
    <section
      aria-label="Daily Study Streak and Consistency Tracker"
      className="os-card relative overflow-hidden p-5 sm:p-6"
    >
      {/* Subtle warm-amber to violet atmospheric studio tint */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-90 dark:opacity-100"
        style={{
          backgroundImage: flameLit
            ? 'radial-gradient(45% 85% at 6% 20%, rgba(245, 158, 11, 0.11) 0%, transparent 72%), radial-gradient(45% 75% at 94% 15%, rgba(139, 92, 246, 0.1) 0%, transparent 72%)'
            : 'radial-gradient(45% 85% at 6% 20%, rgba(148, 163, 184, 0.08) 0%, transparent 72%), radial-gradient(45% 75% at 94% 15%, rgba(139, 92, 246, 0.08) 0%, transparent 72%)',
        }}
      />

      <div className="relative flex flex-col xl:flex-row xl:items-center gap-6">
        {/* Left: Prominent Flame Emblem & Streak Stats */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-4 xl:w-[42%] shrink-0">
          <div className="flex items-center gap-4">
            <div
              className={`relative w-16 h-16 sm:w-[72px] sm:h-[72px] rounded-2xl flex items-center justify-center shrink-0 border transition-colors ${
                flameLit
                  ? 'bg-gradient-to-br from-amber-500/20 via-orange-500/15 to-rose-500/10 border-amber-500/35 shadow-[0_10px_26px_-8px_rgba(245,158,11,0.45),inset_0_1px_0_rgba(255,255,255,0.22)]'
                  : 'bg-slate-100 dark:bg-[#1B2033] border-slate-200/90 dark:border-white/10'
              }`}
            >
              <Flame
                className={`w-8 h-8 sm:w-9 sm:h-9 transition-transform duration-300 ${
                  flameLit
                    ? 'text-amber-500 dark:text-amber-400 fill-amber-500/25 drop-shadow-[0_2px_10px_rgba(245,158,11,0.5)]'
                    : 'text-slate-400 dark:text-slate-500'
                }`}
              />
              {hasMetGoalToday && (
                <span
                  title="Daily goal reached today"
                  className="absolute -top-1.5 -right-1.5 w-6 h-6 rounded-full bg-emerald-500 text-white flex items-center justify-center shadow-sm border-2 border-white dark:border-[#141827]"
                >
                  <Check className="w-3.5 h-3.5 stroke-[2.75]" />
                </span>
              )}
            </div>

            <div className="min-w-0">
              <div className="flex items-baseline gap-2">
                <span className="font-mono-tabular text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white">
                  {currentStreak}
                </span>
                <span className="font-display text-base sm:text-lg font-semibold text-slate-700 dark:text-slate-200">
                  day streak
                </span>
              </div>

              <p className="mt-0.5 text-xs font-medium text-slate-600 dark:text-slate-300 leading-snug">
                {statusHeadline}
              </p>

              <p className="mt-1.5 text-[11px] font-mono-tabular text-slate-500 dark:text-slate-400">
                Best: <strong className="text-slate-700 dark:text-slate-200">{longestStreak}d</strong>
                {' · '}
                Goal streak: <strong className="text-slate-700 dark:text-slate-200">{goalStreak}d</strong>
                {' · '}
                Target: <strong className="text-slate-700 dark:text-slate-200">{formatMinutesToHours(safeGoalMinutes)}/day</strong>
              </p>
            </div>
          </div>

          {!hasMetGoalToday && (
            <div className="flex items-center gap-2 sm:ml-auto xl:hidden">
              <button
                type="button"
                onClick={onStartTimer}
                className="os-btn-secondary min-h-[44px] px-3.5 py-2 text-xs whitespace-nowrap"
              >
                <Timer className="w-3.5 h-3.5 text-violet-500" />
                <span>Timer</span>
              </button>
              <button
                type="button"
                onClick={onLogSession}
                className="os-btn-primary min-h-[44px] px-3.5 py-2 text-xs whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Log Study</span>
              </button>
            </div>
          )}
        </div>

        {/* Divider on large screens */}
        <div className="hidden xl:block w-px self-stretch bg-slate-200/85 dark:bg-white/[0.08]" />

        {/* Right: 14-Day Interactive Consistency Tracker */}
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2 min-w-0">
              <TrendingUp className="w-4 h-4 text-violet-500 shrink-0" />
              <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                14-Day Consistency Tracker
              </h2>
              <span className="text-xs font-mono-tabular font-semibold text-violet-600 dark:text-violet-300">
                {metrics.consistencyRate}%
              </span>
            </div>

            {/* Selected day readout */}
            <div className="text-xs text-slate-600 dark:text-slate-300 font-mono-tabular">
              <span className="font-semibold text-slate-800 dark:text-slate-100">
                {inspectedDay.isToday ? `Today (${inspectedDay.fullLabel})` : inspectedDay.fullLabel}
              </span>
              {' · '}
              <span>
                {inspectedDay.minutes > 0
                  ? `${formatMinutesToHours(inspectedDay.minutes)} (${inspectedDay.goalPercent}% of goal)`
                  : 'No study logged'}
              </span>
              {' · '}
              <span
                className={
                  inspectedDay.status === 'goal'
                    ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                    : inspectedDay.status === 'active'
                      ? 'text-amber-600 dark:text-amber-400 font-semibold'
                      : 'text-slate-400 dark:text-slate-500'
                }
              >
                {inspectedDay.status === 'goal'
                  ? 'Goal met'
                  : inspectedDay.status === 'active'
                    ? 'Active day'
                    : 'Rest day'}
              </span>
            </div>
          </div>

          {/* 14-Day Tile Strip */}
          <div
            role="group"
            aria-label="Last 14 days study consistency"
            className="grid grid-cols-7 sm:grid-cols-14 gap-1.5"
          >
            {days.map((day) => {
              const isSelected = inspectedDay.dateStr === day.dateStr;
              const fillHeight = day.minutes > 0 ? Math.max(22, day.goalPercent) : 0;

              return (
                <button
                  key={day.dateStr}
                  type="button"
                  onClick={() => setSelectedDate(day.dateStr)}
                  onMouseEnter={() => setSelectedDate(day.dateStr)}
                  onFocus={() => setSelectedDate(day.dateStr)}
                  aria-label={`${day.fullLabel}: ${
                    day.minutes > 0 ? `${formatMinutesToHours(day.minutes)} studied` : 'No study logged'
                  }`}
                  aria-pressed={isSelected}
                  className={`group relative flex flex-col items-center justify-between min-h-[60px] rounded-xl border px-1 py-1.5 transition-all duration-150 ${
                    day.isToday
                      ? 'ring-2 ring-violet-500/70 ring-offset-1 ring-offset-white dark:ring-offset-[#141827]'
                      : ''
                  } ${
                    isSelected
                      ? 'border-violet-500/70 dark:border-violet-400/60 bg-violet-500/[0.08] dark:bg-violet-500/[0.14]'
                      : 'border-slate-200/85 dark:border-white/[0.08] bg-slate-50/90 dark:bg-[#1B2033]/85 hover:border-violet-400/50 dark:hover:border-violet-400/40'
                  }`}
                >
                  <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400 leading-none">
                    <span className="sm:hidden">{day.weekdayShort}</span>
                    <span className="hidden sm:inline">{day.weekdaySingle}</span>
                  </span>

                  {/* Vertical Goal Fill Meter */}
                  <div className="w-3.5 h-6 rounded-md bg-slate-200/80 dark:bg-white/[0.07] overflow-hidden flex items-end my-1">
                    {fillHeight > 0 && (
                      <div
                        className={`w-full rounded-sm transition-all duration-300 ${
                          day.status === 'goal'
                            ? 'bg-gradient-to-t from-amber-500 via-orange-400 to-amber-300'
                            : 'bg-gradient-to-t from-violet-600 to-sky-400'
                        }`}
                        style={{ height: `${fillHeight}%` }}
                      />
                    )}
                  </div>

                  <span
                    className={`font-mono-tabular text-[10px] leading-none ${
                      day.isToday
                        ? 'font-bold text-violet-600 dark:text-violet-300'
                        : day.minutes > 0
                          ? 'font-semibold text-slate-700 dark:text-slate-200'
                          : 'text-slate-400 dark:text-slate-500'
                    }`}
                  >
                    {day.dayNum}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Bottom Summary Metrics & Desktop CTA */}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
            <div className="font-mono-tabular">
              <strong className="text-slate-700 dark:text-slate-200">{metrics.activeDays}/14</strong> active days
              {' · '}
              <strong className="text-slate-700 dark:text-slate-200">{metrics.goalDays}</strong> goal days
              {' · '}
              14d total: <strong className="text-slate-700 dark:text-slate-200">{formatMinutesToHours(metrics.totalMinutes)}</strong>
              {metrics.avgPerActiveDay > 0 && (
                <>
                  {' · '}
                  Avg/active: <strong className="text-slate-700 dark:text-slate-200">{formatMinutesToHours(metrics.avgPerActiveDay)}</strong>
                </>
              )}
            </div>

            <div className="flex items-center gap-3">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-gradient-to-t from-amber-500 to-amber-300 inline-block" />
                Goal met
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-gradient-to-t from-violet-600 to-sky-400 inline-block" />
                Active
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-slate-200 dark:bg-white/10 inline-block" />
                Rest
              </span>
              {!hasMetGoalToday && (
                <button
                  type="button"
                  onClick={onLogSession}
                  className="hidden xl:inline-flex items-center gap-1 font-semibold text-violet-600 dark:text-violet-300 hover:underline ml-1"
                >
                  <Plus className="w-3 h-3" />
                  <span>Quick Log</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
