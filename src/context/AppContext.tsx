import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  AcademicGroup,
  AchievementUnlock,
  ActiveTimerState,
  AuthUser,
  CalendarEvent,
  Chapter,
  CloudSyncConfig,
  ExamRecord,
  RevisionItem,
  StudySession,
  StudyTask,
  Subject,
  SyllabusVersion,
  TimerMode,
  UserProfile,
} from '../types';
import {
  addDaysLocal,
  clearAllDatabase,
  createDefaultProfile,
  deleteChapter as dbDeleteChapter,
  deleteChaptersBulk,
  deleteExam as dbDeleteExam,
  deleteEvent as dbDeleteEvent,
  deleteRevision as dbDeleteRevision,
  deleteSubjectAndChapters as dbDeleteSubject,
  deleteTask as dbDeleteTask,
  formatLocalDate,
  importBackupFromJson,
  loadAllData,
  loadSampleDemoDataset,
  migrateSyllabusPreservingProgress,
  removeDemoRecordsOnly,
  saveAchievementUnlock,
  saveActiveTimer,
  saveChapter as dbSaveChapter,
  saveChaptersBulk,
  saveCloudConfig as dbSaveCloudConfig,
  saveEvent as dbSaveEvent,
  saveExam as dbSaveExam,
  saveProfile as dbSaveProfile,
  saveRevision as dbSaveRevision,
  saveRevisionsBulk,
  saveSession as dbSaveSession,
  saveSubject as dbSaveSubject,
  saveSubjectsBulk,
  saveTask as dbSaveTask,
} from '../db/database';
import {
  createChapterFromSyllabusEntry,
  createSubjectFromTemplate,
  getCatalogSubjectByCode,
  getDefaultOptionalCodeForGroup,
  getDefaultSubjectCodesForGroup,
  selectChaptersForSyllabusVersion,
} from '../data/syllabusData';
import {
  ACHIEVEMENT_CATALOG,
  deriveChapterStatus,
  evaluateAchievements,
  getBangladeshHscGrade,
} from '../services/analyticsService';
import { initNativePlatform, savePreference, updateNativeStatusBar } from '../services/nativeBridge';
import { sendImmediateNotification, syncScheduledReminders } from '../services/notificationsService';
import {
  fetchCloudBackupMeta,
  getCurrentAuthUser,
  getEnvSupabaseConfig,
  pullCloudSnapshot,
  pushCloudSnapshot,
  resolveEffectiveCloudConfig,
  sendPasswordReset,
  signInWithEmail,
  signOutSupabase,
  signUpWithEmail,
  subscribeAuthState,
} from '../services/cloudSyncService';
import {
  subscribeVisitorCounters,
  VisitorStatsSnapshot,
} from '../services/visitorService';

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  tone: 'success' | 'info' | 'warning' | 'error';
}

interface AppContextValue {
  isLoading: boolean;
  dbError: string | null;
  profile: UserProfile | null;
  subjects: Subject[];
  chapters: Chapter[];
  tasks: StudyTask[];
  sessions: StudySession[];
  revisions: RevisionItem[];
  exams: ExamRecord[];
  events: CalendarEvent[];
  achievements: AchievementUnlock[];
  cloudConfig: CloudSyncConfig;
  effectiveCloudConfig: CloudSyncConfig;
  hasEnvSupabase: boolean;
  authUser: AuthUser | null;
  authLoading: boolean;
  isSyncingCloud: boolean;
  cloudBackupUpdatedAt: string | null;
  visitorStats: VisitorStatsSnapshot;
  toasts: ToastMessage[];
  activeTimer: ActiveTimerState | null;
  timerElapsedMs: number;
  resolvedDark: boolean;

  pushToast: (toast: Omit<ToastMessage, 'id'>) => void;
  dismissToast: (id: string) => void;
  refreshFromDb: () => Promise<void>;

  updateProfile: (next: UserProfile) => Promise<void>;
  completeOnboarding: (
    nextProfile: UserProfile,
    subjectsToSave: Subject[],
    chaptersToSave: Chapter[],
    withDemoData: boolean
  ) => Promise<void>;

  addOrUpdateSubject: (subject: Subject) => Promise<void>;
  removeSubject: (subjectId: string) => Promise<void>;
  syncSubjectWithSyllabusCatalog: (subjectId: string, targetVersion?: SyllabusVersion) => Promise<void>;
  syncAllSubjectsSyllabusVersion: (targetVersion: SyllabusVersion) => Promise<void>;
  applyGroupAndSubjectSelection: (params: {
    group: AcademicGroup;
    selectedCodes: string[];
    optionalCode: string;
    syllabusVersion: SyllabusVersion;
    keepProgressAndOtherSubjects?: boolean;
  }) => Promise<void>;
  restoreDefaultSyllabusForGroup: (group: AcademicGroup, syllabusVersion?: SyllabusVersion) => Promise<void>;
  addOrUpdateChapter: (chapter: Chapter, options?: { skipAutoRevision?: boolean }) => Promise<void>;
  saveManyChapters: (chapters: Chapter[]) => Promise<void>;
  removeChapter: (chapterId: string) => Promise<void>;

  addOrUpdateTask: (task: StudyTask) => Promise<void>;
  removeTask: (taskId: string) => Promise<void>;

  recordStudySession: (session: Omit<StudySession, 'id'>) => Promise<void>;

  addOrUpdateRevision: (rev: RevisionItem) => Promise<void>;
  completeRevision: (revId: string) => Promise<void>;
  removeRevision: (revId: string) => Promise<void>;

  addOrUpdateExam: (exam: ExamRecord) => Promise<void>;
  removeExam: (examId: string) => Promise<void>;

  addOrUpdateEvent: (event: CalendarEvent) => Promise<void>;
  removeEvent: (eventId: string) => Promise<void>;

