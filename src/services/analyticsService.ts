import {
  AchievementDefinition,
  Chapter,
  ChapterStatus,
  ExamRecord,
  RevisionItem,
  StudySession,
  StudyTask,
  Subject,
  UserProfile,
  WeakChapterInsight,
} from '../types';
import { addDaysLocal, formatLocalDate } from '../db/database';

export function getChapterCompletion(chapter: Chapter): number {
  if (typeof chapter.manualCompletionOverride === 'number') {
    return Math.max(0, Math.min(100, Math.round(chapter.manualCompletionOverride)));
  }
  if (!chapter.tasks.length) return 0;
  const completed = chapter.tasks.filter((t) => t.completed).length;
  return Math.round((completed / chapter.tasks.length) * 100);
}

export function deriveChapterStatus(chapter: Chapter): ChapterStatus {
  if (chapter.manualStatusOverride) return chapter.manualStatusOverride;
  const required = chapter.tasks.filter((t) => t.required);
  const completedCount = chapter.tasks.filter((t) => t.completed).length;
  const allRequiredDone = required.length > 0 && required.every((t) => t.completed);

  if (allRequiredDone) {
    if (chapter.understandingLevel >= 4 && chapter.revisionStatus === 'Done') {
      return 'Mastered';
    }
    return 'Completed';
  }
  if (completedCount === 0 && chapter.timeSpentMinutes === 0) return 'Not Started';
  if (completedCount <= 1) return 'Started';
  return 'In Progress';
}

export function getSubjectCompletion(subjectId: string, chapters: Chapter[]): number {
  const list = chapters.filter((c) => c.subjectId === subjectId);
  if (!list.length) return 0;
  const total = list.reduce((sum, ch) => sum + getChapterCompletion(ch), 0);
  return Math.round(total / list.length);
}

export function getOverallCompletion(chapters: Chapter[]): number {
  if (!chapters.length) return 0;
  const total = chapters.reduce((sum, ch) => sum + getChapterCompletion(ch), 0);
  return Math.round(total / chapters.length);
}

export function getBangladeshHscGrade(percentage: number): string {
  if (percentage >= 80) return 'A+';
  if (percentage >= 70) return 'A';
  if (percentage >= 60) return 'A-';
  if (percentage >= 50) return 'B';
  if (percentage >= 40) return 'C';
  if (percentage >= 33) return 'D';
  return 'F';
}

export function calculateStreaks(
  sessions: StudySession[],
  dailyGoalMinutes: number
): { currentStreak: number; longestStreak: number; goalStreak: number } {
  const minutesByDate = new Map<string, number>();
  for (const s of sessions) {
    minutesByDate.set(s.date, (minutesByDate.get(s.date) ?? 0) + s.durationMinutes);
  }

  const activeDates = Array.from(minutesByDate.entries())
    .filter(([, mins]) => mins > 0)
    .map(([date]) => date)
    .sort();

  if (activeDates.length === 0) {
    return { currentStreak: 0, longestStreak: 0, goalStreak: 0 };
  }

  const activeSet = new Set(activeDates);
  const today = formatLocalDate(new Date());
  const yesterday = addDaysLocal(today, -1);

  let currentStreak = 0;
  let cursor = activeSet.has(today) ? today : activeSet.has(yesterday) ? yesterday : '';
  while (cursor && activeSet.has(cursor)) {
    currentStreak++;
    cursor = addDaysLocal(cursor, -1);
  }

  let longestStreak = 0;
  let run = 0;
  let prev = '';
  for (const d of activeDates) {
    if (prev && addDaysLocal(prev, 1) === d) {
      run++;
    } else {
      run = 1;
    }
    if (run > longestStreak) longestStreak = run;
    prev = d;
  }

  // Goal streak
  let goalStreak = 0;
  let gCursor = (minutesByDate.get(today) ?? 0) >= dailyGoalMinutes
    ? today
    : (minutesByDate.get(yesterday) ?? 0) >= dailyGoalMinutes
      ? yesterday
      : '';
  while (gCursor && (minutesByDate.get(gCursor) ?? 0) >= dailyGoalMinutes) {
    goalStreak++;
    gCursor = addDaysLocal(gCursor, -1);
  }

  return { currentStreak, longestStreak, goalStreak };
}

