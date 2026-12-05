import React, { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Bookmark,
  CheckCircle2,
  ExternalLink,
  Image as ImageIcon,
  Plus,
  Trash2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  formatMinutesToHours,
  getChapterCompletion,
} from '../services/analyticsService';
import { formatLocalDate } from '../db/database';
import {
  Chapter,
  ChapterResource,
  ChapterStageStatus,
  ChapterStatus,
  DifficultyLevel,
  ExamType,
} from '../types';

export const ChapterDetailPage: React.FC = () => {
  const { chapterId } = useParams<{ chapterId: string }>();
  const navigate = useNavigate();
  const { chapters, subjects, revisions, addOrUpdateChapter, pushToast } = useApp();

  const chapter = chapters.find((c) => c.id === chapterId);
  const subject = subjects.find((s) => s.id === chapter?.subjectId);

  const [celebrating, setCelebrating] = useState(false);
  const [newTaskLabel, setNewTaskLabel] = useState('');
  const [newTopicTitle, setNewTopicTitle] = useState('');
  const [subtopicInputs, setSubtopicInputs] = useState<Record<string, string>>({});
  const [newBookmark, setNewBookmark] = useState('');
  const [newCheckNote, setNewCheckNote] = useState('');

  // Resource form
  const [resType, setResType] = useState<ChapterResource['type']>('youtube');
  const [resTitle, setResTitle] = useState('');
  const [resUrl, setResUrl] = useState('');

  // Test form
  const [testDate, setTestDate] = useState(formatLocalDate(new Date()));
  const [testType, setTestType] = useState<ExamType>('Chapter Test');
  const [totalMarks, setTotalMarks] = useState(50);
  const [obtainedMarks, setObtainedMarks] = useState(40);
  const [mistakes, setMistakes] = useState('');
  const [weakTopics, setWeakTopics] = useState('');
  const [improvementNotes, setImprovementNotes] = useState('');

  if (!chapter) {
    return (
      <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#141827] p-8 text-center">
        <p className="text-sm text-slate-500">Chapter not found.</p>
        <button onClick={() => navigate('/subjects')} className="mt-4 px-4 py-2 rounded-xl bg-violet-600 text-white text-sm">
          Back to Subjects
        </button>
      </div>
    );
  }

  const completion = getChapterCompletion(chapter);
  const chapterRevisions = revisions
    .filter((r) => r.chapterId === chapter.id)
    .sort((a, b) => a.scheduledDate.localeCompare(b.scheduledDate));

  const saveUpdate = async (next: Chapter) => {
    const prevDone = chapter.status === 'Completed' || chapter.status === 'Mastered';
    await addOrUpdateChapter(next);
    const required = next.tasks.filter((t) => t.required);
    const nowDone =
      next.manualStatusOverride === 'Completed' ||
      next.manualStatusOverride === 'Mastered' ||
      (required.length > 0 && required.every((t) => t.completed));

    if (!prevDone && nowDone) {
      setCelebrating(true);
      window.setTimeout(() => setCelebrating(false), 3200);
    }
  };

  const toggleTask = (taskId: string) => {
    const nextTasks = chapter.tasks.map((t) =>
      t.id === taskId ? { ...t, completed: !t.completed } : t
    );
    saveUpdate({ ...chapter, tasks: nextTasks });
  };

  const addCustomTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskLabel.trim()) return;
    const nextTasks = [
      ...chapter.tasks,
      {
        id: `task-${Date.now()}`,
        label: newTaskLabel.trim(),
        completed: false,
        required: true,
      },
    ];
    setNewTaskLabel('');
    saveUpdate({ ...chapter, tasks: nextTasks });
  };

  const addTopic = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTopicTitle.trim()) return;
    const nextTopics = [
      ...chapter.topics,
      {
        id: `tp-${Date.now()}`,
        title: newTopicTitle.trim(),
        completed: false,
        subtopics: [],
      },
    ];
    setNewTopicTitle('');
    saveUpdate({ ...chapter, topics: nextTopics });
  };

  const addSubtopic = (topicId: string) => {
    const txt = (subtopicInputs[topicId] ?? '').trim();
    if (!txt) return;
    const nextTopics = chapter.topics.map((tp) =>
      tp.id === topicId
        ? {
            ...tp,
            subtopics: [
              ...tp.subtopics,
              { id: `sub-${Date.now()}`, title: txt, completed: false },
            ],
          }
        : tp
    );
    setSubtopicInputs((prev) => ({ ...prev, [topicId]: '' }));
    saveUpdate({ ...chapter, topics: nextTopics });
  };

  const addResource = (e: React.FormEvent) => {
    e.preventDefault();
    if (!resTitle.trim() || !resUrl.trim()) return;
    const item: ChapterResource = {
      id: `res-${Date.now()}`,
      type: resType,
      title: resTitle.trim(),
      url: resUrl.trim(),
      addedAt: new Date().toISOString(),
    };
    setResTitle('');
    setResUrl('');
    saveUpdate({ ...chapter, resources: [...chapter.resources, item] });
  };

  const handleImageAttachment = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      pushToast({ title: 'Image too large', description: 'Keep attached images under 2MB.', tone: 'warning' });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const item: ChapterResource = {
        id: `img-${Date.now()}`,
        type: 'image',
        title: file.name,
        url: dataUrl,
        addedAt: new Date().toISOString(),
      };
      saveUpdate({ ...chapter, resources: [...chapter.resources, item] });
      pushToast({ title: 'Image Attached Offline', tone: 'success' });
    };
    reader.readAsDataURL(file);
  };

  const handleRecordTest = (e: React.FormEvent) => {
    e.preventDefault();
    const pct = totalMarks > 0 ? Math.round((obtainedMarks / totalMarks) * 100) : 0;
    const record = {
      id: `ctest-${Date.now()}`,
      date: testDate,
      examType: testType,
      totalMarks,
      obtainedMarks,
      percentage: pct,
      mistakes: mistakes.trim(),
      weakTopics: weakTopics.trim(),
      improvementNotes: improvementNotes.trim(),
    };
    const next: Chapter = {
      ...chapter,
      latestTestScore: pct,
      mcqScore: testType === 'MCQ' ? obtainedMarks : chapter.mcqScore,
      cqScore: testType === 'CQ' ? obtainedMarks : chapter.cqScore,
      testStatus: 'Done',
      testHistory: [record, ...chapter.testHistory],
    };
    setMistakes('');
    setWeakTopics('');
    setImprovementNotes('');
    saveUpdate(next);
    pushToast({ title: 'Test Recorded', description: `${pct}% (${obtainedMarks}/${totalMarks})`, tone: 'success' });
  };

  const stageItems: Array<{
    key: keyof Pick<
      Chapter,
      'readingStatus' | 'lectureStatus' | 'notesStatus' | 'mcqStatus' | 'cqStatus' | 'testStatus' | 'revisionStatus'
    >;
    label: string;
  }> = [
    { key: 'readingStatus', label: 'Reading' },
    { key: 'lectureStatus', label: 'Lecture' },
    { key: 'notesStatus', label: 'Notes' },
    { key: 'mcqStatus', label: 'MCQ' },
    { key: 'cqStatus', label: 'CQ' },
    { key: 'testStatus', label: 'Chapter Test' },
    { key: 'revisionStatus', label: 'Revision' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          onClick={() => navigate(subject ? `/subjects/${subject.id}` : '/subjects')}
          className="inline-flex items-center gap-2 text-sm text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{subject?.name ?? 'Subjects'}</span>
        </button>

        <button
          onClick={() => saveUpdate({ ...chapter, isWeakManual: !chapter.isWeakManual })}
          className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-medium transition-colors ${
            chapter.isWeakManual
              ? 'border-amber-500/40 bg-amber-500/12 text-amber-600 dark:text-amber-400'
              : 'border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300'
          }`}
        >
          <AlertTriangle className="w-3.5 h-3.5" />
          <span>{chapter.isWeakManual ? 'Marked as Weak Chapter' : 'Mark as Weak Chapter'}</span>
        </button>
      </div>

      {/* Subtle Completion Celebration Banner */}
      {celebrating && (
        <div className="animate-subtle-pop rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4 flex items-center gap-3 text-emerald-700 dark:text-emerald-300">
          <CheckCircle2 className="w-5 h-5 shrink-0" />
          <div className="text-sm font-medium">
            Chapter Completed — all required milestones checked and spaced revision scheduled.
          </div>
        </div>
      )}

      {/* Chapter Header */}
      <div className="rounded-2xl border border-slate-200 dark:border-white/8 bg-white dark:bg-[#141827] p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {subject?.shortName} · Chapter {chapter.chapterNumber} · Time spent:{' '}
              {formatMinutesToHours(chapter.timeSpentMinutes)}
              {typeof chapter.estimatedMinutes === 'number'
                ? ` · Est. ${formatMinutesToHours(chapter.estimatedMinutes)}`
                : ''}
              {chapter.isShortSyllabus ? ' · Short Syllabus' : ''}
            </p>
            <h1 className="mt-1 font-display text-2xl font-bold text-slate-900 dark:text-white">
              {chapter.title}
            </h1>
            {chapter.banglaTitle && (
              <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-300">
                {chapter.banglaTitle}
              </p>
            )}
          </div>
          <div className="flex items-center gap-4">
            <div className="text-right">
              <div className="font-mono-tabular text-2xl font-bold text-violet-600 dark:text-violet-400">
                {completion}%
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">{chapter.status}</div>
            </div>
          </div>
        </div>

        <div className="mt-4 h-2 rounded-full bg-slate-100 dark:bg-white/10 overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-violet-500 to-sky-400 transition-all duration-300"
            style={{ width: `${completion}%` }}
          />
        </div>

        {/* Understanding, Difficulty, Manual Override */}
        <div className="mt-6 pt-5 border-t border-slate-100 dark:border-white/8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1.5">
              Understanding Level ({chapter.understandingLevel}/5)
            </label>
            <div className="flex gap-1.5">
              {[1, 2, 3, 4, 5].map((lvl) => (
                <button
                  key={lvl}
                  onClick={() => saveUpdate({ ...chapter, understandingLevel: lvl as 1 | 2 | 3 | 4 | 5 })}
                  className={`flex-1 py-1.5 rounded-lg text-xs font-mono-tabular font-semibold border ${
                    chapter.understandingLevel >= lvl
                      ? 'border-violet-500 bg-violet-500/15 text-violet-600 dark:text-violet-300'
                      : 'border-slate-200 dark:border-white/10 text-slate-400'
                  }`}
                >
                  {lvl}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1.5">Difficulty</label>
            <select
              value={chapter.difficulty}
              onChange={(e) => saveUpdate({ ...chapter, difficulty: e.target.value as DifficultyLevel })}
              className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#1B2033] px-3 py-2 text-xs font-medium"
            >
              <option value="Easy">Easy</option>
              <option value="Medium">Medium</option>
              <option value="Hard">Hard</option>
            </select>
          </div>

          <div>
            <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1.5">Status Override</label>
            <select
              value={chapter.manualStatusOverride ?? ''}
              onChange={(e) =>
                saveUpdate({
                  ...chapter,
                  manualStatusOverride: (e.target.value || undefined) as ChapterStatus | undefined,
                })
              }
              className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#1B2033] px-3 py-2 text-xs font-medium"
            >
              <option value="">Auto-calculate from tasks</option>
              {['Not Started', 'Started', 'In Progress', 'Completed', 'Needs Revision', 'Mastered'].map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1.5">
              Completion % Override
            </label>
            <input
              type="number"
              min={0}
              max={100}
              placeholder="Auto"
              value={chapter.manualCompletionOverride ?? ''}
              onChange={(e) =>
                saveUpdate({
                  ...chapter,
                  manualCompletionOverride: e.target.value === '' ? undefined : Number(e.target.value),
                })
              }
              className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#1B2033] px-3 py-2 text-xs font-mono-tabular"
            />
          </div>
        </div>

        {/* 7 Stage Statuses */}
        <div className="mt-5 pt-4 border-t border-slate-100 dark:border-white/8 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
          {stageItems.map((st) => (
            <div key={st.key}>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mb-1">{st.label}</div>
              <select
                value={chapter[st.key]}
                onChange={(e) => saveUpdate({ ...chapter, [st.key]: e.target.value as ChapterStageStatus })}
                className="w-full rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#1B2033] px-2 py-1.5 text-xs"
              >
                <option value="Pending">Pending</option>
                <option value="In Progress">In Progress</option>
                <option value="Done">Done</option>
              </select>
            </div>
          ))}
        </div>
      </div>

      {/* Tasks & Topics Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Task Checklist */}
        <div className="rounded-2xl border border-slate-200 dark:border-white/8 bg-white dark:bg-[#141827] p-6">
          <h2 className="font-display text-base font-semibold">Chapter Tasks</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Completing all required tasks automatically marks this chapter as Completed.
          </p>

          <div className="mt-4 space-y-2">
            {chapter.tasks.map((task) => (
              <div
                key={task.id}
                className="flex items-center justify-between gap-2 p-2.5 rounded-xl border border-slate-200 dark:border-white/8 bg-slate-50 dark:bg-[#1B2033]"
              >
                <label className="flex items-center gap-3 flex-1 cursor-pointer min-w-0">
                  <input
                    type="checkbox"
                    checked={task.completed}
                    onChange={() => toggleTask(task.id)}
                    className="w-4 h-4 accent-violet-600 rounded"
                  />
                  <span
                    className={`text-sm truncate ${
                      task.completed ? 'line-through text-slate-400' : 'text-slate-800 dark:text-slate-100'
                    }`}
                  >
                    {task.label}
                  </span>
                </label>
                <button
                  onClick={() =>
                    saveUpdate({
                      ...chapter,
                      tasks: chapter.tasks.filter((t) => t.id !== task.id),
                    })
                  }
                  aria-label="Remove task"
                  className="p-1 text-slate-400 hover:text-rose-500"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>

          <form onSubmit={addCustomTask} className="mt-4 flex gap-2">
            <input
              type="text"
              value={newTaskLabel}
              onChange={(e) => setNewTaskLabel(e.target.value)}
              placeholder="Add custom chapter task..."
              className="flex-1 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#1B2033] px-3 py-2 text-sm"
            />
            <button
              type="submit"
              className="px-3.5 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-medium"
            >
              Add
            </button>
          </form>
        </div>

        {/* Topics & Subtopics */}
        <div className="rounded-2xl border border-slate-200 dark:border-white/8 bg-white dark:bg-[#141827] p-6">
          <h2 className="font-display text-base font-semibold">Topics & Subtopics</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {chapter.topics.filter((t) => t.completed).length}/{chapter.topics.length} topics completed
          </p>

          {(chapter.objectives?.length || chapter.concepts?.length) ? (
            <div className="mt-3 p-3 rounded-xl border border-slate-200 dark:border-white/8 bg-slate-50 dark:bg-[#1B2033] space-y-1.5 text-xs">
              {chapter.objectives && chapter.objectives.length > 0 && (
                <div className="text-slate-700 dark:text-slate-300">
                  <span className="font-semibold text-slate-900 dark:text-white">Learning Goal: </span>
                  {chapter.objectives.join(' · ')}
                </div>
              )}
              {chapter.concepts && chapter.concepts.length > 0 && (
                <div className="text-slate-600 dark:text-slate-400">
                  <span className="font-semibold text-slate-800 dark:text-slate-200">Key Concepts: </span>
                  {chapter.concepts.join(' · ')}
                </div>
              )}
            </div>
          ) : null}

          <div className="mt-4 space-y-3 max-h-96 overflow-y-auto pr-1">
            {chapter.topics.map((tp) => (
              <div
                key={tp.id}
                className="p-3 rounded-xl border border-slate-200 dark:border-white/8 bg-slate-50 dark:bg-[#1B2033]"
              >
                <div className="flex items-center justify-between gap-2">
                  <label className="flex items-center gap-2.5 cursor-pointer flex-1 min-w-0">
                    <input
                      type="checkbox"
                      checked={tp.completed}
                      onChange={() =>
                        saveUpdate({
                          ...chapter,
                          topics: chapter.topics.map((x) =>
                            x.id === tp.id ? { ...x, completed: !x.completed } : x
                          ),
                        })
                      }
                      className="w-4 h-4 accent-violet-600"
                    />
                    <span className={`text-sm font-medium ${tp.completed ? 'line-through text-slate-400' : ''}`}>
                      {tp.title}
                    </span>
                  </label>
                  <button
                    onClick={() =>
                      saveUpdate({
                        ...chapter,
                        topics: chapter.topics.filter((x) => x.id !== tp.id),
                      })
                    }
                    className="p-1 text-slate-400 hover:text-rose-500"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                {tp.subtopics.length > 0 && (
                  <div className="mt-2 pl-6 space-y-1">
                    {tp.subtopics.map((st) => (
                      <label key={st.id} className="flex items-center gap-2 text-xs cursor-pointer">
                        <input
                          type="checkbox"
                          checked={st.completed}
                          onChange={() =>
                            saveUpdate({
                              ...chapter,
                              topics: chapter.topics.map((x) =>
                                x.id === tp.id
                                  ? {
                                      ...x,
                                      subtopics: x.subtopics.map((sub) =>
                                        sub.id === st.id ? { ...sub, completed: !sub.completed } : sub
                                      ),
                                    }
                                  : x
                              ),
                            })
                          }
                          className="accent-violet-600"
                        />
                        <span className={st.completed ? 'line-through text-slate-400' : ''}>{st.title}</span>
                      </label>
                    ))}
                  </div>
                )}

                <div className="mt-2 pl-6 flex gap-1.5">
                  <input
                    type="text"
                    value={subtopicInputs[tp.id] ?? ''}
                    onChange={(e) => setSubtopicInputs((p) => ({ ...p, [tp.id]: e.target.value }))}
                    placeholder="Add subtopic..."
                    className="flex-1 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#141827] px-2.5 py-1 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => addSubtopic(tp.id)}
                    className="px-2.5 py-1 rounded-lg bg-slate-200 dark:bg-white/10 text-xs font-medium"
                  >
                    +
                  </button>
                </div>
              </div>
            ))}
          </div>

          <form onSubmit={addTopic} className="mt-4 flex gap-2">
            <input
              type="text"
              value={newTopicTitle}
              onChange={(e) => setNewTopicTitle(e.target.value)}
              placeholder="Add new topic..."
              className="flex-1 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#1B2033] px-3 py-2 text-sm"
            />
            <button type="submit" className="px-3.5 py-2 rounded-xl bg-violet-600 text-white text-sm font-medium">
              Add
            </button>
          </form>
        </div>
      </div>

      {/* Notes, Formulas, Definitions, Bookmarks, Resources */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-slate-200 dark:border-white/8 bg-white dark:bg-[#141827] p-6 space-y-4">
          <h2 className="font-display text-base font-semibold">Study Notes, Formulas & Definitions</h2>

          <div>
            <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
              Personal Study Notes (Offline)
            </label>
            <textarea
              rows={4}
              value={chapter.notes}
              onChange={(e) => saveUpdate({ ...chapter, notes: e.target.value })}
              placeholder="Write key concepts, board question patterns, or summary points..."
              className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#1B2033] p-3 text-sm"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                Important Formulas
              </label>
              <textarea
                rows={3}
                value={chapter.formulas}
                onChange={(e) => saveUpdate({ ...chapter, formulas: e.target.value })}
                placeholder="F = ma, PV = nRT..."
                className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#1B2033] p-3 text-xs font-mono-tabular"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                Important Definitions
              </label>
              <textarea
                rows={3}
                value={chapter.definitions}
                onChange={(e) => saveUpdate({ ...chapter, definitions: e.target.value })}
                placeholder="Key textbook definitions..."
                className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#1B2033] p-3 text-xs"
              />
            </div>
          </div>

          {/* Checklist Notes */}
          <div>
            <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
              Quick Checklist Notes
            </label>
            <div className="space-y-1.5 mb-2">
              {chapter.checklistNotes.map((cn) => (
                <div key={cn.id} className="flex items-center justify-between text-xs">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={cn.checked}
                      onChange={() =>
                        saveUpdate({
                          ...chapter,
                          checklistNotes: chapter.checklistNotes.map((x) =>
                            x.id === cn.id ? { ...x, checked: !x.checked } : x
                          ),
                        })
                      }
                      className="accent-violet-600"
                    />
                    <span className={cn.checked ? 'line-through text-slate-400' : ''}>{cn.text}</span>
                  </label>
                  <button
                    onClick={() =>
                      saveUpdate({
                        ...chapter,
                        checklistNotes: chapter.checklistNotes.filter((x) => x.id !== cn.id),
                      })
                    }
                    className="text-slate-400 hover:text-rose-500"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={newCheckNote}
                onChange={(e) => setNewCheckNote(e.target.value)}
                placeholder="Add checklist reminder..."
                className="flex-1 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#1B2033] px-3 py-1.5 text-xs"
              />
              <button
                type="button"
                onClick={() => {
                  if (!newCheckNote.trim()) return;
                  saveUpdate({
                    ...chapter,
                    checklistNotes: [
                      ...chapter.checklistNotes,
                      { id: `cn-${Date.now()}`, text: newCheckNote.trim(), checked: false },
                    ],
                  });
                  setNewCheckNote('');
                }}
                className="px-3 py-1.5 rounded-xl bg-slate-200 dark:bg-white/10 text-xs font-medium"
              >
                Add
              </button>
            </div>
          </div>
        </div>

        {/* Bookmarks & Resources */}
        <div className="rounded-2xl border border-slate-200 dark:border-white/8 bg-white dark:bg-[#141827] p-6 space-y-5">
          <div>
            <h2 className="font-display text-base font-semibold">Bookmarks & Resources</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Save YouTube lectures, PDF links, document references, and offline image notes.
            </p>
          </div>

          {/* Bookmarks */}
          <div>
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">Bookmarks</div>
            <div className="space-y-1.5 mb-2">
              {chapter.bookmarks.map((bm, i) => (
                <div key={i} className="flex items-center justify-between text-xs p-2 rounded-lg bg-slate-50 dark:bg-[#1B2033]">
                  <span className="flex items-center gap-2 truncate">
                    <Bookmark className="w-3.5 h-3.5 text-violet-500 shrink-0" />
                    <span className="truncate">{bm}</span>
                  </span>
                  <button
                    onClick={() =>
                      saveUpdate({ ...chapter, bookmarks: chapter.bookmarks.filter((_, idx) => idx !== i) })
                    }
                    className="text-slate-400 hover:text-rose-500"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={newBookmark}
                onChange={(e) => setNewBookmark(e.target.value)}
                placeholder="Page ref or topic bookmark..."
                className="flex-1 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#1B2033] px-3 py-2 text-xs"
              />
              <button
                type="button"
                onClick={() => {
                  if (!newBookmark.trim()) return;
                  saveUpdate({ ...chapter, bookmarks: [...chapter.bookmarks, newBookmark.trim()] });
                  setNewBookmark('');
                }}
                className="px-3 py-2 rounded-xl bg-slate-200 dark:bg-white/10 text-xs font-medium"
              >
                Bookmark
              </button>
            </div>
          </div>

          {/* Resources List */}
          <div className="space-y-2">
            {chapter.resources.map((res) => (
              <div
                key={res.id}
                className="p-2.5 rounded-xl border border-slate-200 dark:border-white/8 bg-slate-50 dark:bg-[#1B2033] flex items-center justify-between gap-2"
              >
                <div className="min-w-0 flex items-center gap-2.5">
                  {res.type === 'image' && (
                    <img
                      src={res.url}
                      alt={res.title}
                      className="w-10 h-10 rounded-lg object-cover shrink-0"
                    />
                  )}
                  <div className="min-w-0">
                    <div className="text-xs font-medium truncate">{res.title}</div>
                    <div className="text-[11px] text-slate-500 uppercase">{res.type}</div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {res.type !== 'image' && (
                    <a
                      href={res.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-1.5 text-sky-500 hover:text-sky-400"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                  <button
                    onClick={() =>
                      saveUpdate({
                        ...chapter,
                        resources: chapter.resources.filter((r) => r.id !== res.id),
                      })
                    }
                    className="p-1.5 text-slate-400 hover:text-rose-500"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <form onSubmit={addResource} className="space-y-2 pt-2 border-t border-slate-100 dark:border-white/8">
            <div className="grid grid-cols-3 gap-2">
              <select
                value={resType}
                onChange={(e) => setResType(e.target.value as ChapterResource['type'])}
                className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#1B2033] px-2.5 py-2 text-xs"
              >
                <option value="youtube">YouTube</option>
                <option value="pdf">PDF Link</option>
                <option value="link">Doc Ref</option>
              </select>
              <input
                type="text"
                value={resTitle}
                onChange={(e) => setResTitle(e.target.value)}
                placeholder="Resource title"
                className="col-span-2 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#1B2033] px-3 py-2 text-xs"
              />
            </div>
            <div className="flex gap-2">
              <input
                type="url"
                value={resUrl}
                onChange={(e) => setResUrl(e.target.value)}
                placeholder="https://..."
                className="flex-1 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#1B2033] px-3 py-2 text-xs"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-violet-600 text-white text-xs font-medium"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add</span>
              </button>
              <label className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 text-xs font-medium cursor-pointer hover:bg-slate-100 dark:hover:bg-white/5">
                <ImageIcon className="w-3.5 h-3.5" />
                <span>Image</span>
                <input type="file" accept="image/*" onChange={handleImageAttachment} className="hidden" />
              </label>
            </div>
          </form>
        </div>
      </div>

      {/* Chapter Test Recording & Revision Schedule */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-slate-200 dark:border-white/8 bg-white dark:bg-[#141827] p-6 space-y-4">
          <h2 className="font-display text-base font-semibold">Record Chapter Test / MCQ / CQ</h2>
          <form onSubmit={handleRecordTest} className="space-y-3">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <input
                type="date"
                value={testDate}
                onChange={(e) => setTestDate(e.target.value)}
                className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#1B2033] px-2.5 py-2 text-xs"
              />
              <select
                value={testType}
                onChange={(e) => setTestType(e.target.value as ExamType)}
                className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#1B2033] px-2.5 py-2 text-xs"
              >
                {['Chapter Test', 'MCQ', 'CQ', 'Model Test'].map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
              <input
                type="number"
                min={1}
                value={obtainedMarks}
                onChange={(e) => setObtainedMarks(Number(e.target.value))}
                placeholder="Obtained"
                className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#1B2033] px-2.5 py-2 text-xs font-mono-tabular"
              />
              <input
                type="number"
                min={1}
                value={totalMarks}
                onChange={(e) => setTotalMarks(Number(e.target.value))}
                placeholder="Total"
                className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#1B2033] px-2.5 py-2 text-xs font-mono-tabular"
              />
            </div>
            <input
              type="text"
              value={mistakes}
              onChange={(e) => setMistakes(e.target.value)}
              placeholder="Mistakes made (e.g., sign error in derivation)"
              className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#1B2033] px-3 py-2 text-xs"
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="text"
                value={weakTopics}
                onChange={(e) => setWeakTopics(e.target.value)}
                placeholder="Weak topics"
                className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#1B2033] px-3 py-2 text-xs"
              />
              <input
                type="text"
                value={improvementNotes}
                onChange={(e) => setImprovementNotes(e.target.value)}
                placeholder="Improvement notes"
                className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#1B2033] px-3 py-2 text-xs"
              />
            </div>
            <button type="submit" className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-medium">
              Save Test Score
            </button>
          </form>

          {chapter.testHistory.length > 0 && (
            <div className="pt-3 border-t border-slate-100 dark:border-white/8 space-y-2 max-h-52 overflow-y-auto">
              {chapter.testHistory.map((th) => (
                <div key={th.id} className="p-3 rounded-xl bg-slate-50 dark:bg-[#1B2033] text-xs">
                  <div className="flex justify-between font-medium">
                    <span>{th.examType} · {th.date}</span>
                    <span className="font-mono-tabular text-violet-500">
                      {th.obtainedMarks}/{th.totalMarks} ({th.percentage}%)
                    </span>
                  </div>
                  {th.mistakes && <div className="mt-1 text-slate-500">Mistakes: {th.mistakes}</div>}
                  {th.weakTopics && <div className="text-slate-500">Weak: {th.weakTopics}</div>}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Revision Schedule */}
        <div className="rounded-2xl border border-slate-200 dark:border-white/8 bg-white dark:bg-[#141827] p-6">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-display text-base font-semibold">Revision Schedule</h2>
            <button
              onClick={() => navigate('/revisions')}
              className="text-xs font-medium text-violet-600 dark:text-violet-400 hover:underline"
            >
              Revision Center
            </button>
          </div>
          {chapterRevisions.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              No spaced revisions scheduled yet for this chapter. Complete all required chapter tasks to auto-schedule 1, 3, 7, 15, 30-day reviews.
            </p>
          ) : (
            <div className="space-y-2">
              {chapterRevisions.map((r) => (
                <div
                  key={r.id}
                  className="p-3 rounded-xl border border-slate-200 dark:border-white/8 bg-slate-50 dark:bg-[#1B2033] flex items-center justify-between text-xs"
                >
                  <span>
                    {r.intervalDays}-Day Revision · {r.scheduledDate}
                  </span>
                  <span
                    className={
                      r.status === 'Completed'
                        ? 'text-emerald-500 font-medium'
                        : 'text-amber-500 font-medium'
                    }
                  >
                    {r.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
