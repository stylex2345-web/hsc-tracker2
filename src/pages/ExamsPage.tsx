import React, { useEffect, useId, useMemo, useState } from 'react';
import { Calendar, CheckCircle2, FileDown, Plus, Trash2, X } from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { PdfExportModal } from '../components/PdfExportModal';
import { useApp } from '../context/AppContext';
import { formatLocalDate } from '../db/database';
import { getBangladeshHscGrade, getDaysUntilExam } from '../services/analyticsService';
import { ExamRecord, ExamType } from '../types';

const EXAM_TYPES: ExamType[] = [
  'MCQ',
  'CQ',
  'Model Test',
  'Chapter Test',
  'Full Test',
  'Practical',
  'Mock Exam',
];

export const ExamsPage: React.FC = () => {
  const { profile, subjects, chapters, exams, resolvedDark, addOrUpdateExam, removeExam, pushToast } = useApp();
  const trendGradId = useId();

  const [modalOpen, setModalOpen] = useState(false);
  const [pdfModalOpen, setPdfModalOpen] = useState(false);
  const [editingExam, setEditingExam] = useState<ExamRecord | null>(null);

  const [name, setName] = useState('');
  const [subjectId, setSubjectId] = useState(subjects[0]?.id ?? '');
  const [chapterId, setChapterId] = useState('');
  const [date, setDate] = useState(formatLocalDate(new Date()));
  const [totalMarks, setTotalMarks] = useState(100);
  const [obtainedMarks, setObtainedMarks] = useState<string>('');
  const [examType, setExamType] = useState<ExamType>('Model Test');
  const [mistakes, setMistakes] = useState('');
  const [weakAreas, setWeakAreas] = useState('');
  const [notes, setNotes] = useState('');
  const [isCompleted, setIsCompleted] = useState(false);

  useEffect(() => {
    if (!modalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setModalOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [modalOpen]);

  const daysUntilHsc = getDaysUntilExam(profile?.examDate);

  const stats = useMemo(() => {
    const scored = exams.filter((e) => e.isCompleted && typeof e.percentage === 'number');
    if (scored.length === 0) return { avg: null, high: null, low: null, count: 0 };
    const vals = scored.map((e) => e.percentage as number);
    return {
      avg: Math.round(vals.reduce((a, b) => a + b, 0) / vals.length),
      high: Math.max(...vals),
      low: Math.min(...vals),
      count: scored.length,
    };
  }, [exams]);

  const trendData = useMemo(() => {
    return exams
      .filter((e) => e.isCompleted && typeof e.percentage === 'number')
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((e) => ({
        date: e.date.slice(5),
        score: e.percentage,
        name: e.name,
      }));
  }, [exams]);

  const subjectAverages = useMemo(() => {
    return subjects
      .map((s) => {
        const list = exams.filter((e) => e.subjectId === s.id && e.isCompleted && typeof e.percentage === 'number');
        const avg = list.length
          ? Math.round(list.reduce((a, b) => a + (b.percentage ?? 0), 0) / list.length)
          : null;
        return { subject: s, avg, count: list.length };
      })
      .filter((x) => x.count > 0);
  }, [subjects, exams]);

  const openNewModal = () => {
    setEditingExam(null);
    setName('');
    setSubjectId(subjects[0]?.id ?? '');
    setChapterId('');
    setDate(formatLocalDate(new Date()));
    setTotalMarks(100);
    setObtainedMarks('');
    setExamType('Model Test');
    setMistakes('');
    setWeakAreas('');
    setNotes('');
    setIsCompleted(false);
    setModalOpen(true);
  };

  const openEditModal = (ex: ExamRecord) => {
    setEditingExam(ex);
    setName(ex.name);
    setSubjectId(ex.subjectId);
    setChapterId(ex.chapterId ?? '');
    setDate(ex.date);
    setTotalMarks(ex.totalMarks);
    setObtainedMarks(ex.obtainedMarks !== undefined ? String(ex.obtainedMarks) : '');
    setExamType(ex.examType);
    setMistakes(ex.mistakes);
    setWeakAreas(ex.weakAreas);
    setNotes(ex.notes);
    setIsCompleted(ex.isCompleted);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const obtainedNum = obtainedMarks !== '' ? Number(obtainedMarks) : undefined;
    const completedFlag = isCompleted || obtainedNum !== undefined;
    const pct =
      completedFlag && typeof obtainedNum === 'number' && totalMarks > 0
        ? Math.round((obtainedNum / totalMarks) * 100)
        : undefined;

    await addOrUpdateExam({
      id: editingExam?.id ?? `exam-${Date.now()}`,
      name: name.trim(),
      subjectId: subjectId || subjects[0]?.id || '',
      chapterId: chapterId || undefined,
      date,
      totalMarks,
      obtainedMarks: obtainedNum,
      percentage: pct,
      grade: pct !== undefined ? getBangladeshHscGrade(pct) : undefined,
      examType,
      mistakes: mistakes.trim(),
      weakAreas: weakAreas.trim(),
      notes: notes.trim(),
      isCompleted: completedFlag,
    });
    setModalOpen(false);
    pushToast({ title: editingExam ? 'Exam Updated' : 'Exam Added', tone: 'success' });
  };

  const modalChapters = useMemo(
    () => chapters.filter((c) => c.subjectId === (subjectId || subjects[0]?.id)),
    [chapters, subjectId, subjects]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Exams &amp; Test Tracker
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Log MCQ, CQ, Chapter Tests, and Model Tests with Bangladesh HSC grading.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setPdfModalOpen(true)}
            className="os-btn-secondary px-4 py-2.5 text-sm whitespace-nowrap shrink-0"
          >
            <FileDown className="w-4 h-4 text-violet-500 dark:text-violet-400" />
            <span>Export PDF</span>
          </button>
          <button
            onClick={openNewModal}
            className="os-btn-primary px-4 py-2.5 text-sm whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Add Exam / Score</span>
          </button>
        </div>
      </div>

      {/* Exam Countdown & Score Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="os-card os-card-interactive p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-sky-500" />
            <span>HSC Final Countdown</span>
          </div>
          <div className="mt-2 font-mono-tabular text-2xl font-bold text-sky-600 dark:text-sky-400">
            {daysUntilHsc !== null ? `${Math.max(0, daysUntilHsc)}d` : 'Not set'}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">{profile?.examDate}</div>
        </div>

        <div className="os-card os-card-interactive p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">Average Score</div>
          <div className="mt-2 font-mono-tabular text-2xl font-bold">
            {stats.avg !== null ? `${stats.avg}%` : '—'}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            {stats.avg !== null ? `Grade ${getBangladeshHscGrade(stats.avg)}` : `${stats.count} graded`}
          </div>
        </div>

        <div className="os-card os-card-interactive p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">Highest Score</div>
          <div className="mt-2 font-mono-tabular text-2xl font-bold text-emerald-500">
            {stats.high !== null ? `${stats.high}%` : '—'}
          </div>
        </div>

        <div className="os-card os-card-interactive p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">Lowest Score</div>
          <div className="mt-2 font-mono-tabular text-2xl font-bold text-amber-500">
            {stats.low !== null ? `${stats.low}%` : '—'}
          </div>
        </div>
      </div>

      {/* Performance Trend & Subject Performance */}
      {trendData.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 os-card p-6">
            <h2 className="font-display text-base font-semibold mb-4">Performance Trend</h2>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trendData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                  <defs>
                    <linearGradient id={trendGradId} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#8B5CF6" stopOpacity={0.34} />
                      <stop offset="100%" stopColor="#8B5CF6" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke={resolvedDark ? 'rgba(148,163,184,0.14)' : 'rgba(15,23,42,0.08)'}
                    vertical={false}
                  />
                  <XAxis
                    dataKey="date"
                    tick={{ fontSize: 11, fill: resolvedDark ? '#94A3B8' : '#64748B' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    domain={[0, 100]}
                    tick={{ fontSize: 11, fill: resolvedDark ? '#94A3B8' : '#64748B' }}
                    axisLine={false}
                    tickLine={false}
                    unit="%"
                  />
                  <Tooltip
                    formatter={(value) => [`${Number(value ?? 0)}%`, 'Score']}
                    contentStyle={{
                      backgroundColor: resolvedDark ? '#141827' : '#FFFFFF',
                      border: resolvedDark
                        ? '1px solid rgba(255,255,255,0.12)'
                        : '1px solid rgba(15,23,42,0.1)',
                      borderRadius: '12px',
                      color: resolvedDark ? '#F8FAFC' : '#0F172A',
                      fontSize: '12px',
                      boxShadow: resolvedDark
                        ? '0 10px 30px rgba(0,0,0,0.4)'
                        : '0 10px 25px rgba(15,23,42,0.08)',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="score"
                    stroke="#8B5CF6"
                    strokeWidth={2.5}
                    fill={`url(#${trendGradId})`}
                    dot={{ r: 3.5, fill: '#8B5CF6', strokeWidth: 2, stroke: resolvedDark ? '#141827' : '#FFFFFF' }}
                    activeDot={{ r: 5 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="lg:col-span-4 os-card p-6">
            <h2 className="font-display text-base font-semibold mb-4">Subject Averages</h2>
            <div className="space-y-3">
              {subjectAverages.map((item) => (
                <div key={item.subject.id}>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="font-medium truncate">{item.subject.shortName}</span>
                    <span className="font-mono-tabular font-semibold">{item.avg}%</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-100 dark:bg-white/10 overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${item.avg}%`, backgroundColor: item.subject.color }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Exam List */}
      <div className="os-card divide-y divide-slate-100 dark:divide-white/[0.06] overflow-hidden">
        {exams.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            No exams recorded yet. Click &ldquo;Add Exam / Score&rdquo; to schedule an upcoming test or record marks.
          </div>
        ) : (
          [...exams]
            .sort((a, b) => b.date.localeCompare(a.date))
            .map((ex) => {
              const subj = subjects.find((s) => s.id === ex.subjectId);
              return (
                <div key={ex.id} className="p-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/70 dark:hover:bg-white/[0.02] transition-colors">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span>{subj?.shortName}</span>
                      <span aria-hidden="true">·</span>
                      <span>{ex.examType}</span>
                      <span aria-hidden="true">·</span>
                      <span>{ex.date}</span>
                    </div>
                    <div className="mt-1 text-base font-medium text-slate-900 dark:text-white truncate">
                      {ex.name}
                    </div>
                    {(ex.mistakes || ex.weakAreas) && (
                      <div className="text-xs text-slate-500 mt-1">
                        {ex.weakAreas ? `Weak: ${ex.weakAreas}` : ''}{' '}
                        {ex.mistakes ? `· Mistakes: ${ex.mistakes}` : ''}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    {ex.isCompleted && typeof ex.percentage === 'number' ? (
                      <div className="text-right">
                        <div className="font-mono-tabular text-sm font-bold text-violet-600 dark:text-violet-400">
                          {ex.obtainedMarks}/{ex.totalMarks} ({ex.percentage}%)
                        </div>
                        <div className="text-[11px] font-semibold text-emerald-500">
                          Grade {ex.grade}
                        </div>
                      </div>
                    ) : (
                      <span className="text-xs font-medium text-sky-500">Upcoming</span>
                    )}

                    <button
                      onClick={() => openEditModal(ex)}
                      className="os-btn-secondary px-3 py-1.5 text-xs"
                    >
                      {ex.isCompleted ? 'Edit' : 'Record Marks'}
                    </button>
                    <button
                      onClick={() => removeExam(ex.id)}
                      aria-label="Delete exam"
                      className="p-2 text-slate-400 hover:text-rose-500 rounded-lg"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })
        )}
      </div>

      {/* Add/Edit Exam Modal */}
      {modalOpen && (
        <div className="os-modal-backdrop" onClick={() => setModalOpen(false)}>
          <form
            onSubmit={handleSave}
            onClick={(e) => e.stopPropagation()}
            className="os-modal-panel max-w-md p-6 space-y-3.5 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-semibold">
                {editingExam ? 'Update Exam' : 'Add Exam / Test'}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)} className="p-1.5 text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Exam name (e.g., Physics 1st Paper Model Test)"
              className="os-input w-full px-3 py-2.5 text-sm"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <select
                value={subjectId}
                onChange={(e) => {
                  setSubjectId(e.target.value);
                  setChapterId('');
                }}
                className="os-input px-3 py-2 text-xs"
              >
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>{s.shortName}</option>
                ))}
              </select>
              <select
                value={chapterId}
                onChange={(e) => setChapterId(e.target.value)}
                className="os-input px-3 py-2 text-xs"
              >
                <option value="">Full Subject / Multiple</option>
                {modalChapters.map((c) => (
                  <option key={c.id} value={c.id}>Ch {c.chapterNumber}: {c.title}</option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="os-input px-3 py-2 text-xs"
              />
              <select
                value={examType}
                onChange={(e) => setExamType(e.target.value as ExamType)}
                className="os-input px-3 py-2 text-xs"
              >
                {EXAM_TYPES.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">Total Marks</label>
                <input
                  type="number"
                  min={1}
                  value={totalMarks}
                  onChange={(e) => setTotalMarks(Number(e.target.value))}
                  className="os-input w-full px-3 py-2 text-xs font-mono-tabular"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">Obtained (leave blank if upcoming)</label>
                <input
                  type="number"
                  min={0}
                  max={totalMarks}
                  value={obtainedMarks}
                  onChange={(e) => setObtainedMarks(e.target.value)}
                  placeholder="Optional"
                  className="os-input w-full px-3 py-2 text-xs font-mono-tabular"
                />
              </div>
            </div>
            <input
              type="text"
              value={weakAreas}
              onChange={(e) => setWeakAreas(e.target.value)}
              placeholder="Weak areas identified"
              className="os-input w-full px-3 py-2 text-xs"
            />
            <input
              type="text"
              value={mistakes}
              onChange={(e) => setMistakes(e.target.value)}
              placeholder="Mistakes & improvement notes"
              className="os-input w-full px-3 py-2 text-xs"
            />
            <label className="inline-flex items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={isCompleted || obtainedMarks !== ''}
                onChange={(e) => setIsCompleted(e.target.checked)}
                className="accent-violet-600"
              />
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
              <span>Exam completed</span>
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setModalOpen(false)} className="os-btn-secondary px-4 py-2 text-sm">
                Cancel
              </button>
              <button type="submit" className="os-btn-primary px-5 py-2 text-sm">
                Save Exam
              </button>
            </div>
          </form>
        </div>
      )}
      <PdfExportModal
        open={pdfModalOpen}
        onClose={() => setPdfModalOpen(false)}
        initialRange="all"
        preset="exams"
      />
    </div>
  );
};
