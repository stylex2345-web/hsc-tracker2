import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, Plus, RefreshCw, Trash2, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { addDaysLocal, formatLocalDate } from '../db/database';

export const RevisionCenterPage: React.FC = () => {
  const {
    profile,
    subjects,
    chapters,
    revisions,
    updateProfile,
    addOrUpdateRevision,
    completeRevision,
    removeRevision,
    pushToast,
  } = useApp();
  const navigate = useNavigate();

  const [tab, setTab] = useState<'overdue' | 'today' | 'upcoming' | 'completed'>('today');
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [selSubjectId, setSelSubjectId] = useState(subjects[0]?.id ?? '');
  const [selChapterId, setSelChapterId] = useState('');
  const [intervalDays, setIntervalDays] = useState(3);
  const [intervalInput, setIntervalInput] = useState(
    (profile?.revisionIntervals ?? [1, 3, 7, 15, 30]).join(', ')
  );

  const todayStr = formatLocalDate(new Date());

  const buckets = useMemo(() => {
    const overdue = revisions
      .filter((r) => r.status === 'Pending' && r.scheduledDate < todayStr)
      .sort((a, b) => a.scheduledDate.localeCompare(b.scheduledDate));
    const today = revisions.filter((r) => r.status === 'Pending' && r.scheduledDate === todayStr);
    const upcoming = revisions
      .filter((r) => r.status === 'Pending' && r.scheduledDate > todayStr)
      .sort((a, b) => a.scheduledDate.localeCompare(b.scheduledDate));
    const completed = revisions
      .filter((r) => r.status === 'Completed')
      .sort((a, b) => (b.completedAt ?? '').localeCompare(a.completedAt ?? ''));
    return { overdue, today, upcoming, completed };
  }, [revisions, todayStr]);

  const activeList = buckets[tab];

  const handleSaveIntervals = async () => {
    if (!profile) return;
    const nums = intervalInput
      .split(',')
      .map((s) => Number(s.trim()))
      .filter((n) => Number.isFinite(n) && n > 0 && n <= 365);
    if (nums.length === 0) return;
    await updateProfile({ ...profile, revisionIntervals: nums });
    pushToast({ title: 'Revision Intervals Updated', description: `Cycle: ${nums.join(', ')} days`, tone: 'success' });
  };

  const handleScheduleManual = async (e: React.FormEvent) => {
    e.preventDefault();
    const ch = chapters.find((c) => c.id === selChapterId) ?? chapters.find((c) => c.subjectId === selSubjectId);
    if (!ch) return;
    await addOrUpdateRevision({
      id: `rev-${Date.now()}`,
      subjectId: ch.subjectId,
      chapterId: ch.id,
      chapterTitle: ch.title,
      scheduledDate: addDaysLocal(todayStr, intervalDays),
      intervalDays,
      status: 'Pending',
    });
    setAddModalOpen(false);
    pushToast({ title: 'Revision Scheduled', description: `${ch.title} in ${intervalDays}d`, tone: 'success' });
  };

  const modalChapters = useMemo(
    () => chapters.filter((c) => c.subjectId === (selSubjectId || subjects[0]?.id)),
    [chapters, selSubjectId, subjects]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Revision Center
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Spaced repetition scheduler ({(profile?.revisionIntervals ?? [1, 3, 7, 15, 30]).join(', ')}-day cycles).
          </p>
        </div>

        <button
          onClick={() => {
            setSelSubjectId(subjects[0]?.id ?? '');
            setAddModalOpen(true);
          }}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-medium self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Schedule Revision</span>
        </button>
      </div>

      {/* Overdue Priority Alert */}
      {buckets.overdue.length > 0 && (
        <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="text-sm text-rose-700 dark:text-rose-300 font-medium">
            {buckets.overdue.length} overdue revision{buckets.overdue.length > 1 ? 's' : ''} prioritized for immediate review.
          </div>
          <button
            onClick={() => setTab('overdue')}
            className="text-xs font-semibold text-rose-600 dark:text-rose-300 underline"
          >
            Review Overdue
          </button>
        </div>
      )}

      {/* Tabs & Interval Customizer */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-[#141827] border border-slate-200 dark:border-white/8 overflow-x-auto">
          {(
            [
              { id: 'overdue', label: `Overdue (${buckets.overdue.length})` },
              { id: 'today', label: `Due Today (${buckets.today.length})` },
              { id: 'upcoming', label: `Upcoming (${buckets.upcoming.length})` },
              { id: 'completed', label: `Completed (${buckets.completed.length})` },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                tab === t.id
                  ? 'bg-white dark:bg-[#1B2033] text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <input
            type="text"
            value={intervalInput}
            onChange={(e) => setIntervalInput(e.target.value)}
            aria-label="Revision intervals in days"
            className="w-44 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#141827] px-3 py-2 text-xs font-mono-tabular"
          />
          <button
            onClick={handleSaveIntervals}
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#141827] text-xs font-medium hover:bg-slate-100 dark:hover:bg-[#1B2033]"
          >
            Save Intervals
          </button>
        </div>
      </div>

      {/* Revision List */}
      <div className="rounded-2xl border border-slate-200 dark:border-white/8 bg-white dark:bg-[#141827] divide-y divide-slate-100 dark:divide-white/6">
        {activeList.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            No revisions in this view.
          </div>
        ) : (
          activeList.map((rev) => {
            const subj = subjects.find((s) => s.id === rev.subjectId);
            return (
              <div key={rev.id} className="p-4 sm:px-6 flex items-center justify-between gap-4">
                <button
                  onClick={() => navigate(`/chapters/${rev.chapterId}`)}
                  className="text-left min-w-0 flex-1"
                >
                  <div className="text-sm font-medium text-slate-900 dark:text-white truncate">
                    {rev.chapterTitle}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {subj?.shortName} · {rev.intervalDays}-day cycle · Scheduled {rev.scheduledDate}
                    {rev.completedAt ? ` · Completed ${rev.completedAt}` : ''}
                  </div>
                </button>

                <div className="flex items-center gap-2 shrink-0">
                  {rev.status === 'Pending' ? (
                    <button
                      onClick={() => completeRevision(rev.id)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Complete</span>
                    </button>
                  ) : (
                    <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                  )}
                  <button
                    onClick={() => removeRevision(rev.id)}
                    aria-label="Delete revision"
                    className="p-2 text-slate-400 hover:text-rose-500"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Add Revision Modal */}
      {addModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <form
            onSubmit={handleScheduleManual}
            className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#141827] p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-semibold">Schedule Revision</h3>
              <button type="button" onClick={() => setAddModalOpen(false)} className="p-1.5 text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <select
              value={selSubjectId}
              onChange={(e) => {
                setSelSubjectId(e.target.value);
                setSelChapterId('');
              }}
              className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#1B2033] px-3 py-2.5 text-sm"
            >
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
            <select
              value={selChapterId}
              onChange={(e) => setSelChapterId(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#1B2033] px-3 py-2.5 text-sm"
            >
              {modalChapters.map((c) => (
                <option key={c.id} value={c.id}>Ch {c.chapterNumber}: {c.title}</option>
              ))}
            </select>
            <div>
              <label className="block text-xs text-slate-500 mb-1">Review in (days)</label>
              <div className="flex gap-2">
                {[0, 1, 3, 7, 15, 30].map((d) => (
                  <button
                    type="button"
                    key={d}
                    onClick={() => setIntervalDays(d)}
                    className={`flex-1 py-2 rounded-lg text-xs font-mono-tabular border ${
                      intervalDays === d
                        ? 'border-violet-500 bg-violet-500/15 text-violet-500'
                        : 'border-slate-200 dark:border-white/10'
                    }`}
                  >
                    {d === 0 ? 'Today' : `${d}d`}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setAddModalOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-white/10 text-sm">
                Cancel
              </button>
              <button type="submit" className="px-5 py-2 rounded-xl bg-violet-600 text-white text-sm font-medium">
                Schedule
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
