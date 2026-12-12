import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  ChevronRight,
  Edit3,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  computeWeakChapters,
  formatMinutesToHours,
  getChapterCompletion,
  getSubjectCompletion,
} from '../services/analyticsService';
import { formatLocalDate } from '../db/database';
import {
  HSC_SUBJECT_CATALOG,
  createChapterFromSyllabusEntry,
  createChapterFromTemplate,
} from '../data/syllabusData';
import { SubjectIcon } from '../components/SubjectIcon';
import { ProgressRing } from '../components/ProgressRing';
import { Chapter, ChapterStatus, DifficultyLevel, SyllabusVersion } from '../types';

export const SubjectDetailPage: React.FC = () => {
  const { subjectId } = useParams<{ subjectId: string }>();
  const navigate = useNavigate();
  const {
    subjects,
    chapters,
    exams,
    revisions,
    syncSubjectWithSyllabusCatalog,
    addOrUpdateChapter,
    saveManyChapters,
    removeChapter,
    removeSubject,
    pushToast,
  } = useApp();

  const subject = subjects.find((s) => s.id === subjectId);
  const subjectChapters = useMemo(
    () =>
      chapters
        .filter((c) => c.subjectId === subjectId)
        .sort((a, b) => a.chapterNumber - b.chapterNumber),
    [chapters, subjectId]
  );

  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<'number' | 'completion'>('number');
  const [statusFilter, setStatusFilter] = useState<'All' | ChapterStatus>('All');
  const [difficultyFilter, setDifficultyFilter] = useState<'All' | DifficultyLevel>('All');
  const [revisionFilter, setRevisionFilter] = useState<'All' | 'Due'>('All');

  const [addOpen, setAddOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newDifficulty, setNewDifficulty] = useState<DifficultyLevel>('Medium');

  const [editingChapter, setEditingChapter] = useState<Chapter | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmDeleteSubj, setConfirmDeleteSubj] = useState(false);

  useEffect(() => {
    if (!addOpen && !editingChapter && !confirmReset && !confirmDeleteSubj) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setAddOpen(false);
        setEditingChapter(null);
        setConfirmReset(false);
        setConfirmDeleteSubj(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [addOpen, editingChapter, confirmReset, confirmDeleteSubj]);

  const todayStr = formatLocalDate(new Date());

  const stats = useMemo(() => {
    const completion = subject ? getSubjectCompletion(subject.id, chapters) : 0;
    const total = subjectChapters.length;
    const completed = subjectChapters.filter(
      (c) => c.status === 'Completed' || c.status === 'Mastered'
    ).length;
    const inProgress = subjectChapters.filter(
      (c) => c.status === 'In Progress' || c.status === 'Started'
    ).length;
    const remaining = Math.max(0, total - completed);
    const studyMinutes = subjectChapters.reduce((acc, c) => acc + c.timeSpentMinutes, 0);

    const subjExams = exams.filter((e) => e.subjectId === subjectId && e.isCompleted && typeof e.percentage === 'number');
    const chTestScores = subjectChapters.flatMap((c) => c.testHistory.map((t) => t.percentage));
    const allScores = [...subjExams.map((e) => e.percentage as number), ...chTestScores];
    const avgScore = allScores.length
      ? Math.round(allScores.reduce((a, b) => a + b, 0) / allScores.length)
      : null;

    const weakCount = computeWeakChapters(subjectChapters, subjects, revisions).length;
    const pendingRevs = revisions.filter(
      (r) => r.subjectId === subjectId && r.status === 'Pending' && r.scheduledDate <= todayStr
    ).length;

    return { completion, total, completed, inProgress, remaining, studyMinutes, avgScore, weakCount, pendingRevs };
  }, [subject, chapters, subjectChapters, exams, subjectId, subjects, revisions, todayStr]);

  const filteredChapters = useMemo(() => {
    const dueIds = new Set(
      revisions
        .filter((r) => r.subjectId === subjectId && r.status === 'Pending' && r.scheduledDate <= todayStr)
        .map((r) => r.chapterId)
    );

    return subjectChapters
      .filter((ch) => {
        const q = search.toLowerCase();
        const matchesSearch =
          ch.title.toLowerCase().includes(q) ||
          (ch.banglaTitle?.toLowerCase().includes(q) ?? false) ||
          String(ch.chapterNumber).includes(search);
        const matchesStatus = statusFilter === 'All' || ch.status === statusFilter;
        const matchesDiff = difficultyFilter === 'All' || ch.difficulty === difficultyFilter;
        const matchesRev = revisionFilter === 'All' || dueIds.has(ch.id);
        return matchesSearch && matchesStatus && matchesDiff && matchesRev;
      })
      .sort((a, b) => {
        if (sortBy === 'completion') {
          return getChapterCompletion(b) - getChapterCompletion(a);
        }
        return a.chapterNumber - b.chapterNumber;
      });
  }, [subjectChapters, search, statusFilter, difficultyFilter, revisionFilter, sortBy, revisions, subjectId, todayStr]);

  if (!subject) {
    return (
      <div className="os-card p-8 text-center">
        <p className="text-sm text-slate-500">Subject not found.</p>
        <button
          onClick={() => navigate('/subjects')}
          className="os-btn-primary mt-4 px-4 py-2 text-sm"
        >
          Back to Subjects
        </button>
      </div>
    );
  }

  const handleAddChapter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const nextNum = subjectChapters.length
      ? Math.max(...subjectChapters.map((c) => c.chapterNumber)) + 1
      : 1;
    const ch = createChapterFromTemplate(subject.id, nextNum, newTitle.trim(), [], {
      uniqueSuffix: Date.now().toString(36),
      difficulty: newDifficulty,
    });
    await addOrUpdateChapter(ch);
    setNewTitle('');
    setAddOpen(false);
    pushToast({ title: 'Chapter Added', description: ch.title, tone: 'success' });
  };

  const handleSaveRename = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingChapter || !editTitle.trim()) return;
    await addOrUpdateChapter({ ...editingChapter, title: editTitle.trim() }, { skipAutoRevision: true });
    setEditingChapter(null);
    pushToast({ title: 'Chapter Updated', tone: 'success' });
  };

  const handleMove = async (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= subjectChapters.length) return;
    const a = subjectChapters[index];
    const b = subjectChapters[targetIdx];
    await saveManyChapters([
      { ...a, chapterNumber: b.chapterNumber },
      { ...b, chapterNumber: a.chapterNumber },
    ]);
  };

  const handleResetSyllabus = async () => {
    for (const ch of subjectChapters) {
      await removeChapter(ch.id);
    }
    const tpl = HSC_SUBJECT_CATALOG.find((s) => s.code === subject.code);
    if (tpl) {
      const fresh = tpl.chapters.map((c) => createChapterFromSyllabusEntry(subject.id, c));
      if (fresh.length > 0) {
        await saveManyChapters(fresh);
      }
    }
    setConfirmReset(false);
    pushToast({ title: 'Syllabus Restored', description: `${subject.name} restored to default NCTB syllabus.`, tone: 'info' });
  };

  const handleSyllabusVersionChange = async (nextVersion: SyllabusVersion) => {
    await syncSubjectWithSyllabusCatalog(subject.id, nextVersion);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          onClick={() => navigate('/subjects')}
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>My Subjects</span>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          {!subject.isCustom && (
            <select
              aria-label="Syllabus version"
              value={subject.syllabusVersion === 'editable-sample' ? 'nctb-full' : subject.syllabusVersion}
              onChange={(e) => handleSyllabusVersionChange(e.target.value as SyllabusVersion)}
              className="os-input px-3 py-1.5 text-xs font-medium"
            >
              <option value="nctb-full">Version: NCTB Full</option>
              <option value="nctb-short">Version: NCTB Short / Priority</option>
              <option value="custom">Version: Custom</option>
            </select>
          )}
          <button
            onClick={() => setConfirmReset(true)}
            className="os-btn-secondary px-3 py-1.5 text-xs"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Restore Default</span>
          </button>
          <button
            onClick={() => setConfirmDeleteSubj(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-rose-500/30 text-rose-500 text-xs font-medium hover:bg-rose-500/10 transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Delete</span>
          </button>
        </div>
      </div>

      {/* Subject Header & Summary */}
      <div className="os-card os-hero-glow p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="flex items-center gap-4">
            <div
              className="w-14 h-14 rounded-2xl flex items-center justify-center shrink-0 ring-1 ring-inset ring-black/5 dark:ring-white/10"
              style={{ backgroundColor: `${subject.color}20` }}
            >
              <SubjectIcon name={subject.iconName} className="w-7 h-7" color={subject.color} />
            </div>
            <div>
              <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                {subject.name}
              </h1>
              {subject.banglaName && (
                <p className="text-sm text-slate-600 dark:text-slate-300 mt-0.5">
                  {subject.banglaName}
                </p>
              )}
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                {subject.code}
                {subject.nctbCode ? ` (NCTB ${subject.nctbCode})` : ''} · {subject.paper} · {subject.category}
                {subject.isOptional ? ' · Optional 4th Subject' : ''}
                {subject.verificationStatus === 'verified' ? ' · Verified NCTB TOC' : ''}
                {subject.verificationStatus === 'partial' ? ' · Edition Note Applies' : ''}
                {subject.verificationStatus === 'unverified' ? ' · UNVERIFIED' : ''}
              </p>
              {subject.editionNote && (
                <p className="text-xs text-amber-600 dark:text-amber-400 mt-1">
                  {subject.editionNote}
                </p>
              )}
              {subject.source && !subject.editionNote && (
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  Source: {subject.source}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-4 self-start md:self-auto">
            <div className="hidden sm:block">
              <ProgressRing value={stats.completion} size={74} strokeWidth={7} />
            </div>
            <button
              onClick={() => setAddOpen(true)}
              className="os-btn-primary px-4 py-2.5 text-sm"
            >
              <Plus className="w-4 h-4" />
              <span>Add Chapter</span>
            </button>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-4 pt-5 border-t border-slate-100 dark:border-white/[0.08]">
          <div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">Completion</div>
            <div className="font-mono-tabular text-lg font-bold mt-0.5">{stats.completion}%</div>
          </div>
          <div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">Total Chapters</div>
            <div className="font-mono-tabular text-lg font-bold mt-0.5">{stats.total}</div>
          </div>
          <div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">Completed</div>
            <div className="font-mono-tabular text-lg font-bold text-emerald-500 mt-0.5">{stats.completed}</div>
          </div>
          <div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">In Progress</div>
            <div className="font-mono-tabular text-lg font-bold mt-0.5">{stats.inProgress}</div>
          </div>
          <div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">Study Time</div>
            <div className="font-mono-tabular text-lg font-bold mt-0.5">{formatMinutesToHours(stats.studyMinutes)}</div>
          </div>
          <div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">Avg Test Score</div>
            <div className="font-mono-tabular text-lg font-bold mt-0.5">
              {stats.avgScore !== null ? `${stats.avgScore}%` : '—'}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">Weak / Rev Due</div>
            <div className="font-mono-tabular text-lg font-bold text-amber-500 mt-0.5">
              {stats.weakCount} / {stats.pendingRevs}
            </div>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search chapters..."
            className="os-input w-full pl-10 pr-4 py-2 text-sm"
          />
        </div>
        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as 'number' | 'completion')}
          className="os-input px-3 py-2 text-xs font-medium"
        >
          <option value="number">Sort: Chapter #</option>
          <option value="completion">Sort: Completion %</option>
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'All' | ChapterStatus)}
          className="os-input px-3 py-2 text-xs font-medium"
        >
          <option value="All">Status: All</option>
          {['Not Started', 'Started', 'In Progress', 'Completed', 'Needs Revision', 'Mastered'].map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
        <select
          value={difficultyFilter}
          onChange={(e) => setDifficultyFilter(e.target.value as 'All' | DifficultyLevel)}
          className="os-input px-3 py-2 text-xs font-medium"
        >
          <option value="All">Difficulty: All</option>
          <option value="Easy">Easy</option>
          <option value="Medium">Medium</option>
          <option value="Hard">Hard</option>
        </select>
        <select
          value={revisionFilter}
          onChange={(e) => setRevisionFilter(e.target.value as 'All' | 'Due')}
          className="os-input px-3 py-2 text-xs font-medium"
        >
          <option value="All">Revisions: All</option>
          <option value="Due">Revision Due Now</option>
        </select>
      </div>

      {/* Chapter List */}
      <div className="os-card divide-y divide-slate-100 dark:divide-white/[0.06] overflow-hidden">
        {filteredChapters.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No chapters match these filters.
          </div>
        ) : (
          filteredChapters.map((ch, idx) => {
            const pct = getChapterCompletion(ch);
            return (
              <div
                key={ch.id}
                className="p-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/80 dark:hover:bg-white/[0.02] transition-colors"
              >
                <button
                  onClick={() => navigate(`/chapters/${ch.id}`)}
                  className="flex-1 text-left min-w-0 group"
                >
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-mono-tabular font-medium">Ch {ch.chapterNumber}</span>
                    <span aria-hidden="true">·</span>
                    <span
                      className={
                        ch.status === 'Completed' || ch.status === 'Mastered'
                          ? 'text-emerald-600 dark:text-emerald-400 font-medium'
                          : ch.status === 'Needs Revision'
                            ? 'text-amber-600 dark:text-amber-400 font-medium'
                            : ''
                      }
                    >
                      {ch.status}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{ch.difficulty}</span>
                    {ch.topics.length > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{ch.topics.length} topics</span>
                      </>
                    )}
                    {ch.timeSpentMinutes > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{formatMinutesToHours(ch.timeSpentMinutes)}</span>
                      </>
                    )}
                  </div>
                  <div className="mt-1 flex items-center gap-1.5 text-base font-medium text-slate-900 dark:text-white group-hover:text-violet-600 dark:group-hover:text-violet-300 transition-colors">
                    <span className="truncate">{ch.title}</span>
                    <ChevronRight className="w-4 h-4 text-slate-400 opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
                  </div>
                  {ch.banglaTitle && (
                    <div className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                      {ch.banglaTitle}
                    </div>
                  )}
                </button>

                <div className="flex items-center gap-3 shrink-0">
                  <div className="w-28">
                    <div className="flex justify-between text-[11px] font-mono-tabular text-slate-500 mb-1">
                      <span>{ch.tasks.filter((t) => t.completed).length}/{ch.tasks.length}</span>
                      <span>{pct}%</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-100 dark:bg-white/10 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{ width: `${pct}%`, backgroundColor: subject.color }}
                      />
                    </div>
                  </div>

                  {sortBy === 'number' && !search && statusFilter === 'All' && (
                    <div className="flex items-center">
                      <button
                        onClick={() => handleMove(idx, -1)}
                        disabled={idx === 0}
                        aria-label="Move chapter up"
                        className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 disabled:opacity-30"
                      >
                        <ArrowUp className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleMove(idx, 1)}
                        disabled={idx === filteredChapters.length - 1}
                        aria-label="Move chapter down"
                        className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 disabled:opacity-30"
                      >
                        <ArrowDown className="w-4 h-4" />
                      </button>
                    </div>
                  )}

                  <button
                    onClick={() => {
                      setEditingChapter(ch);
                      setEditTitle(ch.title);
                    }}
                    aria-label="Rename chapter"
                    className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/5"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={async () => {
                      await removeChapter(ch.id);
                      pushToast({ title: 'Chapter Removed', tone: 'info' });
                    }}
                    aria-label="Delete chapter"
                    className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Add Chapter Modal */}
      {addOpen && (
        <div className="os-modal-backdrop" onClick={() => setAddOpen(false)}>
          <form
            onSubmit={handleAddChapter}
            onClick={(e) => e.stopPropagation()}
            className="os-modal-panel max-w-md p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-semibold">Add Chapter</h3>
              <button type="button" onClick={() => setAddOpen(false)} className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200">
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              type="text"
              required
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Chapter title"
              className="os-input w-full px-3 py-2.5 text-sm"
            />
            <select
              value={newDifficulty}
              onChange={(e) => setNewDifficulty(e.target.value as DifficultyLevel)}
              className="os-input w-full px-3 py-2.5 text-sm"
            >
              <option value="Easy">Difficulty: Easy</option>
              <option value="Medium">Difficulty: Medium</option>
              <option value="Hard">Difficulty: Hard</option>
            </select>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setAddOpen(false)} className="os-btn-secondary px-4 py-2 text-sm">
                Cancel
              </button>
              <button type="submit" className="os-btn-primary px-5 py-2 text-sm">
                Add Chapter
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Rename Chapter Modal */}
      {editingChapter && (
        <div className="os-modal-backdrop" onClick={() => setEditingChapter(null)}>
          <form
            onSubmit={handleSaveRename}
            onClick={(e) => e.stopPropagation()}
            className="os-modal-panel max-w-md p-6 space-y-4"
          >
            <h3 className="font-display text-lg font-semibold">Rename Chapter</h3>
            <input
              type="text"
              required
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              className="os-input w-full px-3 py-2.5 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEditingChapter(null)} className="os-btn-secondary px-4 py-2 text-sm">
                Cancel
              </button>
              <button type="submit" className="os-btn-primary px-5 py-2 text-sm">
                Save
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Confirm Reset Syllabus */}
      {confirmReset && (
        <div className="os-modal-backdrop" onClick={() => setConfirmReset(false)}>
          <div onClick={(e) => e.stopPropagation()} className="os-modal-panel max-w-sm p-6">
            <h3 className="font-display text-lg font-semibold">Restore Default NCTB Syllabus?</h3>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
              This replaces the chapter list for {subject.name} with the default NCTB syllabus and clears progress for this subject only.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button onClick={() => setConfirmReset(false)} className="os-btn-secondary px-4 py-2 text-sm">
                Cancel
              </button>
              <button onClick={handleResetSyllabus} className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-sm font-medium">
                Restore Default
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Delete Subject */}
      {confirmDeleteSubj && (
        <div className="os-modal-backdrop" onClick={() => setConfirmDeleteSubj(false)}>
          <div onClick={(e) => e.stopPropagation()} className="os-modal-panel max-w-sm p-6">
            <h3 className="font-display text-lg font-semibold">Delete {subject.name}?</h3>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
              All chapters and notes inside this subject will be permanently deleted.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button onClick={() => setConfirmDeleteSubj(false)} className="os-btn-secondary px-4 py-2 text-sm">
                Cancel
              </button>
              <button
                onClick={async () => {
                  await removeSubject(subject.id);
                  navigate('/subjects');
                }}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-sm font-medium"
              >
                Delete Subject
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