export function computeWeakChapters(
  chapters: Chapter[],
  subjects: Subject[],
  revisions: RevisionItem[]
): WeakChapterInsight[] {
  const today = formatLocalDate(new Date());
  const subjectMap = new Map(subjects.map((s) => [s.id, s]));

  const insights: WeakChapterInsight[] = [];

  for (const ch of chapters) {
    const reasons: string[] = [];
    let score = 0;

    if (ch.isWeakManual) {
      score += 35;
      reasons.push('Marked as weak manually');
    }

    if (ch.understandingLevel <= 2) {
      score += ch.understandingLevel === 1 ? 30 : 20;
      reasons.push(`Low understanding (${ch.understandingLevel}/5)`);
    }

    if (typeof ch.latestTestScore === 'number' && ch.latestTestScore < 65) {
      score += ch.latestTestScore < 45 ? 30 : 20;
      reasons.push(`Low test score (${ch.latestTestScore}%)`);
    }

    const recentMistakes = ch.testHistory.filter((t) => t.mistakes.trim().length > 0).length;
    if (recentMistakes >= 2) {
      score += 15;
      reasons.push(`${recentMistakes} tests with recorded mistakes`);
    }

    const overdueRevs = revisions.filter(
      (r) => r.chapterId === ch.id && r.status === 'Pending' && r.scheduledDate < today
    );
    if (overdueRevs.length > 0) {
      score += 15;
      reasons.push(`${overdueRevs.length} overdue revision${overdueRevs.length > 1 ? 's' : ''}`);
    }

    const completion = getChapterCompletion(ch);
    if (completion > 0 && completion < 70 && ch.difficulty === 'Hard') {
      score += 10;
      reasons.push('Hard chapter with incomplete practice');
    }

    if (ch.status === 'Needs Revision') {
      score += 15;
      reasons.push('Needs revision');
    }

    if (score >= 20) {
      insights.push({
        chapter: ch,
        subject: subjectMap.get(ch.subjectId),
        priorityScore: Math.min(100, score),
        reasons,
      });
    }
  }

  return insights.sort((a, b) => b.priorityScore - a.priorityScore);
}

export const ACHIEVEMENT_CATALOG: AchievementDefinition[] = [
  { id: 'first-session', title: 'First Focus Session', description: 'Complete and save your first study session.', xp: 50, category: 'Time' },
  { id: 'first-chapter', title: 'First Chapter Completed', description: 'Finish all required tasks in any chapter.', xp: 100, category: 'Chapters' },
  { id: 'hours-5', title: '5 Study Hours', description: 'Accumulate 5 hours of focused study.', xp: 120, category: 'Time' },
  { id: 'hours-25', title: '25 Study Hours', description: 'Accumulate 25 hours of focused study.', xp: 300, category: 'Time' },
  { id: 'hours-100', title: '100 Study Hours', description: 'Accumulate 100 hours of focused study.', xp: 800, category: 'Time' },
  { id: 'chapters-10', title: '10 Chapters Completed', description: 'Complete 10 HSC syllabus chapters.', xp: 300, category: 'Chapters' },
  { id: 'chapters-25', title: '25 Chapters Completed', description: 'Complete 25 HSC syllabus chapters.', xp: 600, category: 'Chapters' },
  { id: 'chapters-50', title: '50 Chapters Completed', description: 'Complete 50 HSC syllabus chapters.', xp: 1200, category: 'Chapters' },
  { id: 'streak-7', title: '7-Day Streak', description: 'Study consistently for 7 consecutive days.', xp: 250, category: 'Consistency' },
  { id: 'streak-30', title: '30-Day Streak', description: 'Maintain a 30-day study streak.', xp: 1000, category: 'Consistency' },
  { id: 'revision-master', title: 'Revision Master', description: 'Complete 10 scheduled spaced revisions.', xp: 300, category: 'Revision' },
  { id: 'daily-goal-master', title: 'Daily Goal Master', description: 'Hit your daily study goal 5 times.', xp: 250, category: 'Consistency' },
  { id: 'perfect-week', title: 'Perfect Study Week', description: 'Meet your daily study goal every day for 7 straight days.', xp: 500, category: 'Consistency' },
];

export function evaluateAchievements(
  profile: UserProfile | null,
  chapters: Chapter[],
  sessions: StudySession[],
  revisions: RevisionItem[]
): string[] {
  const earned: string[] = [];
  const totalMinutes = sessions.reduce((acc, s) => acc + s.durationMinutes, 0);
  const completedChapters = chapters.filter(
    (c) => c.status === 'Completed' || c.status === 'Mastered'
  ).length;
  const completedRevisions = revisions.filter((r) => r.status === 'Completed').length;
  const dailyGoal = profile?.dailyGoalMinutes ?? 120;
  const { longestStreak, goalStreak } = calculateStreaks(sessions, dailyGoal);

  const minutesByDate = new Map<string, number>();
  for (const s of sessions) {
    minutesByDate.set(s.date, (minutesByDate.get(s.date) ?? 0) + s.durationMinutes);
  }
  const goalDaysCount = Array.from(minutesByDate.values()).filter((m) => m >= dailyGoal).length;

  if (sessions.length >= 1) earned.push('first-session');
  if (completedChapters >= 1) earned.push('first-chapter');
  if (totalMinutes >= 5 * 60) earned.push('hours-5');
  if (totalMinutes >= 25 * 60) earned.push('hours-25');
  if (totalMinutes >= 100 * 60) earned.push('hours-100');
  if (completedChapters >= 10) earned.push('chapters-10');
  if (completedChapters >= 25) earned.push('chapters-25');
  if (completedChapters >= 50) earned.push('chapters-50');
  if (longestStreak >= 7) earned.push('streak-7');
  if (longestStreak >= 30) earned.push('streak-30');
  if (completedRevisions >= 10) earned.push('revision-master');
  if (goalDaysCount >= 5) earned.push('daily-goal-master');
  if (goalStreak >= 7) earned.push('perfect-week');

  return earned;
}

