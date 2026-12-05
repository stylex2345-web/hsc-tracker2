import React, { useMemo, useState } from 'react';
import { Calendar, CheckCircle2, Clock, Plus, RefreshCw, Trash2, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { addDaysLocal, formatLocalDate } from '../db/database';
import { StudyTask, StudyTaskCategory, StudyTaskStatus, TaskPriority } from '../types';
import { formatMinutesToHours } from '../services/analyticsService';

export const PlannerPage: React.FC = () => {
  const { subjects, chapters, tasks, addOrUpdateTask, removeTask, pushToast } = useApp();

  const [view, setView] = useState<'daily' | 'weekly' | 'monthly'>('daily');
  const [selectedDate, setSelectedDate] = useState(formatLocalDate(new Date()));
  const [modalOpen, setModalOpen] = useState(false);
  const [rescheduleTask, setRescheduleTask] = useState<StudyTask | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState(formatLocalDate(new Date()));

  // Task form state
  const [title, setTitle] = useState('');
  const [subjectId, setSubjectId] = useState(subjects[0]?.id ?? '');
  const [chapterId, setChapterId] = useState('');
  const [taskDate, setTaskDate] = useState(formatLocalDate(new Date()));
  const [startTime, setStartTime] = useState('17:00');
  const [endTime, setEndTime] = useState('18:00');
  const [priority, setPriority] = useState<TaskPriority>('Medium');
  const [category, setCategory] = useState<StudyTaskCategory>('Study');
  const [estimatedMinutes, setEstimatedMinutes] = useState(60);
  const [notes, setNotes] = useState('');

  const todayStr = formatLocalDate(new Date());

  const weekDates = useMemo(() => {
    const dt = new Date(selectedDate + 'T00:00:00');
    const day = dt.getDay();
    const start = addDaysLocal(selectedDate, -day);
    return Array.from({ length: 7 }, (_, i) => addDaysLocal(start, i));
  }, [selectedDate]);

  const monthDates = useMemo(() => {
    const [y, m] = selectedDate.split('-').map(Number);
    const first = new Date(y, m - 1, 1);
    const daysInMonth = new Date(y, m, 0).getDate();
    const list: string[] = [];
    for (let d = 1; d <= daysInMonth; d++) {
      list.push(formatLocalDate(new Date(y, m - 1, d)));
    }
    return { list, leadingEmpty: first.getDay() };
  }, [selectedDate]);

  const dailyTasks = useMemo(
    () =>
      tasks
        .filter((t) => t.date === selectedDate)
        .sort((a, b) => a.startTime.localeCompare(b.startTime)),
    [tasks, selectedDate]
  );

  const plannedVsActual = useMemo(() => {
    const scope =
      view === 'daily'
        ? dailyTasks
        : view === 'weekly'
          ? tasks.filter((t) => weekDates.includes(t.date))
          : tasks.filter((t) => t.date.slice(0, 7) === selectedDate.slice(0, 7));

    const planned = scope.reduce((s, t) => s + t.estimatedMinutes, 0);
    const actual = scope.reduce((s, t) => s + t.actualMinutes, 0);
    return { planned, actual };
  }, [view, dailyTasks, tasks, weekDates, selectedDate]);

  const unfinishedPastCount = useMemo(
    () => tasks.filter((t) => t.date < todayStr && (t.status === 'Pending' || t.status === 'In Progress')).length,
    [tasks, todayStr]
  );

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const task: StudyTask = {
      id: `task-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      title: title.trim(),
      subjectId: subjectId || subjects[0]?.id || '',
      chapterId: chapterId || undefined,
      date: taskDate,
      startTime,
      endTime,
      priority,
      status: 'Pending',
      category,
      estimatedMinutes: Math.max(5, estimatedMinutes),
      actualMinutes: 0,
      notes: notes.trim(),
    };
    await addOrUpdateTask(task);
    setTitle('');
    setNotes('');
    setModalOpen(false);
    pushToast({ title: 'Task Scheduled', description: `${task.title} on ${task.date}`, tone: 'success' });
  };

  const handleStatusChange = async (task: StudyTask, nextStatus: StudyTaskStatus) => {
    await addOrUpdateTask({
      ...task,
      status: nextStatus,
      actualMinutes: nextStatus === 'Completed' && task.actualMinutes === 0 ? task.estimatedMinutes : task.actualMinutes,
    });
  };

  const handleRescheduleUnfinished = async () => {
    const past = tasks.filter(
      (t) => t.date < todayStr && (t.status === 'Pending' || t.status === 'In Progress')
    );
    for (const t of past) {
      await addOrUpdateTask({ ...t, date: todayStr });
    }
    pushToast({
      title: 'Tasks Rescheduled',
      description: `Moved ${past.length} unfinished task(s) to today.`,
      tone: 'success',
    });
  };

  const handleDropOnDate = async (e: React.DragEvent, targetDate: string) => {
    e.preventDefault();
    const taskId = e.dataTransfer.getData('text/plain');
    const target = tasks.find((t) => t.id === taskId);
    if (!target || target.date === targetDate) return;
    await addOrUpdateTask({ ...target, date: targetDate });
    pushToast({ title: 'Task Moved', description: `Moved to ${targetDate}`, tone: 'info' });
  };

  const modalChapters = useMemo(
    () => chapters.filter((c) => c.subjectId === (subjectId || subjects[0]?.id)),
    [chapters, subjectId, subjects]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Smart Study Planner
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Planned: <span className="font-mono-tabular font-semibold">{formatMinutesToHours(plannedVsActual.planned)}</span> · Actual:{' '}
            <span className="font-mono-tabular font-semibold text-emerald-500">{formatMinutesToHours(plannedVsActual.actual)}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {unfinishedPastCount > 0 && (
            <button
              onClick={handleRescheduleUnfinished}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-400 text-xs font-medium"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Move {unfinishedPastCount} Unfinished to Today</span>
            </button>
          )}
          <button
            onClick={() => {
              setTaskDate(selectedDate);
              setSubjectId(subjects[0]?.id ?? '');
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-medium"
          >
            <Plus className="w-4 h-4" />
            <span>Add Task</span>
          </button>
        </div>
      </div>

      {/* View Switcher & Date Picker */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-[#141827] border border-slate-200 dark:border-white/8">
          {(['daily', 'weekly', 'monthly'] as const).map((v) => (
            <button
              key={v}
              onClick={() => setView(v)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-medium capitalize transition-colors ${
                view === v
                  ? 'bg-white dark:bg-[#1B2033] text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {v}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setSelectedDate(todayStr)}
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 text-xs font-medium hover:bg-slate-100 dark:hover:bg-white/5"
          >
            Today
          </button>
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#141827] px-3 py-2 text-xs"
          />
        </div>
      </div>

      {/* Daily View */}
      {view === 'daily' && (
        <div className="rounded-2xl border border-slate-200 dark:border-white/8 bg-white dark:bg-[#141827] divide-y divide-slate-100 dark:divide-white/6">
          {dailyTasks.length === 0 ? (
            <div className="p-10 text-center">
              <p className="text-sm text-slate-500">No study tasks scheduled for {selectedDate}.</p>
              <button
                onClick={() => {
                  setTaskDate(selectedDate);
                  setModalOpen(true);
                }}
                className="mt-3 px-4 py-2 rounded-xl bg-violet-600 text-white text-xs font-medium"
              >
                Schedule First Task
              </button>
            </div>
          ) : (
            dailyTasks.map((task) => {
              const subj = subjects.find((s) => s.id === task.subjectId);
              const ch = chapters.find((c) => c.id === task.chapterId);
              const isDone = task.status === 'Completed';
              return (
                <div
                  key={task.id}
                  className="p-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <button
                      onClick={() => handleStatusChange(task, isDone ? 'Pending' : 'Completed')}
                      className="mt-0.5 shrink-0"
                    >
                      <CheckCircle2
                        className={`w-5 h-5 ${
                          isDone ? 'text-emerald-500' : 'text-slate-400 hover:text-violet-500'
                        }`}
                      />
                    </button>
                    <div className="min-w-0">
                      <div className={`text-sm font-medium ${isDone ? 'line-through text-slate-400' : ''}`}>
                        {task.title}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {subj?.shortName ?? 'General'}
                        {ch ? ` · Ch ${ch.chapterNumber}` : ''} · {task.category} · {task.startTime}–{task.endTime} ·{' '}
                        <span className="font-mono-tabular">{task.estimatedMinutes}m</span> · {task.priority}
                      </div>
                      {task.notes && <div className="text-xs text-slate-400 mt-1">{task.notes}</div>}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <select
                      value={task.status}
                      onChange={(e) => handleStatusChange(task, e.target.value as StudyTaskStatus)}
                      className="rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#1B2033] px-2.5 py-1.5 text-xs"
                    >
                      {['Pending', 'In Progress', 'Completed', 'Cancelled'].map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                    <button
                      onClick={() => {
                        setRescheduleTask(task);
                        setRescheduleDate(task.date);
                      }}
                      title="Reschedule"
                      className="p-2 rounded-lg text-slate-400 hover:text-violet-500"
                    >
                      <Calendar className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => removeTask(task.id)}
                      title="Delete task"
                      className="p-2 rounded-lg text-slate-400 hover:text-rose-500"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Weekly View (with Drag-and-Drop on Desktop) */}
      {view === 'weekly' && (
        <div className="grid grid-cols-1 md:grid-cols-7 gap-3">
          {weekDates.map((d) => {
            const list = tasks.filter((t) => t.date === d);
            const isToday = d === todayStr;
            const dt = new Date(d + 'T00:00:00');
            return (
              <div
                key={d}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => handleDropOnDate(e, d)}
                className={`rounded-2xl border p-3 min-h-[200px] flex flex-col ${
                  isToday
                    ? 'border-violet-500/50 bg-violet-500/5'
                    : 'border-slate-200 dark:border-white/8 bg-white dark:bg-[#141827]'
                }`}
              >
                <div className="flex items-center justify-between mb-2 pb-2 border-b border-slate-100 dark:border-white/6">
                  <span className="text-xs font-semibold">
                    {dt.toLocaleDateString('en-US', { weekday: 'short', day: 'numeric' })}
                  </span>
                  <button
                    onClick={() => {
                      setTaskDate(d);
                      setModalOpen(true);
                    }}
                    className="text-xs text-violet-500 hover:underline"
                  >
                    +
                  </button>
                </div>
                <div className="space-y-2 flex-1">
                  {list.map((t) => (
                    <div
                      key={t.id}
                      draggable
                      onDragStart={(e) => e.dataTransfer.setData('text/plain', t.id)}
                      onClick={() => {
                        setRescheduleTask(t);
                        setRescheduleDate(t.date);
                      }}
                      className="p-2 rounded-xl border border-slate-200 dark:border-white/8 bg-slate-50 dark:bg-[#1B2033] text-xs cursor-grab active:cursor-grabbing"
                    >
                      <div className={`font-medium truncate ${t.status === 'Completed' ? 'line-through text-slate-400' : ''}`}>
                        {t.title}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        <span>{t.startTime}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Monthly View */}
      {view === 'monthly' && (
        <div className="rounded-2xl border border-slate-200 dark:border-white/8 bg-white dark:bg-[#141827] p-4">
          <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-medium text-slate-500 mb-2">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
              <div key={d}>{d}</div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1.5">
            {Array.from({ length: monthDates.leadingEmpty }).map((_, i) => (
              <div key={`empty-${i}`} className="h-20 rounded-xl bg-slate-50/50 dark:bg-white/[0.02]" />
            ))}
            {monthDates.list.map((d) => {
              const dayTasks = tasks.filter((t) => t.date === d);
              const isToday = d === todayStr;
              return (
                <button
                  key={d}
                  onClick={() => {
                    setSelectedDate(d);
                    setView('daily');
                  }}
                  className={`h-20 p-1.5 rounded-xl border text-left flex flex-col justify-between transition-colors ${
                    isToday
                      ? 'border-violet-500 bg-violet-500/10'
                      : 'border-slate-200 dark:border-white/6 hover:border-violet-500/40'
                  }`}
                >
                  <span className="font-mono-tabular text-xs font-semibold">{Number(d.slice(-2))}</span>
                  {dayTasks.length > 0 && (
                    <span className="text-[10px] text-violet-600 dark:text-violet-400 font-medium truncate">
                      {dayTasks.length} task{dayTasks.length > 1 ? 's' : ''}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Add Task Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <form
            onSubmit={handleCreateTask}
            className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#141827] p-6 space-y-3.5 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-semibold">Schedule Study Task</h3>
              <button type="button" onClick={() => setModalOpen(false)} className="p-1.5 text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Task title (e.g., Complete Vector CQ set)"
              className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#1B2033] px-3 py-2.5 text-sm"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <select
                value={subjectId}
                onChange={(e) => {
                  setSubjectId(e.target.value);
                  setChapterId('');
                }}
                className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#1B2033] px-3 py-2 text-xs"
              >
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>{s.shortName}</option>
                ))}
              </select>
              <select
                value={chapterId}
                onChange={(e) => setChapterId(e.target.value)}
                className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#1B2033] px-3 py-2 text-xs"
              >
                <option value="">Any Chapter</option>
                {modalChapters.map((c) => (
                  <option key={c.id} value={c.id}>Ch {c.chapterNumber}: {c.title}</option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <input
                type="date"
                value={taskDate}
                onChange={(e) => setTaskDate(e.target.value)}
                className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#1B2033] px-2.5 py-2 text-xs"
              />
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#1B2033] px-2.5 py-2 text-xs"
              />
              <input
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#1B2033] px-2.5 py-2 text-xs"
              />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as StudyTaskCategory)}
                className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#1B2033] px-2.5 py-2 text-xs"
              >
                {['Study', 'Revision', 'Exam Prep', 'Homework', 'Deadline'].map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as TaskPriority)}
                className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#1B2033] px-2.5 py-2 text-xs"
              >
                <option value="Low">Low</option>
                <option value="Medium">Medium</option>
                <option value="High">High</option>
              </select>
              <input
                type="number"
                min={5}
                value={estimatedMinutes}
                onChange={(e) => setEstimatedMinutes(Number(e.target.value))}
                placeholder="Mins"
                className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#1B2033] px-2.5 py-2 text-xs font-mono-tabular"
              />
            </div>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional notes"
              className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#1B2033] px-3 py-2 text-xs"
            />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-white/10 text-sm">
                Cancel
              </button>
              <button type="submit" className="px-5 py-2 rounded-xl bg-violet-600 text-white text-sm font-medium">
                Save Task
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Mobile-friendly Reschedule Modal */}
      {rescheduleTask && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-sm rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#141827] p-6 space-y-4">
            <h3 className="font-display text-base font-semibold">Reschedule Task</h3>
            <p className="text-xs text-slate-500">{rescheduleTask.title}</p>
            <input
              type="date"
              value={rescheduleDate}
              onChange={(e) => setRescheduleDate(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#1B2033] px-3 py-2.5 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button onClick={() => setRescheduleTask(null)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-white/10 text-sm">
                Cancel
              </button>
              <button
                onClick={async () => {
                  await addOrUpdateTask({ ...rescheduleTask, date: rescheduleDate });
                  setRescheduleTask(null);
                  pushToast({ title: 'Task Rescheduled', description: `Moved to ${rescheduleDate}`, tone: 'success' });
                }}
                className="px-4 py-2 rounded-xl bg-violet-600 text-white text-sm font-medium"
              >
                Move Task
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
