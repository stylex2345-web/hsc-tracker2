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
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
          Achievements & Milestones
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Optional milestone tracking earned naturally through completed chapters, study hours, revisions, and streaks.
        </p>
      </div>

      {/* XP & Level Overview */}
      <div className="rounded-2xl border border-slate-200 dark:border-white/8 bg-white dark:bg-[#141827] p-6 grid grid-cols-1 md:grid-cols-3 gap-6 items-center">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-violet-500/15 flex items-center justify-center text-violet-500">
            <Award className="w-6 h-6" />
          </div>
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Academic Level</div>
            <div className="font-mono-tabular text-2xl font-bold">Level {level}</div>
          </div>
        </div>

        <div>
          <div className="flex justify-between text-xs mb-1.5">
            <span className="text-slate-500 dark:text-slate-400">XP Progress</span>
            <span className="font-mono-tabular font-semibold">
              {currentLevelXp}/{nextLevelXp} XP · Total {totalXp} XP
            </span>
          </div>
          <div className="h-2 rounded-full bg-slate-100 dark:bg-white/10 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-violet-500 to-sky-400"
              style={{ width: `${Math.round((currentLevelXp / nextLevelXp) * 100)}%` }}
            />
          </div>
        </div>

        <div className="flex items-center md:justify-end gap-4">
          <Flame className="w-5 h-5 text-amber-500" />
          <div>
            <div className="font-mono-tabular text-sm font-bold">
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
              className={`rounded-2xl border p-5 transition-colors ${
                unlocked
                  ? 'border-violet-500/35 bg-white dark:bg-[#141827]'
                  : 'border-slate-200 dark:border-white/8 bg-slate-50/70 dark:bg-[#141827]/50 opacity-75'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    {ach.category} · +{ach.xp} XP
                  </div>
                  <h3 className="mt-1 font-display text-base font-semibold text-slate-900 dark:text-white">
                    {ach.title}
                  </h3>
                </div>
                {unlocked ? (
                  <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />
                ) : (
                  <Lock className="w-4 h-4 text-slate-400 shrink-0" />
                )}
              </div>
              <p className="mt-2 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                {ach.description}
              </p>
              {unlockedAt && (
                <p className="mt-3 text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">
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