  updateCloudConfig: (config: CloudSyncConfig) => Promise<void>;
  signUpAccount: (params: {
    email: string;
    password: string;
    fullName: string;
  }) => Promise<{ ok: boolean; needsEmailVerification?: boolean; message: string }>;
  signInAccount: (params: {
    email: string;
    password: string;
  }) => Promise<{ ok: boolean; restoredFromCloud?: boolean; message: string }>;
  signOutAccount: () => Promise<void>;
  requestPasswordReset: (email: string) => Promise<{ ok: boolean; message: string }>;
  syncNowToCloud: () => Promise<{ ok: boolean; message: string }>;
  restoreFromCloud: () => Promise<{ ok: boolean; message: string }>;
  importBackup: (rawJson: string) => Promise<void>;
  loadSampleData: () => Promise<void>;
  clearSampleData: () => Promise<void>;
  resetAllData: () => Promise<void>;

  // Persistent timer controls
  startTimer: (params: {
    mode: TimerMode;
    subjectId: string;
    chapterId?: string;
    notes?: string;
    targetSeconds: number;
  }) => Promise<void>;
  pauseTimer: () => Promise<void>;
  resumeTimer: () => Promise<void>;
  resetTimer: () => Promise<void>;
  updateTimerNotes: (notes: string) => Promise<void>;
  finishAndSaveTimer: () => Promise<StudySession | null>;
}

const AppContext = createContext<AppContextValue | null>(null);

