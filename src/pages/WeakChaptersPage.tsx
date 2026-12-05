import React, { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, CalendarPlus } from 'lucide-react';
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
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
          Weak Chapters Dashboard
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Automatically prioritized using test scores, understanding ratings, recorded mistakes, incomplete practice, and overdue revisions.
        </p>
      </div>

      {insights.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 dark:border-white/8 bg-white dark:bg-[#141827] p-10 text-center">
          <p className="text-sm text-slate-500">
            No weak chapters detected right now. You can also manually flag any difficult chapter from its Chapter Detail page.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {insights.map((item) => {
            const pct = getChapterCompletion(item.chapter);
            return (
              <div
                key={item.chapter.id}
                className="rounded-2xl border border-slate-200 dark:border-white/8 bg-white dark:bg-[#141827] p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                    <span>{item.subject?.name}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular">Priority {item.priorityScore}/100</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular">{pct}% complete</span>
                  </div>
                  <button
                    onClick={() => navigate(`/chapters/${item.chapter.id}`)}
                    className="mt-1 text-left font-display text-base font-semibold text-slate-900 dark:text-white hover:text-violet-500 transition-colors"
                  >
                    Ch {item.chapter.chapterNumber}: {item.chapter.title}
                  </button>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                    Signals: {item.reasons.join(' · ')}
                  </p>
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
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-medium"
                  >
                    <CalendarPlus className="w-3.5 h-3.5" />
                    <span>Create Improvement Task</span>
                  </button>
                  {item.chapter.isWeakManual && (
                    <button
                      onClick={() =>
                        addOrUpdateChapter({ ...item.chapter, isWeakManual: false }, { skipAutoRevision: true })
                      }
                      className="px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 text-xs font-medium"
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
