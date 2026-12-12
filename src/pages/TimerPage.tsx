import React, { useId, useMemo, useState } from 'react';
import { CheckCircle2, Clock, Pause, Play, RotateCcw, Save } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { StudySession, TimerMode } from '../types';
import { formatMinutesToHours } from '../services/analyticsService';

const MODE_LABELS: Array<{ id: TimerMode; label: string; desc: string }> = [
  { id: 'pomodoro25', label: 'Pomodoro 25/5', desc: 'Classic 25m sprint' },
  { id: 'focus50', label: 'Deep Focus 50/10', desc: 'Extended 50m block' },
  { id: 'custom', label: 'Custom Focus', desc: 'Your length' },
  { id: 'countdown', label: 'Countdown', desc: 'Set duration' },
  { id: 'stopwatch', label: 'Stopwatch', desc: 'Count up' },
];

const DURATION_PRESETS = [15, 25, 45, 60, 90];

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

  const ringGradientId = useId();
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
    if (currentMode === 'stopwatch') {
      return ((timerElapsedMs / 1000) % 60) * (100 / 60);
    }
    if (targetSeconds <= 0) return 0;
    return Math.min(100, (timerElapsedMs / 1000 / targetSeconds) * 100);
  }, [currentMode, targetSeconds, timerElapsedMs]);

  const subjectChapters = useMemo(
    () => chapters.filter((c) => c.subjectId === activeSubjectId),
    [chapters, activeSubjectId]
  );

  const activeSubject = subjects.find((s) => s.id === activeSubjectId);
  const isRunning = Boolean(activeTimer && !activeTimer.isPaused);

  const ringSize = 256;
  const strokeWidth = 10;
  const radius = (ringSize - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const strokeOffset = circumference - (progressRatio / 100) * circumference;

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
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Study Focus Timer
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Timestamp-persistent timer — stays accurate across backgrounding, switching routes, and reloads.
        </p>
      </div>

      {/* Completion Screen */}
      {completedSession && (
        <div className="animate-subtle-pop rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/20 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-5 h-5 text-emerald-500" />
            </div>
            <div>
              <h2 className="font-display text-base sm:text-lg font-semibold text-slate-900 dark:text-white">
                Session Saved: {completedSession.durationMinutes} minute{completedSession.durationMinutes > 1 ? 's' : ''}
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                Daily study hours, subject time, chapter hours, analytics, and streak calculations have been updated.
              </p>
            </div>
          </div>
          <button
            onClick={() => setCompletedSession(null)}
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium self-start sm:self-auto transition-colors"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Main Timer Surface */}
        <div className="lg:col-span-7 os-card os-hero-glow p-6 sm:p-8 flex flex-col items-center">
          {/* Mode Selector */}
          <div className="os-segmented w-full flex-wrap justify-center">
            {MODE_LABELS.map((m) => (
              <button
                key={m.id}
                disabled={!!activeTimer}
                onClick={() => setSelectedMode(m.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                  currentMode === m.id
                    ? 'bg-white dark:bg-[#1B2033] text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white disabled:opacity-40'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          {(selectedMode === 'custom' || selectedMode === 'countdown') && !activeTimer && (
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2 text-xs">
              {DURATION_PRESETS.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setCustomMinutes(m)}
                  className={`px-2.5 py-1.5 rounded-lg font-mono-tabular font-medium border transition-colors ${
                    customMinutes === m
                      ? 'border-violet-500 bg-violet-500/15 text-violet-700 dark:text-violet-200'
                      : 'border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-400 hover:border-violet-500/40'
                  }`}
                >
                  {m}m
                </button>
              ))}
              <div className="flex items-center gap-1.5 ml-1">
                <input
                  type="number"
                  min={1}
                  max={360}
                  value={customMinutes}
                  onChange={(e) => setCustomMinutes(Math.max(1, Number(e.target.value)))}
                  aria-label="Custom duration in minutes"
                  className="os-input w-18 px-2.5 py-1.5 font-mono-tabular text-center text-xs"
                />
                <span className="text-slate-500 dark:text-slate-400">min</span>
              </div>
            </div>
          )}

          {/* Circular Focus Ring Display */}
          <div className="my-8 relative inline-flex items-center justify-center" style={{ width: ringSize, height: ringSize }}>
            <div
              aria-hidden="true"
              className={`absolute inset-4 rounded-full transition-opacity duration-500 ${
                isRunning
                  ? 'opacity-100 bg-radial from-violet-500/16 via-indigo-500/5 to-transparent'
                  : 'opacity-40 bg-radial from-violet-500/8 to-transparent'
              }`}
            />
            <svg width={ringSize} height={ringSize} className="-rotate-90 relative">
              <defs>
                <linearGradient id={ringGradientId} x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#A78BFA" />
                  <stop offset="50%" stopColor="#6366F1" />
                  <stop offset="100%" stopColor="#38BDF8" />
                </linearGradient>
              </defs>
              <circle
                cx={ringSize / 2}
                cy={ringSize / 2}
                r={radius}
                fill="none"
                stroke="currentColor"
                strokeWidth={strokeWidth}
                className="text-slate-200/80 dark:text-white/[0.08]"
              />
              <circle
                cx={ringSize / 2}
                cy={ringSize / 2}
                r={radius}
                fill="none"
                stroke={`url(#${ringGradientId})`}
                strokeWidth={strokeWidth}
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={strokeOffset}
                style={{ transition: 'stroke-dashoffset 400ms cubic-bezier(0.16, 1, 0.3, 1)' }}
              />
            </svg>

            <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-6">
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1 truncate max-w-[180px]">
                {activeSubject ? activeSubject.shortName : 'General Study'}
              </span>
              <div className="font-mono-tabular text-5xl sm:text-[54px] font-bold tracking-tight text-slate-900 dark:text-white leading-none">
                {formatClock(displaySeconds)}
              </div>
              <span className="mt-2.5 text-xs font-medium text-violet-600 dark:text-violet-300">
                {activeTimer
                  ? activeTimer.isPaused
                    ? 'Paused'
                    : 'Focus session active'
                  : MODE_LABELS.find((m) => m.id === currentMode)?.desc ?? 'Ready to begin'}
              </span>
            </div>
          </div>

          {/* Controls */}
          <div className="flex flex-wrap items-center justify-center gap-3">
            {!activeTimer ? (
              <button
                onClick={handleStart}
                className="os-btn-primary px-7 py-3.5 text-sm font-semibold"
              >
                <Play className="w-4 h-4" />
                <span>Start Focus Session</span>
              </button>
            ) : (
              <>
                {activeTimer.isPaused ? (
                  <button
                    onClick={resumeTimer}
                    className="os-btn-primary px-6 py-3 text-sm font-semibold"
                  >
                    <Play className="w-4 h-4" />
                    <span>Resume</span>
                  </button>
                ) : (
                  <button
                    onClick={pauseTimer}
                    className="os-btn-secondary px-6 py-3 text-sm font-semibold"
                  >
                    <Pause className="w-4 h-4" />
                    <span>Pause</span>
                  </button>
                )}

                <button
                  onClick={handleEndSession}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 active:scale-[0.98] text-white text-sm font-semibold shadow-md shadow-emerald-600/25 transition-all"
                >
                  <Save className="w-4 h-4" />
                  <span>End &amp; Save</span>
                </button>

                <button
                  onClick={resetTimer}
                  className="os-btn-secondary px-4 py-3 text-sm text-slate-500 hover:text-rose-500"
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
          <div className="os-card p-6 space-y-4">
            <h2 className="font-display text-base font-semibold">Session Target</h2>
            <div>
              <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">Subject</label>
              <select
                disabled={!!activeTimer}
                value={activeSubjectId}
                onChange={(e) => {
                  setSelectedSubjectId(e.target.value);
                  setSelectedChapterId('');
                }}
                className="os-input w-full px-3 py-2.5 text-sm disabled:opacity-60"
              >
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">Chapter (Optional)</label>
              <select
                disabled={!!activeTimer}
                value={activeChapterId}
                onChange={(e) => setSelectedChapterId(e.target.value)}
                className="os-input w-full px-3 py-2.5 text-sm disabled:opacity-60"
              >
                <option value="">General Subject Study</option>
                {subjectChapters.map((c) => (
                  <option key={c.id} value={c.id}>Ch {c.chapterNumber}: {c.title}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">Session Notes</label>
              <textarea
                rows={3}
                value={activeTimer ? activeTimer.notes : notes}
                onChange={(e) =>
                  activeTimer ? updateTimerNotes(e.target.value) : setNotes(e.target.value)
                }
                placeholder="Goals or topics covered during this session..."
                className="os-input w-full p-3 text-sm"
              />
            </div>
          </div>

          <div className="os-card p-6">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-display text-base font-semibold">Recent Study Sessions</h2>
              <Clock className="w-4 h-4 text-slate-400" />
            </div>
            {recentSessions.length === 0 ? (
              <p className="text-xs text-slate-500 py-3">No recorded sessions yet.</p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-white/[0.06]">
                {recentSessions.map((sess) => {
                  const subj = subjects.find((s) => s.id === sess.subjectId);
                  return (
                    <div key={sess.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                      <div className="min-w-0">
                        <div className="font-medium text-slate-800 dark:text-slate-200 truncate flex items-center gap-1.5">
                          {subj && (
                            <span
                              className="w-2 h-2 rounded-full shrink-0"
                              style={{ backgroundColor: subj.color }}
                              aria-hidden="true"
                            />
                          )}
                          <span className="truncate">{subj?.shortName ?? 'Subject'}</span>
                        </div>
                        <div className="text-slate-500 truncate mt-0.5">{sess.date} · {sess.notes || sess.mode}</div>
                      </div>
                      <span className="font-mono-tabular font-semibold text-violet-600 dark:text-violet-400 shrink-0">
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