const TIMER_LS_BACKUP_KEY = 'hsc_active_timer_backup';

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isLoading, setIsLoading] = useState(true);
  const [dbError, setDbError] = useState<string | null>(null);

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [tasks, setTasks] = useState<StudyTask[]>([]);
  const [sessions, setSessions] = useState<StudySession[]>([]);
  const [revisions, setRevisions] = useState<RevisionItem[]>([]);
  const [exams, setExams] = useState<ExamRecord[]>([]);
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [achievements, setAchievements] = useState<AchievementUnlock[]>([]);
  const [cloudConfig, setCloudConfig] = useState<CloudSyncConfig>({
    enabled: false,
    supabaseUrl: '',
    supabaseAnonKey: '',
  });
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const [isSyncingCloud, setIsSyncingCloud] = useState<boolean>(false);
  const [cloudBackupUpdatedAt, setCloudBackupUpdatedAt] = useState<string | null>(null);
  const [visitorStats, setVisitorStats] = useState<VisitorStatsSnapshot>({
    liveVisitors: null,
    totalVisitors: null,
    connectionState: 'unconfigured',
    needsSchemaSetup: false,
  });
  const [activeTimer, setActiveTimer] = useState<ActiveTimerState | null>(null);
  const [timerElapsedMs, setTimerElapsedMs] = useState(0);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [systemDark, setSystemDark] = useState(
    typeof window !== 'undefined'
      ? window.matchMedia('(prefers-color-scheme: dark)').matches
      : true
  );

  const pushToast = useCallback((toast: Omit<ToastMessage, 'id'>) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const resolvedDark = useMemo(() => {
    const pref = profile?.theme ?? 'dark';
    if (pref === 'system') return systemDark;
    return pref === 'dark';
  }, [profile?.theme, systemDark]);

  // Apply theme class & native status bar
  useEffect(() => {
    const root = document.documentElement;
    if (resolvedDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', resolvedDark ? '#0B0D17' : '#F8FAFC');
    }
    updateNativeStatusBar(resolvedDark);
    savePreference('hsc_theme_pref', profile?.theme ?? 'dark');
  }, [resolvedDark, profile?.theme]);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  const refreshFromDb = useCallback(async () => {
    try {
      const data = await loadAllData();
      let prof = data.profile;
      if (!prof) {
        prof = createDefaultProfile();
        await dbSaveProfile(prof);
      }

      // Recover active timer from LocalStorage if IndexedDB missed a sudden kill
      let timer = data.activeTimer;
      if (!timer) {
        try {
          const rawBackup = localStorage.getItem(TIMER_LS_BACKUP_KEY);
          if (rawBackup) {
            timer = JSON.parse(rawBackup) as ActiveTimerState;
          }
        } catch {
          timer = null;
        }
      }

      setProfile(prof);
      setSubjects(data.subjects);
      setChapters(data.chapters);
      setTasks(data.tasks);
      setSessions(data.sessions);
      setRevisions(data.revisions);
      setExams(data.exams);
      setEvents(data.events);
      setAchievements(data.achievements);
      setCloudConfig(data.cloudConfig);
      setActiveTimer(timer);
      setDbError(null);
    } catch (err) {
      setDbError(err instanceof Error ? err.message : 'Failed to initialize local IndexedDB storage.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshFromDb();
  }, [refreshFromDb]);

  const envSupabase = useMemo(() => getEnvSupabaseConfig(), []);
  const hasEnvSupabase = Boolean(envSupabase.url && envSupabase.key);
  const effectiveCloudConfig = useMemo(
    () => resolveEffectiveCloudConfig(cloudConfig),
    [cloudConfig]
  );

  // Sync Supabase auth session & cloud backup status
  useEffect(() => {
    let active = true;
    if (!effectiveCloudConfig.enabled || !effectiveCloudConfig.supabaseUrl || !effectiveCloudConfig.supabaseAnonKey) {
      setAuthUser(null);
      setCloudBackupUpdatedAt(null);
      setAuthLoading(false);
      return;
    }

    setAuthLoading(true);
    getCurrentAuthUser(effectiveCloudConfig).then((u) => {
      if (!active) return;
      setAuthUser(u);
      setAuthLoading(false);
      if (u) {
        fetchCloudBackupMeta(effectiveCloudConfig, u).then((meta) => {
          if (active) setCloudBackupUpdatedAt(meta.updatedAt ?? null);
        });
      } else {
        setCloudBackupUpdatedAt(null);
      }
    });

    const unsub = subscribeAuthState(effectiveCloudConfig, (u) => {
      if (!active) return;
      setAuthUser(u);
      setAuthLoading(false);
      if (u) {
        fetchCloudBackupMeta(effectiveCloudConfig, u).then((meta) => {
          if (active) setCloudBackupUpdatedAt(meta.updatedAt ?? null);
        });
      } else {
        setCloudBackupUpdatedAt(null);
      }
    });

    return () => {
      active = false;
      unsub();
    };
  }, [effectiveCloudConfig.enabled, effectiveCloudConfig.supabaseUrl, effectiveCloudConfig.supabaseAnonKey]);

  // Global Supabase Realtime Live Visitor Presence + Atomic Total Visitors counter
  useEffect(() => {
    const unsub = subscribeVisitorCounters(effectiveCloudConfig, (patch) => {
      setVisitorStats((prev) => ({ ...prev, ...patch }));
    });
    return () => unsub();
  }, [effectiveCloudConfig.enabled, effectiveCloudConfig.supabaseUrl, effectiveCloudConfig.supabaseAnonKey]);

  // Native Android initialization
  useEffect(() => {
    let cleanup = () => {};
    initNativePlatform(resolvedDark).then((fn) => {
      cleanup = fn;
    });
    return () => cleanup();
  }, []);

  // Background-safe timestamp-based timer ticker
  useEffect(() => {
    const computeElapsed = () => {
      if (!activeTimer) {
        setTimerElapsedMs(0);
        return;
      }
      if (activeTimer.isRunning && !activeTimer.isPaused && activeTimer.startedAtMs) {
        setTimerElapsedMs(activeTimer.accumulatedMs + (Date.now() - activeTimer.startedAtMs));
      } else {
        setTimerElapsedMs(activeTimer.accumulatedMs);
      }
    };

    computeElapsed();
    if (!activeTimer || !activeTimer.isRunning || activeTimer.isPaused) {
      return;
    }

    const interval = window.setInterval(computeElapsed, 250);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') computeElapsed();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [activeTimer]);

  // Evaluate achievements whenever key datasets change
  const evaluatingRef = useRef(false);
  useEffect(() => {
    if (isLoading || !profile || evaluatingRef.current) return;
    evaluatingRef.current = true;
    const earnedIds = evaluateAchievements(profile, chapters, sessions, revisions);
    const unlockedSet = new Set(achievements.map((a) => a.id));
    const newlyUnlocked = earnedIds.filter((id) => !unlockedSet.has(id));

    if (newlyUnlocked.length > 0) {
      const now = new Date().toISOString();
      const newRecords = newlyUnlocked.map((id) => ({ id, unlockedAt: now }));
      Promise.all(newRecords.map((r) => saveAchievementUnlock(r))).then(() => {
        setAchievements((prev) => [...prev, ...newRecords]);
        if (profile.gamificationEnabled) {
          const firstDef = ACHIEVEMENT_CATALOG.find((a) => a.id === newlyUnlocked[0]);
          if (firstDef) {
            pushToast({
              title: `Achievement Unlocked: ${firstDef.title}`,
              description: `+${firstDef.xp} XP · ${firstDef.description}`,
              tone: 'success',
            });
          }
        }
      });
    }
    evaluatingRef.current = false;
  }, [isLoading, profile, chapters, sessions, revisions, achievements, pushToast]);

  const updateProfile = useCallback(
    async (next: UserProfile) => {
      await dbSaveProfile(next);
      setProfile(next);
      syncScheduledReminders(next, revisions, exams);
    },
    [revisions, exams]
  );

  const completeOnboarding = useCallback(
    async (
      nextProfile: UserProfile,
      subjectsToSave: Subject[],
      chaptersToSave: Chapter[],
      withDemoData: boolean
    ) => {
      await dbSaveProfile({ ...nextProfile, onboardingCompleted: true });
      if (withDemoData) {
        await loadSampleDemoDataset(nextProfile);
      } else {
        await saveSubjectsBulk(subjectsToSave);
        await saveChaptersBulk(chaptersToSave);
      }
      await refreshFromDb();
      pushToast({
        title: 'HSC Study OS Ready',
        description: withDemoData
          ? 'Sample study data loaded. You can clear it anytime in Settings.'
          : 'Your personalized syllabus workspace is ready.',
        tone: 'success',
      });
    },
    [refreshFromDb, pushToast]
  );

  const addOrUpdateSubject = useCallback(async (subject: Subject) => {
    await dbSaveSubject(subject);
    setSubjects((prev) => {
      const idx = prev.findIndex((s) => s.id === subject.id);
      const next = idx >= 0 ? prev.map((s) => (s.id === subject.id ? subject : s)) : [...prev, subject];
      return next.sort((a, b) => a.order - b.order);
    });
  }, []);

  const removeSubject = useCallback(async (subjectId: string) => {
    await dbDeleteSubject(subjectId);
    setSubjects((prev) => prev.filter((s) => s.id !== subjectId));
    setChapters((prev) => prev.filter((c) => c.subjectId !== subjectId));
  }, []);

  const syncSubjectWithSyllabusCatalog = useCallback(
    async (subjectId: string, targetVersion?: SyllabusVersion) => {
      const targetSubj = subjects.find((s) => s.id === subjectId);
      if (!targetSubj) return;
      const versionToUse = targetVersion ?? targetSubj.syllabusVersion;

      if (versionToUse === 'custom' || targetSubj.isCustom) {
        const nextSubj: Subject = { ...targetSubj, syllabusVersion: versionToUse };
        await dbSaveSubject(nextSubj);
        setSubjects((prev) => prev.map((s) => (s.id === subjectId ? nextSubj : s)));
        return;
      }

      const prevSubjChapters = chapters.filter((c) => c.subjectId === subjectId);
      const res = migrateSyllabusPreservingProgress(subjects, chapters, {
        targetVersion: versionToUse,
        subjectIdsFilter: new Set([subjectId]),
        pruneUntouchedNonTargetChapters: versionToUse === 'nctb-short',
      });

      const nextIds = new Set(res.chapters.map((c) => c.id));
      const removedIds = prevSubjChapters.filter((c) => !nextIds.has(c.id)).map((c) => c.id);
      if (removedIds.length > 0) {
        await deleteChaptersBulk(removedIds);
      }

      const updatedSubj = res.subjects.find((s) => s.id === subjectId);
      const updatedSubjChapters = res.chapters.filter((c) => c.subjectId === subjectId);
      if (updatedSubj) await dbSaveSubject(updatedSubj);
      if (updatedSubjChapters.length > 0) await saveChaptersBulk(updatedSubjChapters);

      setSubjects(res.subjects);
      setChapters(res.chapters);
      pushToast({
        title: 'Syllabus Updated',
        description: `${targetSubj.shortName} synced (${versionToUse === 'nctb-short' ? 'Short Syllabus' : 'NCTB Full Syllabus'}) with all progress preserved.`,
        tone: 'success',
      });
    },
    [subjects, chapters, pushToast]
  );

  const syncAllSubjectsSyllabusVersion = useCallback(
    async (targetVersion: SyllabusVersion) => {
      const res = migrateSyllabusPreservingProgress(subjects, chapters, {
        targetVersion,
        pruneUntouchedNonTargetChapters: targetVersion === 'nctb-short',
      });
      const nextIds = new Set(res.chapters.map((c) => c.id));
      const removedIds = chapters.filter((c) => !nextIds.has(c.id)).map((c) => c.id);
      if (removedIds.length > 0) {
        await deleteChaptersBulk(removedIds);
      }
      await saveSubjectsBulk(res.subjects);
      await saveChaptersBulk(res.chapters);

      if (profile) {
        const nextProfile = { ...profile, syllabusVersion: targetVersion };
        await dbSaveProfile(nextProfile);
        setProfile(nextProfile);
      }
      setSubjects(res.subjects);
      setChapters(res.chapters);
      pushToast({
        title: 'Syllabus Version Applied',
        description: `Switched catalog subjects to ${targetVersion === 'nctb-short' ? 'NCTB Short / Priority' : 'NCTB Full'} without removing existing progress.`,
        tone: 'success',
      });
    },
    [subjects, chapters, profile, pushToast]
  );

  const applyGroupAndSubjectSelection = useCallback(
    async (params: {
      group: AcademicGroup;
      selectedCodes: string[];
      optionalCode: string;
      syllabusVersion: SyllabusVersion;
      keepProgressAndOtherSubjects?: boolean;
    }) => {
      const keepOthers = params.keepProgressAndOtherSubjects ?? true;
      const selectedSet = new Set(params.selectedCodes);
      const now = new Date().toISOString();

      const updatedSubjects: Subject[] = [];
      const newChapters: Chapter[] = [];
      const removedSubjectIds: string[] = [];

      // Update or remove existing subjects
      for (const ex of subjects) {
        if (ex.isCustom || selectedSet.has(ex.code) || keepOthers) {
          updatedSubjects.push({
            ...ex,
            isOptional: ex.code === params.optionalCode,
          });
        } else {
          removedSubjectIds.push(ex.id);
        }
      }

      // Add newly selected subjects
      let maxOrder = updatedSubjects.reduce((m, s) => Math.max(m, s.order), 0);
      const existingCodes = new Set(updatedSubjects.map((s) => s.code));
      for (const code of params.selectedCodes) {
        if (existingCodes.has(code)) continue;
        const tpl = getCatalogSubjectByCode(code);
        if (!tpl) continue;
        maxOrder += 1;
        const newSubj = createSubjectFromTemplate(tpl, {
          order: maxOrder,
          isOptional: tpl.code === params.optionalCode,
          syllabusVersion: params.syllabusVersion,
          createdAt: now,
        });
        updatedSubjects.push(newSubj);
        const tplChs = selectChaptersForSyllabusVersion(tpl, params.syllabusVersion);
        for (const ch of tplChs) {
          newChapters.push(createChapterFromSyllabusEntry(newSubj.id, ch));
        }
      }

      for (const rid of removedSubjectIds) {
        await dbDeleteSubject(rid);
      }
      if (updatedSubjects.length > 0) await saveSubjectsBulk(updatedSubjects);
      if (newChapters.length > 0) await saveChaptersBulk(newChapters);

      const finalCodes = Array.from(new Set([...params.selectedCodes]));
      if (profile) {
        const nextProfile: UserProfile = {
          ...profile,
          group: params.group,
          selectedSubjectIds: finalCodes,
          optionalSubjectId: params.optionalCode,
          syllabusVersion: params.syllabusVersion,
        };
        await dbSaveProfile(nextProfile);
        setProfile(nextProfile);
      }

      const removedIdSet = new Set(removedSubjectIds);
      setSubjects(updatedSubjects.sort((a, b) => a.order - b.order));
      setChapters((prev) =>
        [...prev.filter((c) => !removedIdSet.has(c.subjectId)), ...newChapters].sort(
          (a, b) => a.chapterNumber - b.chapterNumber
        )
      );

      pushToast({
        title: 'Subjects & Group Updated',
        description: keepOthers
          ? 'Added new subjects while keeping all existing subjects, sessions, and notes intact.'
          : 'Updated active group subjects. All study sessions and exam logs remain preserved.',
        tone: 'success',
      });
    },
    [subjects, profile, pushToast]
  );

  const restoreDefaultSyllabusForGroup = useCallback(
    async (group: AcademicGroup, syllabusVersion?: SyllabusVersion) => {
      const targetVersion = syllabusVersion ?? profile?.syllabusVersion ?? 'nctb-full';
      const defaultCodes = getDefaultSubjectCodesForGroup(group);
      const optionalCode = getDefaultOptionalCodeForGroup(group);

      const now = new Date().toISOString();
      const updatedSubjects: Subject[] = [...subjects];
      const existingByCode = new Map(updatedSubjects.map((s) => [s.code, s]));
      const addedChapters: Chapter[] = [];

      let maxOrder = updatedSubjects.reduce((m, s) => Math.max(m, s.order), 0);
      for (const code of defaultCodes) {
        if (existingByCode.has(code)) continue;
        const tpl = getCatalogSubjectByCode(code);
        if (!tpl) continue;
        maxOrder += 1;
        const newSubj = createSubjectFromTemplate(tpl, {
          order: maxOrder,
          isOptional: tpl.code === optionalCode,
          syllabusVersion: targetVersion,
          createdAt: now,
        });
        updatedSubjects.push(newSubj);
        for (const ch of selectChaptersForSyllabusVersion(tpl, targetVersion)) {
          addedChapters.push(createChapterFromSyllabusEntry(newSubj.id, ch));
        }
      }

      const defaultIdSet = new Set(
        defaultCodes.map((c) => `subj-${c.toLowerCase()}`)
      );
      const mergedChapters = [...chapters, ...addedChapters];
      const res = migrateSyllabusPreservingProgress(updatedSubjects, mergedChapters, {
        targetVersion,
        subjectIdsFilter: defaultIdSet,
      });

      await saveSubjectsBulk(res.subjects);
      await saveChaptersBulk(res.chapters);

      if (profile) {
        const nextProfile: UserProfile = {
          ...profile,
          group,
          selectedSubjectIds: Array.from(new Set([...profile.selectedSubjectIds, ...defaultCodes])),
          syllabusVersion: targetVersion,
        };
        await dbSaveProfile(nextProfile);
        setProfile(nextProfile);
      }

      setSubjects(res.subjects);
      setChapters(res.chapters);
      pushToast({
        title: `Restored ${group} Default Syllabus`,
        description: `Populated missing NCTB chapters while preserving all existing progress.`,
        tone: 'success',
      });
    },
    [subjects, chapters, profile, pushToast]
  );

  const addOrUpdateChapter = useCallback(
    async (chapter: Chapter, options?: { skipAutoRevision?: boolean }) => {
      const prevChapter = chapters.find((c) => c.id === chapter.id);
      const derivedStatus = deriveChapterStatus(chapter);
      const updatedChapter: Chapter = {
        ...chapter,
        status: derivedStatus,
      };

      await dbSaveChapter(updatedChapter);
      setChapters((prev) => {
        const idx = prev.findIndex((c) => c.id === updatedChapter.id);
        const next =
          idx >= 0
            ? prev.map((c) => (c.id === updatedChapter.id ? updatedChapter : c))
            : [...prev, updatedChapter];
        return next.sort((a, b) => a.chapterNumber - b.chapterNumber);
      });

      // Auto-schedule spaced revisions when chapter transitions to Completed
      const becameCompleted =
        prevChapter &&
        prevChapter.status !== 'Completed' &&
        prevChapter.status !== 'Mastered' &&
        (derivedStatus === 'Completed' || derivedStatus === 'Mastered');

      if (becameCompleted && !options?.skipAutoRevision && profile?.autoScheduleRevisions) {
        const existingForChapter = revisions.filter(
          (r) => r.chapterId === updatedChapter.id && r.status === 'Pending'
        );
        if (existingForChapter.length === 0) {
          const todayStr = formatLocalDate(new Date());
          const intervals = profile.revisionIntervals.length ? profile.revisionIntervals : [1, 3, 7, 15, 30];
          const newRevs: RevisionItem[] = intervals.map((days, idx) => ({
            id: `rev-${updatedChapter.id}-${days}d-${Date.now()}-${idx}`,
            subjectId: updatedChapter.subjectId,
            chapterId: updatedChapter.id,
            chapterTitle: updatedChapter.title,
            scheduledDate: addDaysLocal(todayStr, days),
            intervalDays: days,
            status: 'Pending',
          }));
          await saveRevisionsBulk(newRevs);
          setRevisions((prev) => [...prev, ...newRevs]);
          pushToast({
            title: 'Spaced Revisions Scheduled',
            description: `Added ${intervals.join(', ')}-day revision cycles for ${updatedChapter.title}.`,
            tone: 'info',
          });
        }
      }
    },
    [chapters, profile, revisions, pushToast]
  );

  const saveManyChapters = useCallback(async (list: Chapter[]) => {
    await saveChaptersBulk(list);
    setChapters((prev) => {
      const map = new Map(prev.map((c) => [c.id, c]));
      for (const c of list) map.set(c.id, c);
      return Array.from(map.values()).sort((a, b) => a.chapterNumber - b.chapterNumber);
    });
  }, []);

  const removeChapter = useCallback(async (chapterId: string) => {
    await dbDeleteChapter(chapterId);
    setChapters((prev) => prev.filter((c) => c.id !== chapterId));
  }, []);

  const addOrUpdateTask = useCallback(async (task: StudyTask) => {
    await dbSaveTask(task);
    setTasks((prev) => {
      const idx = prev.findIndex((t) => t.id === task.id);
      return idx >= 0 ? prev.map((t) => (t.id === task.id ? task : t)) : [...prev, task];
    });
  }, []);

  const removeTask = useCallback(async (taskId: string) => {
    await dbDeleteTask(taskId);
    setTasks((prev) => prev.filter((t) => t.id !== taskId));
  }, []);

  const recordStudySession = useCallback(
    async (sessionInput: Omit<StudySession, 'id'>) => {
      const session: StudySession = {
        ...sessionInput,
        id: `sess-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      };
      await dbSaveSession(session);
      setSessions((prev) => [...prev, session]);

      if (session.chapterId) {
        const target = chapters.find((c) => c.id === session.chapterId);
        if (target) {
          const nextChapter: Chapter = {
            ...target,
            timeSpentMinutes: target.timeSpentMinutes + session.durationMinutes,
            lastStudiedAt: session.date,
            status:
              target.status === 'Not Started' && session.durationMinutes > 0
                ? 'Started'
                : target.status,
          };
          await dbSaveChapter(nextChapter);
          setChapters((prev) => prev.map((c) => (c.id === nextChapter.id ? nextChapter : c)));
        }
      }
    },
    [chapters]
  );

  const addOrUpdateRevision = useCallback(async (rev: RevisionItem) => {
    await dbSaveRevision(rev);
    setRevisions((prev) => {
      const idx = prev.findIndex((r) => r.id === rev.id);
      return idx >= 0 ? prev.map((r) => (r.id === rev.id ? rev : r)) : [...prev, rev];
    });
  }, []);

  const completeRevision = useCallback(
    async (revId: string) => {
      const rev = revisions.find((r) => r.id === revId);
      if (!rev) return;
      const completedAt = formatLocalDate(new Date());
      const updatedRev: RevisionItem = { ...rev, status: 'Completed', completedAt };
      await dbSaveRevision(updatedRev);
      setRevisions((prev) => prev.map((r) => (r.id === revId ? updatedRev : r)));

      const ch = chapters.find((c) => c.id === rev.chapterId);
      if (ch) {
        const nextPending = revisions
          .filter((r) => r.chapterId === ch.id && r.id !== revId && r.status === 'Pending')
          .sort((a, b) => a.scheduledDate.localeCompare(b.scheduledDate))[0];

        const updatedCh: Chapter = {
          ...ch,
          revisionStatus: 'Done',
          nextRevisionDate: nextPending?.scheduledDate,
          revisionHistory: [
            ...ch.revisionHistory,
            {
              id: `chrev-${Date.now()}`,
              scheduledFor: rev.scheduledDate,
              completedAt,
              intervalDays: rev.intervalDays,
            },
          ],
        };
        await dbSaveChapter(updatedCh);
        setChapters((prev) => prev.map((c) => (c.id === updatedCh.id ? updatedCh : c)));
      }

      pushToast({
        title: 'Revision Completed',
        description: `${rev.chapterTitle} (${rev.intervalDays}-day cycle) logged.`,
        tone: 'success',
      });
    },
    [revisions, chapters, pushToast]
  );

  const removeRevision = useCallback(async (revId: string) => {
    await dbDeleteRevision(revId);
    setRevisions((prev) => prev.filter((r) => r.id !== revId));
  }, []);

  const addOrUpdateExam = useCallback(async (exam: ExamRecord) => {
    const computedPercentage =
      exam.isCompleted && typeof exam.obtainedMarks === 'number' && exam.totalMarks > 0
        ? Math.round((exam.obtainedMarks / exam.totalMarks) * 100)
        : exam.percentage;
    const computedGrade =
      typeof computedPercentage === 'number' ? getBangladeshHscGrade(computedPercentage) : exam.grade;

    const finalExam: ExamRecord = {
      ...exam,
      percentage: computedPercentage,
      grade: computedGrade,
    };

    await dbSaveExam(finalExam);
    setExams((prev) => {
      const idx = prev.findIndex((e) => e.id === finalExam.id);
      return idx >= 0 ? prev.map((e) => (e.id === finalExam.id ? finalExam : e)) : [...prev, finalExam];
    });
  }, []);

  const removeExam = useCallback(async (examId: string) => {
    await dbDeleteExam(examId);
    setExams((prev) => prev.filter((e) => e.id !== examId));
  }, []);

  const addOrUpdateEvent = useCallback(async (event: CalendarEvent) => {
    await dbSaveEvent(event);
    setEvents((prev) => {
      const idx = prev.findIndex((ev) => ev.id === event.id);
      return idx >= 0 ? prev.map((ev) => (ev.id === event.id ? event : ev)) : [...prev, event];
    });
  }, []);

  const removeEvent = useCallback(async (eventId: string) => {
    await dbDeleteEvent(eventId);
    setEvents((prev) => prev.filter((ev) => ev.id !== eventId));
  }, []);

  const updateCloudConfig = useCallback(async (config: CloudSyncConfig) => {
    await dbSaveCloudConfig(config);
    setCloudConfig(config);
  }, []);

  const signUpAccount = useCallback(
    async (params: { email: string; password: string; fullName: string }) => {
      const res = await signUpWithEmail({
        config: effectiveCloudConfig,
        email: params.email,
        password: params.password,
        fullName: params.fullName,
        profile,
      });

      if (!res.ok) {
        pushToast({ title: 'Sign Up Failed', description: res.message, tone: 'error' });
        return { ok: false, message: res.message };
      }

      if (res.needsEmailVerification) {
        pushToast({
          title: 'Confirm Your Email',
          description: res.message,
          tone: 'info',
        });
        return { ok: true, needsEmailVerification: true, message: res.message };
      }

      if (res.user) {
        setAuthUser(res.user);
        let updatedProfile = profile;
        if (profile && (!profile.name || profile.name === 'Student') && params.fullName.trim()) {
          updatedProfile = { ...profile, name: params.fullName.trim() };
          await dbSaveProfile(updatedProfile);
          setProfile(updatedProfile);
        }

        // Back up local workspace immediately if onboarding was already completed
        if (updatedProfile?.onboardingCompleted) {
          setIsSyncingCloud(true);
          const syncRes = await pushCloudSnapshot(effectiveCloudConfig, res.user, updatedProfile);
          setIsSyncingCloud(false);
          if (syncRes.ok && syncRes.syncedAt) {
            setCloudBackupUpdatedAt(syncRes.syncedAt);
            setCloudConfig((prev) => ({
              ...prev,
              enabled: true,
              userEmail: res.user?.email,
              lastSyncedAt: syncRes.syncedAt,
            }));
          }
        }

        pushToast({
          title: 'Account Created',
          description: `Signed in as ${res.user.email}.`,
          tone: 'success',
        });
      }

      return { ok: true, needsEmailVerification: false, message: res.message };
    },
    [effectiveCloudConfig, profile, pushToast]
  );

  const signInAccount = useCallback(
    async (params: { email: string; password: string }) => {
      const res = await signInWithEmail({
        config: effectiveCloudConfig,
        email: params.email,
        password: params.password,
      });

      if (!res.ok || !res.user) {
        pushToast({ title: 'Sign In Failed', description: res.message, tone: 'error' });
        return { ok: false, message: res.message };
      }

      setAuthUser(res.user);
      const meta = await fetchCloudBackupMeta(effectiveCloudConfig, res.user);
      setCloudBackupUpdatedAt(meta.updatedAt ?? null);

      let restoredFromCloud = false;
      // If this device hasn't completed onboarding yet and cloud backup exists, restore automatically
      if (!profile?.onboardingCompleted && meta.exists) {
        setIsSyncingCloud(true);
        const pullRes = await pullCloudSnapshot(effectiveCloudConfig, res.user);
        setIsSyncingCloud(false);
        if (pullRes.ok) {
          restoredFromCloud = true;
          await refreshFromDb();
        }
      } else if (profile && (!profile.name || profile.name === 'Student') && res.user.fullName) {
        const nextProf = { ...profile, name: res.user.fullName };
        await dbSaveProfile(nextProf);
        setProfile(nextProf);
      }

      pushToast({
        title: restoredFromCloud ? 'Signed In & Workspace Restored' : 'Signed In',
        description: restoredFromCloud
          ? `Restored your HSC workspace for ${res.user.email}.`
          : `Signed in as ${res.user.email}.`,
        tone: 'success',
      });

      return { ok: true, restoredFromCloud, message: res.message };
    },
    [effectiveCloudConfig, profile, refreshFromDb, pushToast]
  );

  const signOutAccount = useCallback(async () => {
    await signOutSupabase(effectiveCloudConfig);
    setAuthUser(null);
    setCloudBackupUpdatedAt(null);
    setCloudConfig((prev) => ({ ...prev, userEmail: undefined }));
    pushToast({
      title: 'Signed Out',
      description: 'Your local study data on this device remains intact.',
      tone: 'info',
    });
  }, [effectiveCloudConfig, pushToast]);

  const requestPasswordReset = useCallback(
    async (email: string) => {
      const res = await sendPasswordReset({ config: effectiveCloudConfig, email });
      pushToast({
        title: res.ok ? 'Reset Email Sent' : 'Reset Failed',
        description: res.message,
        tone: res.ok ? 'success' : 'error',
      });
      return res;
    },
    [effectiveCloudConfig, pushToast]
  );

  const syncNowToCloud = useCallback(async () => {
    if (!authUser) {
      return { ok: false, message: 'Sign in to an account first.' };
    }
    setIsSyncingCloud(true);
    const res = await pushCloudSnapshot(effectiveCloudConfig, authUser, profile);
    setIsSyncingCloud(false);
    if (res.ok && res.syncedAt) {
      setCloudBackupUpdatedAt(res.syncedAt);
      setCloudConfig((prev) => ({
        ...prev,
        enabled: true,
        userEmail: authUser.email,
        lastSyncedAt: res.syncedAt,
      }));
    }
    pushToast({
      title: res.ok ? 'Cloud Sync Complete' : 'Sync Attention Needed',
      description: res.message,
      tone: res.ok ? 'success' : 'warning',
    });
    return { ok: res.ok, message: res.message };
  }, [authUser, effectiveCloudConfig, profile, pushToast]);

  const restoreFromCloud = useCallback(async () => {
    if (!authUser) {
      return { ok: false, message: 'Sign in to an account first.' };
    }
    setIsSyncingCloud(true);
    const res = await pullCloudSnapshot(effectiveCloudConfig, authUser);
    setIsSyncingCloud(false);
    if (res.ok) {
      await refreshFromDb();
      if (res.syncedAt) setCloudBackupUpdatedAt(res.syncedAt);
    }
    pushToast({
      title: res.ok ? 'Cloud Backup Restored' : 'Restore Failed',
      description: res.message,
      tone: res.ok ? 'success' : 'error',
    });
    return { ok: res.ok, message: res.message };
  }, [authUser, effectiveCloudConfig, refreshFromDb, pushToast]);

  const importBackup = useCallback(
    async (rawJson: string) => {
      const res = await importBackupFromJson(rawJson);
      await refreshFromDb();
      pushToast({
        title: 'Backup Restored',
        description: `Imported ${res.importedCounts.subjects ?? 0} subjects and ${res.importedCounts.chapters ?? 0} chapters.`,
        tone: 'success',
      });
    },
    [refreshFromDb, pushToast]
  );

  const loadSampleData = useCallback(async () => {
    const base = profile ?? createDefaultProfile();
    await loadSampleDemoDataset(base);
    await refreshFromDb();
    pushToast({
      title: 'Sample Data Loaded',
      description: 'Demonstration sessions, tasks, and exams are clearly labeled.',
      tone: 'info',
    });
  }, [profile, refreshFromDb, pushToast]);

  const clearSampleData = useCallback(async () => {
    await removeDemoRecordsOnly();
    await refreshFromDb();
    pushToast({
      title: 'Sample Data Removed',
      description: 'All demonstration records have been cleaned up.',
      tone: 'success',
    });
  }, [refreshFromDb, pushToast]);

  const resetAllData = useCallback(async () => {
    await clearAllDatabase();
    try {
      localStorage.removeItem(TIMER_LS_BACKUP_KEY);
    } catch {
      // Ignore
    }
    setActiveTimer(null);
    await refreshFromDb();
    pushToast({
      title: 'Workspace Reset',
      description: 'All local study data has been cleared.',
      tone: 'info',
    });
  }, [refreshFromDb, pushToast]);

  // Persistent timer engine
  const persistTimer = useCallback(async (next: ActiveTimerState | null) => {
    setActiveTimer(next);
    await saveActiveTimer(next);
    try {
      if (next) {
        localStorage.setItem(TIMER_LS_BACKUP_KEY, JSON.stringify(next));
      } else {
        localStorage.removeItem(TIMER_LS_BACKUP_KEY);
      }
    } catch {
      // Ignore
    }
  }, []);

  const startTimer = useCallback(
    async (params: {
      mode: TimerMode;
      subjectId: string;
      chapterId?: string;
      notes?: string;
      targetSeconds: number;
    }) => {
      const next: ActiveTimerState = {
        isRunning: true,
        isPaused: false,
        mode: params.mode,
        subjectId: params.subjectId,
        chapterId: params.chapterId,
        notes: params.notes ?? '',
        targetSeconds: params.targetSeconds,
        startedAtMs: Date.now(),
        accumulatedMs: 0,
        phase: 'focus',
        sessionStartedIso: new Date().toISOString(),
      };
      await persistTimer(next);
    },
    [persistTimer]
  );

  const pauseTimer = useCallback(async () => {
    if (!activeTimer || !activeTimer.isRunning || activeTimer.isPaused) return;
    const elapsed =
      activeTimer.accumulatedMs + (activeTimer.startedAtMs ? Date.now() - activeTimer.startedAtMs : 0);
    await persistTimer({
      ...activeTimer,
      isPaused: true,
      startedAtMs: null,
      accumulatedMs: elapsed,
    });
  }, [activeTimer, persistTimer]);

  const resumeTimer = useCallback(async () => {
    if (!activeTimer || !activeTimer.isPaused) return;
    await persistTimer({
      ...activeTimer,
      isRunning: true,
      isPaused: false,
      startedAtMs: Date.now(),
    });
  }, [activeTimer, persistTimer]);

  const resetTimer = useCallback(async () => {
    await persistTimer(null);
    setTimerElapsedMs(0);
  }, [persistTimer]);

  const updateTimerNotes = useCallback(
    async (notes: string) => {
      if (!activeTimer) return;
      await persistTimer({ ...activeTimer, notes });
    },
    [activeTimer, persistTimer]
  );

  const finishAndSaveTimer = useCallback(async (): Promise<StudySession | null> => {
    if (!activeTimer) return null;
    const totalMs =
      activeTimer.accumulatedMs +
      (activeTimer.isRunning && !activeTimer.isPaused && activeTimer.startedAtMs
        ? Date.now() - activeTimer.startedAtMs
        : 0);
    const durationMinutes = Math.max(1, Math.round(totalMs / 60000));
    const endIso = new Date().toISOString();
    const startIso = activeTimer.sessionStartedIso ?? endIso;
    const todayStr = formatLocalDate(new Date());

    const sessionPayload: Omit<StudySession, 'id'> = {
      subjectId: activeTimer.subjectId,
      chapterId: activeTimer.chapterId,
      mode: activeTimer.mode,
      startTime: startIso,
      endTime: endIso,
      durationMinutes,
      notes: activeTimer.notes,
      date: todayStr,
    };

    const fullSession: StudySession = {
      ...sessionPayload,
      id: `sess-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    };

    await dbSaveSession(fullSession);
    setSessions((prev) => [...prev, fullSession]);

    if (fullSession.chapterId) {
      const target = chapters.find((c) => c.id === fullSession.chapterId);
      if (target) {
        const nextChapter: Chapter = {
          ...target,
          timeSpentMinutes: target.timeSpentMinutes + durationMinutes,
          lastStudiedAt: todayStr,
          status: target.status === 'Not Started' ? 'Started' : target.status,
        };
        await dbSaveChapter(nextChapter);
        setChapters((prev) => prev.map((c) => (c.id === nextChapter.id ? nextChapter : c)));
      }
    }

    await persistTimer(null);
    setTimerElapsedMs(0);

    if (profile?.notificationsEnabled) {
      sendImmediateNotification(
        'Study Session Logged',
        `Saved ${durationMinutes} minute${durationMinutes > 1 ? 's' : ''} of focused study.`
      );
    }

    return fullSession;
  }, [activeTimer, chapters, persistTimer, profile?.notificationsEnabled]);

  const value: AppContextValue = {
    isLoading,
    dbError,
    profile,
    subjects,
    chapters,
    tasks,
    sessions,
    revisions,
    exams,
    events,
    achievements,
    cloudConfig,
    effectiveCloudConfig,
    hasEnvSupabase,
    authUser,
    authLoading,
    isSyncingCloud,
    cloudBackupUpdatedAt,
    visitorStats,
    toasts,
    activeTimer,
    timerElapsedMs,
    resolvedDark,
    pushToast,
    dismissToast,
    refreshFromDb,
    updateProfile,
    completeOnboarding,
    addOrUpdateSubject,
    removeSubject,
    syncSubjectWithSyllabusCatalog,
    syncAllSubjectsSyllabusVersion,
    applyGroupAndSubjectSelection,
    restoreDefaultSyllabusForGroup,
    addOrUpdateChapter,
    saveManyChapters,
    removeChapter,
    addOrUpdateTask,
    removeTask,
    recordStudySession,
    addOrUpdateRevision,
    completeRevision,
    removeRevision,
    addOrUpdateExam,
    removeExam,
    addOrUpdateEvent,
    removeEvent,
    updateCloudConfig,
    signUpAccount,
    signInAccount,
    signOutAccount,
    requestPasswordReset,
    syncNowToCloud,
    restoreFromCloud,
    importBackup,
    loadSampleData,
    clearSampleData,
    resetAllData,
    startTimer,
    pauseTimer,
    resumeTimer,
    resetTimer,
    updateTimerNotes,
    finishAndSaveTimer,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