export function getXpAndLevel(unlockedIds: string[]) {
  const totalXp = unlockedIds.reduce((sum, id) => {
    const def = ACHIEVEMENT_CATALOG.find((a) => a.id === id);
    return sum + (def?.xp ?? 0);
  }, 0);
  const level = Math.floor(totalXp / 250) + 1;
  const currentLevelXp = totalXp % 250;
  const nextLevelXp = 250;
  return { totalXp, level, currentLevelXp, nextLevelXp };
}

export function getDaysUntilExam(examDateStr?: string): number | null {
  if (!examDateStr) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const [y, m, d] = examDateStr.split('-').map(Number);
  if (!y || !m || !d) return null;
  const target = new Date(y, m - 1, d);
  const diff = Math.ceil((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  return diff;
}

export function formatMinutesToHours(minutes: number): string {
  const hrs = Math.floor(minutes / 60);
  const mins = Math.round(minutes % 60);
  if (hrs === 0) return `${mins}m`;
  if (mins === 0) return `${hrs}h`;
  return `${hrs}h ${mins}m`;
}

export function filterByDateRange<T extends { date: string }>(
  items: T[],
  range: '7d' | '30d' | '90d' | 'year' | 'all'
): T[] {
  if (range === 'all') return items;
  const today = formatLocalDate(new Date());
  let startStr = '';
  if (range === '7d') startStr = addDaysLocal(today, -6);
  else if (range === '30d') startStr = addDaysLocal(today, -29);
  else if (range === '90d') startStr = addDaysLocal(today, -89);
  else if (range === 'year') startStr = `${new Date().getFullYear()}-01-01`;

  return items.filter((item) => item.date >= startStr && item.date <= today);
}

export function computeDashboardSummary(
  profile: UserProfile | null,
  subjects: Subject[],
  chapters: Chapter[],
  tasks: StudyTask[],
  sessions: StudySession[],
  revisions: RevisionItem[],
  exams: ExamRecord[]
) {
  const today = formatLocalDate(new Date());
  const weekStart = addDaysLocal(today, -6);

  const overallProgress = getOverallCompletion(chapters);
  const totalChapters = chapters.length;
  const completedChapters = chapters.filter(
    (c) => c.status === 'Completed' || c.status === 'Mastered'
  ).length;
  const inProgressChapters = chapters.filter((c) => c.status === 'In Progress' || c.status === 'Started').length;
  const remainingChapters = Math.max(0, totalChapters - completedChapters);

  const todayMinutes = sessions
    .filter((s) => s.date === today)
    .reduce((sum, s) => sum + s.durationMinutes, 0);

  const weeklyMinutes = sessions
    .filter((s) => s.date >= weekStart && s.date <= today)
    .reduce((sum, s) => sum + s.durationMinutes, 0);

  const dailyGoalMinutes = profile?.dailyGoalMinutes ?? 240;
  const dailyGoalPercent = Math.min(100, Math.round((todayMinutes / Math.max(1, dailyGoalMinutes)) * 100));

  const { currentStreak, longestStreak } = calculateStreaks(sessions, dailyGoalMinutes);

  const overdueRevisions = revisions.filter((r) => r.status === 'Pending' && r.scheduledDate < today);
  const dueTodayRevisions = revisions.filter((r) => r.status === 'Pending' && r.scheduledDate === today);

  const revisionPendingChapters = new Set(
    revisions.filter((r) => r.status === 'Pending' && r.scheduledDate <= today).map((r) => r.chapterId)
  ).size;

  const todayTasks = tasks.filter((t) => t.date === today);
  const upcomingExams = exams
    .filter((e) => !e.isCompleted && e.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date));

  const completedExams = exams.filter((e) => e.isCompleted && typeof e.percentage === 'number');
  const averageExamScore = completedExams.length
    ? Math.round(completedExams.reduce((s, e) => s + (e.percentage ?? 0), 0) / completedExams.length)
    : null;

  const weakChapters = computeWeakChapters(chapters, subjects, revisions);

  return {
    overallProgress,
    totalChapters,
    completedChapters,
    inProgressChapters,
    remainingChapters,
    revisionPendingChapters,
    todayMinutes,
    weeklyMinutes,
    dailyGoalMinutes,
    dailyGoalPercent,
    currentStreak,
    longestStreak,
    overdueRevisions,
    dueTodayRevisions,
    todayTasks,
    upcomingExams,
    averageExamScore,
    weakChapters,
  };
}
