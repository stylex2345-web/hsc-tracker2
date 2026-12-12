import React, { useEffect, useMemo, useState } from 'react';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, Plus, Trash2, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { addDaysLocal, formatLocalDate } from '../db/database';
import { CalendarEvent } from '../types';

interface UnifiedCalendarItem {
  id: string;
  date: string;
  title: string;
  kind: 'Task' | 'Exam' | 'Revision' | 'Session' | 'Deadline' | 'Personal';
  time?: string;
  canDeleteEvent?: boolean;
}

const KIND_STYLES: Record<UnifiedCalendarItem['kind'], string> = {
  Task: 'bg-violet-500/15 text-violet-700 dark:text-violet-300',
  Exam: 'bg-rose-500/15 text-rose-700 dark:text-rose-300',
  Revision: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
  Session: 'bg-sky-500/15 text-sky-700 dark:text-sky-300',
  Deadline: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
  Personal: 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300',
};

export const CalendarPage: React.FC = () => {
  const { tasks, exams, revisions, sessions, events, subjects, addOrUpdateEvent, removeEvent, pushToast } = useApp();

  const [view, setView] = useState<'monthly' | 'weekly' | 'daily'>('monthly');
  const [cursorDate, setCursorDate] = useState(formatLocalDate(new Date()));
  const [modalOpen, setModalOpen] = useState(false);

  const [evTitle, setEvTitle] = useState('');
  const [evDate, setEvDate] = useState(formatLocalDate(new Date()));
  const [evType, setEvType] = useState<CalendarEvent['type']>('Deadline');
  const [evTime, setEvTime] = useState('16:00');
  const [evNotes, setEvNotes] = useState('');

  const todayStr = formatLocalDate(new Date());

  useEffect(() => {
    if (!modalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setModalOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [modalOpen]);

  const allItems = useMemo<UnifiedCalendarItem[]>(() => {
    const list: UnifiedCalendarItem[] = [];
    for (const t of tasks) {
      list.push({ id: t.id, date: t.date, title: t.title, kind: 'Task', time: t.startTime });
    }
    for (const ex of exams) {
      list.push({ id: ex.id, date: ex.date, title: `${ex.name} (${ex.examType})`, kind: 'Exam' });
    }
    for (const r of revisions) {
      list.push({ id: r.id, date: r.scheduledDate, title: `Revise: ${r.chapterTitle}`, kind: 'Revision' });
    }
    for (const s of sessions) {
      const subj = subjects.find((x) => x.id === s.subjectId);
      list.push({
        id: s.id,
        date: s.date,
        title: `${subj?.shortName ?? 'Study'} (${s.durationMinutes}m)`,
        kind: 'Session',
      });
    }
    for (const ev of events) {
      list.push({
        id: ev.id,
        date: ev.date,
        title: ev.title,
        kind: ev.type,
        time: ev.startTime,
        canDeleteEvent: true,
      });
    }
    return list;
  }, [tasks, exams, revisions, sessions, events, subjects]);

  const monthInfo = useMemo(() => {
    const [y, m] = cursorDate.split('-').map(Number);
    const first = new Date(y, m - 1, 1);
    const daysInMonth = new Date(y, m, 0).getDate();
    const dates: string[] = [];
    for (let d = 1; d <= daysInMonth; d++) {
      dates.push(formatLocalDate(new Date(y, m - 1, d)));
    }
    const label = first.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    return { dates, leadingEmpty: first.getDay(), label };
  }, [cursorDate]);

  const weekDates = useMemo(() => {
    const dt = new Date(cursorDate + 'T00:00:00');
    const start = addDaysLocal(cursorDate, -dt.getDay());
    return Array.from({ length: 7 }, (_, i) => addDaysLocal(start, i));
  }, [cursorDate]);

  const stepPeriod = (dir: -1 | 1) => {
    if (view === 'monthly') {
      const [y, m] = cursorDate.split('-').map(Number);
      const dt = new Date(y, m - 1 + dir, 1);
      setCursorDate(formatLocalDate(dt));
    } else if (view === 'weekly') {
      setCursorDate(addDaysLocal(cursorDate, dir * 7));
    } else {
      setCursorDate(addDaysLocal(cursorDate, dir));
    }
  };

  const handleCreateEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!evTitle.trim()) return;
    await addOrUpdateEvent({
      id: `ev-${Date.now()}`,
      title: evTitle.trim(),
      date: evDate,
      startTime: evTime,
      type: evType,
      notes: evNotes.trim(),
    });
    setEvTitle('');
    setEvNotes('');
    setModalOpen(false);
    pushToast({ title: 'Calendar Event Added', tone: 'success' });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            Academic Calendar
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Unified timeline for tasks, exams, revisions, study sessions, and deadlines.
          </p>
        </div>

        <button
          onClick={() => {
            setEvDate(cursorDate);
            setModalOpen(true);
          }}
          className="os-btn-primary px-4 py-2.5 text-sm self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Add Event / Deadline</span>
        </button>
      </div>

      {/* Controls & View Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            onClick={() => stepPeriod(-1)}
            aria-label="Previous period"
            className="os-btn-secondary w-9 h-9 p-0"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="font-display text-base font-semibold min-w-[155px] text-center text-slate-900 dark:text-white">
            {view === 'monthly' ? monthInfo.label : cursorDate}
          </span>
          <button
            onClick={() => stepPeriod(1)}
            aria-label="Next period"
            className="os-btn-secondary w-9 h-9 p-0"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          <button
            onClick={() => setCursorDate(todayStr)}
            className="os-btn-secondary px-3 py-2 text-xs"
          >
            Today
          </button>
        </div>

        <div className="os-segmented">
          {(['monthly', 'weekly', 'daily'] as const).map((v) => (
            <button
              key={v}
              onClick={() => setView(v)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-medium capitalize transition-all ${
                view === v
                  ? 'bg-white dark:bg-[#1B2033] text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {v}
            </button>
          ))}
        </div>
      </div>

      {/* Monthly Grid */}
      {view === 'monthly' && (
        <div className="os-card p-3 sm:p-4">
          <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-2">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
              <div key={d} className="py-1">{d}</div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1.5">
            {Array.from({ length: monthInfo.leadingEmpty }).map((_, i) => (
              <div key={`e-${i}`} className="min-h-[84px] rounded-xl bg-slate-50/50 dark:bg-white/[0.02]" />
            ))}
            {monthInfo.dates.map((d) => {
              const dayItems = allItems.filter((i) => i.date === d);
              const isToday = d === todayStr;
              return (
                <button
                  type="button"
                  key={d}
                  onClick={() => {
                    setCursorDate(d);
                    setView('daily');
                  }}
                  className={`min-h-[84px] p-1.5 rounded-xl border text-left flex flex-col transition-all ${
                    isToday
                      ? 'border-violet-500 bg-violet-500/8 shadow-[inset_0_0_0_1px_rgba(139,92,246,0.2)]'
                      : 'border-slate-200/80 dark:border-white/[0.06] hover:border-violet-500/40 hover:bg-slate-50/70 dark:hover:bg-white/[0.02]'
                  }`}
                >
                  <div className="flex justify-between items-center mb-1 w-full">
                    <span className={`font-mono-tabular text-xs font-semibold ${isToday ? 'text-violet-500' : 'text-slate-700 dark:text-slate-300'}`}>
                      {Number(d.slice(-2))}
                    </span>
                  </div>
                  <div className="space-y-1 w-full">
                    {dayItems.slice(0, 2).map((item) => (
                      <div
                        key={item.id}
                        className={`px-1.5 py-0.5 rounded text-[10px] font-medium truncate ${KIND_STYLES[item.kind]}`}
                      >
                        {item.title}
                      </div>
                    ))}
                    {dayItems.length > 2 && (
                      <div className="text-[10px] text-slate-400 font-medium">+{dayItems.length - 2} more</div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Weekly View */}
      {view === 'weekly' && (
        <div className="grid grid-cols-1 md:grid-cols-7 gap-3">
          {weekDates.map((d) => {
            const list = allItems.filter((i) => i.date === d);
            const isToday = d === todayStr;
            return (
              <div
                key={d}
                className={`os-card p-3 min-h-[220px] ${
                  isToday ? 'border-violet-500/70 bg-violet-500/[0.04]' : ''
                }`}
              >
                <div className={`text-xs font-semibold pb-2 mb-2 border-b border-slate-100 dark:border-white/[0.06] ${isToday ? 'text-violet-500' : ''}`}>
                  {new Date(d + 'T00:00:00').toLocaleDateString('en-US', {
                    weekday: 'short',
                    day: 'numeric',
                  })}
                </div>
                <div className="space-y-1.5">
                  {list.length === 0 ? (
                    <div className="text-[11px] text-slate-400 py-4 text-center">Clear</div>
                  ) : (
                    list.map((item) => (
                      <div key={item.id} className={`p-2 rounded-lg text-[11px] font-medium ${KIND_STYLES[item.kind]}`}>
                        <div className="truncate">{item.title}</div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Daily View */}
      {view === 'daily' && (
        <div className="os-card divide-y divide-slate-100 dark:divide-white/[0.06]">
          {allItems.filter((i) => i.date === cursorDate).length === 0 ? (
            <div className="p-12 text-center">
              <CalendarIcon className="w-8 h-8 text-slate-400 mx-auto mb-2" />
              <p className="text-sm text-slate-500 dark:text-slate-400">
                No items scheduled on {cursorDate}.
              </p>
            </div>
          ) : (
            allItems
              .filter((i) => i.date === cursorDate)
              .map((item) => (
                <div key={item.id} className="p-4 sm:px-6 flex items-center justify-between gap-4 hover:bg-slate-50/70 dark:hover:bg-white/[0.02] transition-colors">
                  <div>
                    <span className={`inline-block px-2 py-0.5 rounded text-[11px] font-medium ${KIND_STYLES[item.kind]}`}>
                      {item.kind}
                    </span>
                    <div className="mt-1 text-sm font-medium text-slate-900 dark:text-white">
                      {item.title}
                    </div>
                  </div>
                  {item.canDeleteEvent && (
                    <button
                      onClick={() => removeEvent(item.id)}
                      aria-label={`Remove ${item.title}`}
                      className="p-2 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))
          )}
        </div>
      )}

      {/* Add Calendar Event Modal */}
      {modalOpen && (
        <div
          className="os-modal-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) setModalOpen(false);
          }}
        >
          <form onSubmit={handleCreateEvent} className="os-modal-panel max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                Add Calendar Event
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close modal"
                className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/5"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              type="text"
              required
              value={evTitle}
              onChange={(e) => setEvTitle(e.target.value)}
              placeholder="Event or deadline title"
              className="os-input w-full px-3.5 py-2.5 text-sm"
            />
            <div className="grid grid-cols-3 gap-2.5">
              <input
                type="date"
                value={evDate}
                onChange={(e) => setEvDate(e.target.value)}
                className="os-input px-2.5 py-2 text-xs"
              />
              <input
                type="time"
                value={evTime}
                onChange={(e) => setEvTime(e.target.value)}
                className="os-input px-2.5 py-2 text-xs"
              />
              <select
                value={evType}
                onChange={(e) => setEvType(e.target.value as CalendarEvent['type'])}
                className="os-input px-2.5 py-2 text-xs"
              >
                <option value="Deadline">Deadline</option>
                <option value="Personal">Personal</option>
                <option value="Task">Task</option>
                <option value="Exam">Exam</option>
              </select>
            </div>
            <input
              type="text"
              value={evNotes}
              onChange={(e) => setEvNotes(e.target.value)}
              placeholder="Optional notes"
              className="os-input w-full px-3.5 py-2.5 text-xs"
            />
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="os-btn-secondary px-4 py-2 text-sm"
              >
                Cancel
              </button>
              <button type="submit" className="os-btn-primary px-5 py-2 text-sm">
                Save Event
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
