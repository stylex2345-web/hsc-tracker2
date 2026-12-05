import React, { useMemo, useState } from 'react';
import { CheckCircle2, Pause, Play, RotateCcw, Save } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { StudySession, TimerMode } from '../types';
import { formatMinutesToHours } from '../services/analyticsService';

const MODE_LABELS: Array<{ id: TimerMode; label: string; desc: string }> = [
  { id: 'pomodoro25', label: 'Pomodoro 25/5', desc: '25 min focus' },
  { id: 'focus50', label: 'Deep Focus 50/10', desc: '50 min focus' },
  { id: 'custom', label: 'Custom Focus', desc: 'Your length' },
  { id: 'countdown', label: 'Countdown', desc: 'Set duration' },
  { id: 'stopwatch', label: 'Stopwatch', desc: 'Count up' },
];

export const TimerPage: React.FC = () => {
  const {
    profile,
    subjects,
    chapters,
    sessions,
    activeTimer,
    timerElapsedMs,
    startTimer,
    pauseTimer,
    resumeTimer,
    resetTimer,
    updateTimerNotes,
    finishAndSaveTimer,
  } = useApp();

  const [selectedMode, setSelectedMode] = useState<TimerMode>('pomodoro25');
  const [selectedSubjectId, setSelectedSubjectId] = useState(subjects[0]?.id ?? '');
  const [selectedChapterId, setSelectedChapterId] = useState('');
  const [customMinutes, setCustomMinutes] = useState(profile?.timerSettings.customFocusMinutes ?? 40);
  const [notes, setNotes] = useState('');
  const [completedSession, setCompletedSession] = useState<StudySession | null>(null);

  const currentMode = activeTimer ? activeTimer.mode : selectedMode;
  const activeSubjectId = activeTimer ? activeTimer.subjectId : selectedSubjectId || subjects[0]?.id || '';
  const activeChapterId = activeTimer ? activeTimer.chapterId ?? '' : selectedChapterId;

  const targetSeconds = useMemo(() => {
    if (activeTimer) return activeTimer.targetSeconds;
    if (selectedMode === 'pomodoro25') return (profile?.timerSettings.pomodoroFocusMinutes ?? 25) * 60;
    if (selectedMode === 'focus50') return (profile?.timerSettings.longFocusMinutes ?? 50) * 60;
    if (selectedMode === 'custom' || selectedMode === 'countdown') return customMinutes * 60;
    return 0; // stopwatch
  }, [activeTimer, selectedMode, customMinutes, profile]);

  const displaySeconds = useMemo(() => {
    const elapsedSec = Math.floor(timerElapsedMs / 1000);
    if (currentMode === 'stopwatch') return elapsedSec;
    return Math.max(0, targetSeconds - elapsedSec);
  }, [timerElapsedMs, currentMode, targetSeconds]);

  const formatClock = (totalSec: number) => {
    const hrs = Math.floor(totalSec / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;
    if (hrs > 0) {
      return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    }
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  const progressRatio = useMemo(() => {
    if (currentMode === 'stopwatch' || targetSeconds <= 0) return 0;
    return Math.min(100, (timerElapsedMs / 1000 / targetSeconds) * 100);
  }, [currentMode, targetSeconds, timerElapsedMs]);

  const subjectChapters = useMemo(
    () => chapters.filter((c) => c.subjectId === activeSubjectId),
    [chapters, activeSubjectId]
  );

  const handleStart = async () => {
    setCompletedSession(null);
    const subj = selectedSubjectId || subjects[0]?.id || 'general';
    await startTimer({
      mode: selectedMode,
      subjectId: subj,
      chapterId: selectedChapterId || undefined,
      notes,
      targetSeconds,
    });
  };

  const handleEndSession = async () => {
    const saved = await finishAndSaveTimer();
    if (saved) {
      setCompletedSession(saved);
      setNotes('');
    }
  };

  const recentSessions = useMemo(
    () => [...sessions].sort((a, b) => b.endTime.localeCompare(a.endTime)).slice(0, 6),
    [sessions]
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
          Study Focus Timer
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Timestamp-persistent timer — safely stays accurate across backgrounding and page reloads.
        </p>
      </div>

      {/* Completion Screen */}
      {completedSession && (
        <div className="animate-subtle-pop rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-6 h-6 text-emerald-500 shrink-0 mt-0.5" />
            <div>
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                Session Saved: {completedSession.durationMinutes} minute{completedSession.durationMinutes > 1 ? 's' : ''}
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                Daily study hours, subject time, chapter hours, analytics, and streak calculations have been updated.
              </p>
            </div>
          </div>
          <button
            onClick={() => setCompletedSession(null)}
            className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-medium self-start sm:self-auto"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Main Timer Surface */}
        <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-white/8 bg-white dark:bg-[#141827] p-6 sm:p-8 flex flex-col items-center">
          {/* Mode Selector */}
          <div className="w-full flex flex-wrap justify-center gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-[#1B2033]">
            {MODE_LABELS.map((m) => (
              <button
                key={m.id}
                disabled={!!activeTimer}
                onClick={() => setSelectedMode(m.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                  currentMode === m.id
                    ? 'bg-white dark:bg-[#141827] text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-500 dark:text-slate-400 disabled:opacity-40'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          {(selectedMode === 'custom' || selectedMode === 'countdown') && !activeTimer && (
            <div className="mt-4 flex items-center gap-3 text-xs">
              <span className="text-slate-500">Duration (minutes):</span>
              <input
                type="number"
                min={1}
                max={360}
                value={customMinutes}
                onChange={(e) => setCustomMinutes(Math.max(1, Number(e.target.value)))}
                className="w-20 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#1B2033] px-2.5 py-1.5 font-mono-tabular text-center"
              />
            </div>
          )}

          {/* Clock Display */}
          <div className="my-10 text-center">
            <div className="font-mono-tabular text-6xl sm:text-7xl font-bold tracking-tight text-slate-900 dark:text-white">
              {formatClock(displaySeconds)}
            </div>
            {currentMode !== 'stopwatch' && (
              <div className="mt-4 w-64 max-w-full mx-auto h-1.5 rounded-full bg-slate-100 dark:bg-white/10 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-violet-500 to-sky-400 transition-all duration-300"
                  style={{ width: `${progressRatio}%` }}
                />
              </div>
            )}
            <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
              {activeTimer
                ? activeTimer.isPaused
                  ? 'Paused'
                  : 'Focus session active'
                : 'Ready to begin'}
            </p>
          </div>

          {/* Controls */}
          <div className="flex flex-wrap items-center justify-center gap-3">
            {!activeTimer ? (
              <button
                onClick={handleStart}
                className="inline-flex items-center gap-2 px-7 py-3.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-semibold transition-colors"
              >
                <Play className="w-4 h-4" />
                <span>Start Focus Session</span>
              </button>
            ) : (
              <>
                {activeTimer.isPaused ? (
                  <button
                    onClick={resumeTimer}
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-semibold"
                  >
                    <Play className="w-4 h-4" />
                    <span>Resume</span>
                  </button>
                ) : (
                  <button
                    onClick={pauseTimer}
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-100 dark:bg-[#1B2033] text-sm font-semibold"
                  >
                    <Pause className="w-4 h-4" />
                    <span>Pause</span>
                  </button>
                )}

                <button
                  onClick={handleEndSession}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold"
                >
                  <Save className="w-4 h-4" />
                  <span>End & Save</span>
                </button>

                <button
                  onClick={resetTimer}
                  className="inline-flex items-center gap-2 px-4 py-3 rounded-xl border border-slate-200 dark:border-white/10 text-slate-500 hover:text-rose-500 text-sm"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Reset</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* Context Selection & Recent Sessions */}
        <div className="lg:col-span-5 space-y-6">
          <div className="rounded-2xl border border-slate-200 dark:border-white/8 bg-white dark:bg-[#141827] p-6 space-y-4">
            <h2 className="font-display text-base font-semibold">Session Target</h2>
            <div>
              <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">Subject</label>
              <select
                disabled={!!activeTimer}
                value={activeSubjectId}
                onChange={(e) => {
                  setSelectedSubjectId(e.target.value);
                  setSelectedChapterId('');
                }}
                className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#1B2033] px-3 py-2.5 text-sm disabled:opacity-60"
              >
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">Chapter (Optional)</label>
              <select
                disabled={!!activeTimer}
                value={activeChapterId}
                onChange={(e) => setSelectedChapterId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#1B2033] px-3 py-2.5 text-sm disabled:opacity-60"
              >
                <option value="">General Subject Study</option>
                {subjectChapters.map((c) => (
                  <option key={c.id} value={c.id}>Ch {c.chapterNumber}: {c.title}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">Session Notes</label>
              <textarea
                rows={3}
                value={activeTimer ? activeTimer.notes : notes}
                onChange={(e) =>
                  activeTimer ? updateTimerNotes(e.target.value) : setNotes(e.target.value)
                }
                placeholder="Goals or topics covered during this session..."
                className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#1B2033] p-3 text-sm"
              />
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-white/8 bg-white dark:bg-[#141827] p-6">
            <h2 className="font-display text-base font-semibold mb-3">Recent Study Sessions</h2>
            {recentSessions.length === 0 ? (
              <p className="text-xs text-slate-500">No recorded sessions yet.</p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-white/6">
                {recentSessions.map((sess) => {
                  const subj = subjects.find((s) => s.id === sess.subjectId);
                  return (
                    <div key={sess.id} className="py-2.5 flex items-center justify-between text-xs">
                      <div className="min-w-0">
                        <div className="font-medium text-slate-800 dark:text-slate-200 truncate">
                          {subj?.shortName ?? 'Subject'}
                        </div>
                        <div className="text-slate-500 truncate">{sess.date} · {sess.notes || sess.mode}</div>
                      </div>
                      <span className="font-mono-tabular font-semibold text-violet-500 shrink-0">
                        {formatMinutesToHours(sess.durationMinutes)}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
