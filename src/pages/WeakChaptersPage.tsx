import React, { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, CalendarPlus, CheckCircle2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { computeWeakChapters, getChapterCompletion } from '../services/analyticsService';
import { formatLocalDate } from '../db/database';

export const WeakChaptersPage: React.FC = () => {
  const { chapters, subjects, revisions, addOrUpdateChapter, addOrUpdateTask, pushToast } = useApp();
  const navigate = useNavigate();

  const insights = useMemo(
    () => computeWeakChapters(chapters, subjects, revisions),
    [chapters, subjects, revisions]
  );

  const handleCreateImprovementTask = async (chapterId: string, subjectId: string, title: string) => {
    await addOrUpdateTask({
      id: `task-imp-${Date.now()}`,
      title: `Strengthen weak chapter: ${title}`,
      subjectId,
      chapterId,
      date: formatLocalDate(new Date()),
      startTime: '18:00',
      endTime: '19:00',
      priority: 'High',
      status: 'Pending',
      category: 'Revision',
      estimatedMinutes: 60,
      actualMinutes: 0,
      notes: 'Created from Weak Chapters dashboard',
    });
    pushToast({
      title: 'Improvement Task Added',
      description: `Scheduled "${title}" in today's Study Planner.`,
      tone: 'success',
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
          Weak Chapters Dashboard
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Automatically prioritized using test scores, understanding ratings, recorded mistakes, incomplete practice, and overdue revisions.
        </p>
      </div>

      {insights.length === 0 ? (
        <div className="os-card p-12 text-center">
          <div className="w-12 h-12 rounded-2xl bg-emerald-500/12 text-emerald-500 flex items-center justify-center mx-auto mb-3">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            All Tracked Chapters Looking Steady
          </h2>
          <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            No weak chapters detected right now. You can also manually flag any difficult chapter from its Chapter Detail page.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {insights.map((item) => {
            const pct = getChapterCompletion(item.chapter);
            const isCritical = item.priorityScore >= 70;
            return (
              <div
                key={item.chapter.id}
                className="os-card os-card-interactive p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                    <AlertTriangle
                      className={`w-3.5 h-3.5 shrink-0 ${
                        isCritical ? 'text-rose-500' : 'text-amber-500'
                      }`}
                    />
                    <span className="font-medium text-slate-700 dark:text-slate-300">
                      {item.subject?.name}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className={`font-mono-tabular font-semibold ${isCritical ? 'text-rose-500' : 'text-amber-500'}`}>
                      Priority {item.priorityScore}/100
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular">{pct}% complete</span>
                  </div>
                  <button
                    onClick={() => navigate(`/chapters/${item.chapter.id}`)}
                    className="mt-1.5 text-left font-display text-base font-semibold text-slate-900 dark:text-white hover:text-violet-500 transition-colors"
                  >
                    Ch {item.chapter.chapterNumber}: {item.chapter.title}
                  </button>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                    Signals: {item.reasons.join(' · ')}
                  </p>
                  <div className="mt-3 max-w-sm h-1.5 rounded-full bg-slate-100 dark:bg-white/10 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${isCritical ? 'bg-rose-500' : 'bg-amber-500'}`}
                      style={{ width: `${Math.min(100, Math.max(8, item.priorityScore))}%` }}
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    onClick={() =>
                      handleCreateImprovementTask(
                        item.chapter.id,
                        item.chapter.subjectId,
                        item.chapter.title
                      )
                    }
                    className="os-btn-primary px-4 py-2.5 text-xs"
                  >
                    <CalendarPlus className="w-3.5 h-3.5" />
                    <span>Create Improvement Task</span>
                  </button>
                  {item.chapter.isWeakManual && (
                    <button
                      onClick={() =>
                        addOrUpdateChapter({ ...item.chapter, isWeakManual: false }, { skipAutoRevision: true })
                      }
                      className="os-btn-secondary px-3.5 py-2.5 text-xs"
                    >
                      Unmark Weak
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
