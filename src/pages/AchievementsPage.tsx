import React from 'react';
import { Award, CheckCircle2, Flame, Lock } from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  ACHIEVEMENT_CATALOG,
  calculateStreaks,
  getXpAndLevel,
} from '../services/analyticsService';

export const AchievementsPage: React.FC = () => {
  const { profile, achievements, sessions } = useApp();

  const unlockedMap = new Map(achievements.map((a) => [a.id, a.unlockedAt]));
  const unlockedIds = achievements.map((a) => a.id);
  const { totalXp, level, currentLevelXp, nextLevelXp } = getXpAndLevel(unlockedIds);
  const { currentStreak, longestStreak } = calculateStreaks(
    sessions,
    profile?.dailyGoalMinutes ?? 240
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
          Achievements &amp; Milestones
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Optional milestone tracking earned naturally through completed chapters, study hours, revisions, and streaks.
        </p>
      </div>

      {/* XP & Level Overview */}
      <div className="os-card os-hero-glow p-6 grid grid-cols-1 md:grid-cols-3 gap-6 items-center">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-violet-500/15 text-violet-500 flex items-center justify-center shrink-0">
            <Award className="w-6 h-6" />
          </div>
          <div>
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Academic Level</div>
            <div className="font-mono-tabular text-2xl font-bold text-slate-900 dark:text-white">
              Level {level}
            </div>
          </div>
        </div>

        <div>
          <div className="flex justify-between text-xs mb-2">
            <span className="text-slate-500 dark:text-slate-400">XP Progress</span>
            <span className="font-mono-tabular font-semibold text-slate-800 dark:text-slate-200">
              {currentLevelXp}/{nextLevelXp} XP · Total {totalXp} XP
            </span>
          </div>
          <div className="h-2.5 rounded-full bg-slate-100 dark:bg-white/10 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-violet-500 via-indigo-500 to-sky-400 transition-all duration-300"
              style={{ width: `${Math.round((currentLevelXp / nextLevelXp) * 100)}%` }}
            />
          </div>
        </div>

        <div className="flex items-center md:justify-end gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-amber-500/12 text-amber-500 flex items-center justify-center shrink-0">
            <Flame className="w-5 h-5" />
          </div>
          <div>
            <div className="font-mono-tabular text-sm font-bold text-slate-900 dark:text-white">
              {currentStreak}d current · {longestStreak}d best
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              {unlockedIds.length}/{ACHIEVEMENT_CATALOG.length} badges unlocked
            </div>
          </div>
        </div>
      </div>

      {/* Badges Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {ACHIEVEMENT_CATALOG.map((ach) => {
          const unlockedAt = unlockedMap.get(ach.id);
          const unlocked = Boolean(unlockedAt);
          return (
            <div
              key={ach.id}
              className={`p-5 transition-all ${
                unlocked
                  ? 'os-card border-violet-500/35'
                  : 'os-surface-subtle opacity-75'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    {ach.category} · +{ach.xp} XP
                  </div>
                  <h3 className="mt-1 font-display text-base font-semibold text-slate-900 dark:text-white">
                    {ach.title}
                  </h3>
                </div>
                {unlocked ? (
                  <div className="w-7 h-7 rounded-full bg-emerald-500/15 text-emerald-500 flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-4 h-4" />
                  </div>
                ) : (
                  <div className="w-7 h-7 rounded-full bg-slate-200/70 dark:bg-white/5 text-slate-400 flex items-center justify-center shrink-0">
                    <Lock className="w-3.5 h-3.5" />
                  </div>
                )}
              </div>
              <p className="mt-2 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                {ach.description}
              </p>
              {unlockedAt && (
                <p className="mt-3 text-[11px] text-emerald-600 dark:text-emerald-400 font-medium font-mono-tabular">
                  Unlocked {unlockedAt.slice(0, 10)}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
