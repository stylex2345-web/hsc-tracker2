import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import {
  AchievementUnlock,
  ActiveTimerState,
  AppBackupPayload,
  CalendarEvent,
  Chapter,
  CloudSyncConfig,
  ExamRecord,
  RevisionItem,
  StudySession,
  StudyTask,
  Subject,
  SyllabusVersion,
  UserProfile,
} from '../types';
import {
  buildSubjectsAndChaptersForCodes,
  createChapterFromSyllabusEntry,
  getCatalogSubjectByCode,
  getDefaultSubjectCodesForGroup,
  selectChaptersForSyllabusVersion,
} from '../data/syllabusData';

export const DB_NAME = 'hsc-study-os-db';
export const DB_VERSION = 2;
export const SYLLABUS_MIGRATION_VERSION = 2;
export const MAX_IMPORT_BYTES = 15 * 1024 * 1024; // 15MB safety cap

interface HscStudyDB extends DBSchema {
  profile: {
    key: string;
    value: UserProfile;
  };
  subjects: {
    key: string;
    value: Subject;
  };
  chapters: {
    key: string;
    value: Chapter;
    indexes: { 'by-subject': string };
  };
  tasks: {
    key: string;
    value: StudyTask;
    indexes: { 'by-date': string };
  };
  sessions: {
    key: string;
    value: StudySession;
    indexes: { 'by-date': string };
  };
  revisions: {
    key: string;
    value: RevisionItem;
    indexes: { 'by-date': string };
  };
  exams: {
    key: string;
    value: ExamRecord;
    indexes: { 'by-date': string };
  };
  events: {
    key: string;
    value: CalendarEvent;
    indexes: { 'by-date': string };
  };
  achievements: {
    key: string;
    value: AchievementUnlock;
  };
  meta: {
    key: string;
    value: unknown;
  };
}

let dbPromise: Promise<IDBPDatabase<HscStudyDB>> | null = null;

export function getDB(): Promise<IDBPDatabase<HscStudyDB>> {
  if (!dbPromise) {
    dbPromise = openDB<HscStudyDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('profile')) {
          db.createObjectStore('profile', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('subjects')) {
          db.createObjectStore('subjects', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('chapters')) {
          const store = db.createObjectStore('chapters', { keyPath: 'id' });
          store.createIndex('by-subject', 'subjectId');
        }
        if (!db.objectStoreNames.contains('tasks')) {
          const store = db.createObjectStore('tasks', { keyPath: 'id' });
          store.createIndex('by-date', 'date');
        }
        if (!db.objectStoreNames.contains('sessions')) {
          const store = db.createObjectStore('sessions', { keyPath: 'id' });
          store.createIndex('by-date', 'date');
        }
        if (!db.objectStoreNames.contains('revisions')) {
          const store = db.createObjectStore('revisions', { keyPath: 'id' });
          store.createIndex('by-date', 'scheduledDate');
        }
        if (!db.objectStoreNames.contains('exams')) {
          const store = db.createObjectStore('exams', { keyPath: 'id' });
          store.createIndex('by-date', 'date');
        }
        if (!db.objectStoreNames.contains('events')) {
          const store = db.createObjectStore('events', { keyPath: 'id' });
          store.createIndex('by-date', 'date');
        }
        if (!db.objectStoreNames.contains('achievements')) {
          db.createObjectStore('achievements', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('meta')) {
          db.createObjectStore('meta');
        }
      },
    });
  }
  return dbPromise;
}

export function createDefaultProfile(): UserProfile {
  const now = new Date().toISOString();
  const nextYear = new Date();
  nextYear.setMonth(nextYear.getMonth() + 6);
  return {
    id: 'primary-student',
    name: 'Student',
    academicYear: 'HSC 2027',
    board: 'Dhaka',
    group: 'Science',
    selectedSubjectIds: getDefaultSubjectCodesForGroup('Science'),
    optionalSubjectId: 'BIO-1',
    syllabusVersion: 'nctb-full',
    dailyGoalMinutes: 240,
    preferredSchedule: 'Evening',
    preferredStudySlot: '19:00',
    examDate: nextYear.toISOString().slice(0, 10),
    theme: 'dark',
    notificationsEnabled: false,
    notificationPrefs: {
      dailyStudyReminder: true,
      dailyStudyTime: '19:00',
      studySessionReminder: true,
      revisionReminder: true,
      examCountdownReminder: true,
      unfinishedTaskReminder: true,
      dailyGoalReminder: true,
      streakReminder: true,
    },
    timerSettings: {
      pomodoroFocusMinutes: 25,
      pomodoroBreakMinutes: 5,
      longFocusMinutes: 50,
      longBreakMinutes: 10,
      customFocusMinutes: 40,
      countdownMinutes: 30,
      autoSaveSessions: true,
      soundEnabled: true,
    },
    revisionIntervals: [1, 3, 7, 15, 30],
    autoScheduleRevisions: true,
    gamificationEnabled: true,
    onboardingCompleted: false,
    isDemoMode: false,
    createdAt: now,
    updatedAt: now,
  };
}

export function chapterHasUserProgress(ch: Chapter): boolean {
  if (ch.timeSpentMinutes > 0) return true;
  if (ch.status !== 'Not Started') return true;
  if (
    ch.readingStatus !== 'Pending' ||
    ch.lectureStatus !== 'Pending' ||
    ch.notesStatus !== 'Pending' ||
    ch.mcqStatus !== 'Pending' ||
    ch.cqStatus !== 'Pending' ||
    ch.testStatus !== 'Pending' ||
    ch.revisionStatus !== 'Pending'
  ) {
    return true;
  }
  if (ch.tasks.some((t) => t.completed)) return true;
  if (ch.topics.some((tp) => tp.completed || tp.subtopics?.some((st) => st.completed))) return true;
  if (ch.notes.trim() || ch.formulas.trim() || ch.definitions.trim()) return true;
  if (
    ch.checklistNotes.length > 0 ||
    ch.bookmarks.length > 0 ||
    ch.resources.length > 0 ||
    ch.testHistory.length > 0 ||
    ch.revisionHistory.length > 0
  ) {
    return true;
  }
  if (typeof ch.manualCompletionOverride === 'number' || ch.manualStatusOverride || ch.isWeakManual) {
    return true;
  }
  if (
    typeof ch.latestTestScore === 'number' ||
    typeof ch.mcqScore === 'number' ||
    typeof ch.cqScore === 'number'
  ) {
    return true;
  }
  return false;
}

export interface SyllabusMigrationResult {
  subjects: Subject[];
  chapters: Chapter[];
  migrated: boolean;
  updatedSubjectsCount: number;
  enrichedChaptersCount: number;
  addedChaptersCount: number;
}

export function migrateSyllabusPreservingProgress(
  existingSubjects: Subject[],
  existingChapters: Chapter[],
  options?: {
    targetVersion?: SyllabusVersion;
    subjectIdsFilter?: Set<string>;
    pruneUntouchedNonTargetChapters?: boolean;
  }
): SyllabusMigrationResult {
  let updatedSubjectsCount = 0;
  let enrichedChaptersCount = 0;
  let addedChaptersCount = 0;

  const chaptersBySubject = new Map<string, Chapter[]>();
  for (const ch of existingChapters) {
    const arr = chaptersBySubject.get(ch.subjectId) ?? [];
    arr.push(ch);
    chaptersBySubject.set(ch.subjectId, arr);
  }

  const nextSubjects: Subject[] = [];
  const nextChapters: Chapter[] = [];
  const usedChapterIds = new Set(existingChapters.map((c) => c.id));

  for (const subj of existingSubjects) {
    const shouldProcess = !options?.subjectIdsFilter || options.subjectIdsFilter.has(subj.id);
    const tpl = !subj.isCustom ? getCatalogSubjectByCode(subj.code) : undefined;
    const subjChapters = chaptersBySubject.get(subj.id) ?? [];

    if (!tpl || !shouldProcess) {
      nextSubjects.push(subj);
      nextChapters.push(...subjChapters);
      continue;
    }

    const nextVersion: SyllabusVersion =
      options?.targetVersion ??
      (subj.syllabusVersion === 'editable-sample' || !subj.syllabusVersion ? 'nctb-full' : subj.syllabusVersion);

    const needsSubjectUpgrade =
      subj.syllabusVersion !== nextVersion ||
      subj.nctbCode !== tpl.nctbCode ||
      subj.banglaName !== tpl.banglaName ||
      subj.verificationStatus !== tpl.verificationStatus ||
      subj.source !== tpl.source ||
      subj.editionNote !== tpl.editionNote;

    if (needsSubjectUpgrade) {
      updatedSubjectsCount++;
    }

    nextSubjects.push({
      ...subj,
      nctbCode: tpl.nctbCode,
      banglaName: tpl.banglaName,
      syllabusVersion: nextVersion,
      verificationStatus: tpl.verificationStatus,
      source: tpl.source,
      editionNote: tpl.editionNote,
    });

    const targetTemplates = selectChaptersForSyllabusVersion(tpl, nextVersion);
    const matchedExistingIds = new Set<string>();

    // Index existing chapters by stableKey or chapterNumber
    const byStableKey = new Map<string, Chapter>();
    const byNumber = new Map<number, Chapter>();
    for (const ex of subjChapters) {
      if (ex.stableKey) byStableKey.set(ex.stableKey, ex);
      if (!byNumber.has(ex.chapterNumber)) byNumber.set(ex.chapterNumber, ex);
    }

    for (const tplCh of targetTemplates) {
      const matched = byStableKey.get(tplCh.stableKey) ?? byNumber.get(tplCh.number);
      if (matched) {
        matchedExistingIds.add(matched.id);
        const hasProgress = chapterHasUserProgress(matched);
        const generated = createChapterFromSyllabusEntry(subj.id, tplCh, {
          isDemo: matched.isDemo,
        });

        if (hasProgress) {
          // Never overwrite user progress, notes, tasks, or completed topics
          const needsMetaEnrich =
            matched.stableKey !== tplCh.stableKey ||
            matched.banglaTitle !== tplCh.banglaTitle ||
            !matched.concepts?.length ||
            !matched.objectives?.length ||
            typeof matched.estimatedMinutes !== 'number' ||
            matched.isShortSyllabus !== tplCh.isShortSyllabus;

          if (needsMetaEnrich) {
            enrichedChaptersCount++;
          }

          nextChapters.push({
            ...matched,
            stableKey: matched.stableKey ?? tplCh.stableKey,
            banglaTitle: matched.banglaTitle ?? tplCh.banglaTitle,
            concepts: matched.concepts?.length ? matched.concepts : tplCh.concepts,
            objectives: matched.objectives?.length ? matched.objectives : tplCh.objectives,
            estimatedMinutes: matched.estimatedMinutes ?? tplCh.estimatedMinutes,
            isShortSyllabus: tplCh.isShortSyllabus,
          });
        } else {
          // Untouched placeholder chapter: safely populate verified NCTB title & topics while keeping its exact ID
          const needsUpdate =
            matched.title !== generated.title ||
            matched.banglaTitle !== generated.banglaTitle ||
            matched.stableKey !== generated.stableKey ||
            matched.topics.length !== generated.topics.length;

          if (needsUpdate) {
            enrichedChaptersCount++;
          }

          nextChapters.push({
            ...matched,
            stableKey: generated.stableKey,
            title: generated.title,
            banglaTitle: generated.banglaTitle,
            concepts: generated.concepts,
            objectives: generated.objectives,
            estimatedMinutes: generated.estimatedMinutes,
            difficulty: generated.difficulty,
            isShortSyllabus: generated.isShortSyllabus,
            topics: generated.topics,
          });
        }
      } else {
        // Missing verified chapter (e.g. Physics 2nd Ch 11, Bio Ch 12, Humanities/Business missing chapters)
        let candidate = createChapterFromSyllabusEntry(subj.id, tplCh);
        if (usedChapterIds.has(candidate.id)) {
          candidate = createChapterFromSyllabusEntry(subj.id, tplCh, {
            uniqueSuffix: Math.random().toString(36).slice(2, 6),
          });
        }
        usedChapterIds.add(candidate.id);
        nextChapters.push(candidate);
        addedChaptersCount++;
      }
    }

    // Keep any extra/custom chapters or chapters with user progress (never delete user chapters or progress)
    for (const ex of subjChapters) {
      if (!matchedExistingIds.has(ex.id)) {
        if (options?.pruneUntouchedNonTargetChapters && !chapterHasUserProgress(ex)) {
          continue;
        }
        nextChapters.push(ex);
      }
    }
  }

  return {
    subjects: nextSubjects.sort((a, b) => a.order - b.order),
    chapters: nextChapters.sort((a, b) => a.chapterNumber - b.chapterNumber),
    migrated: updatedSubjectsCount > 0 || enrichedChaptersCount > 0 || addedChaptersCount > 0,
    updatedSubjectsCount,
    enrichedChaptersCount,
    addedChaptersCount,
  };
}

export async function loadAllData() {
  const db = await getDB();
  const [
    profile,
    subjects,
    chapters,
    tasks,
    sessions,
    revisions,
    exams,
    events,
    achievements,
    activeTimer,
    cloudConfig,
    syllabusMigrationVersion,
  ] = await Promise.all([
    db.get('profile', 'primary-student'),
    db.getAll('subjects'),
    db.getAll('chapters'),
    db.getAll('tasks'),
    db.getAll('sessions'),
    db.getAll('revisions'),
    db.getAll('exams'),
    db.getAll('events'),
    db.getAll('achievements'),
    db.get('meta', 'activeTimer') as Promise<ActiveTimerState | undefined>,
    db.get('meta', 'cloudConfig') as Promise<CloudSyncConfig | undefined>,
    db.get('meta', 'syllabusMigrationVersion') as Promise<number | undefined>,
  ]);

  let finalSubjects = subjects.sort((a, b) => a.order - b.order);
  let finalChapters = chapters.sort((a, b) => a.chapterNumber - b.chapterNumber);

  if (finalSubjects.length > 0 && syllabusMigrationVersion !== SYLLABUS_MIGRATION_VERSION) {
    const result = migrateSyllabusPreservingProgress(finalSubjects, finalChapters);
    finalSubjects = result.subjects;
    finalChapters = result.chapters;

    const tx = db.transaction(['subjects', 'chapters', 'meta'], 'readwrite');
    if (result.migrated) {
      for (const s of finalSubjects) {
        await tx.objectStore('subjects').put(s);
      }
      for (const c of finalChapters) {
        await tx.objectStore('chapters').put(c);
      }
    }
    await tx.objectStore('meta').put(SYLLABUS_MIGRATION_VERSION, 'syllabusMigrationVersion');
    await tx.done;
  }

  return {
    profile: profile ?? null,
    subjects: finalSubjects,
    chapters: finalChapters,
    tasks,
    sessions,
    revisions,
    exams,
    events,
    achievements,
    activeTimer: activeTimer ?? null,
    cloudConfig: cloudConfig ?? { enabled: false, supabaseUrl: '', supabaseAnonKey: '' },
  };
}

export async function saveProfile(profile: UserProfile): Promise<void> {
  const db = await getDB();
  await db.put('profile', { ...profile, updatedAt: new Date().toISOString() });
}

export async function saveSubject(subject: Subject): Promise<void> {
  const db = await getDB();
  await db.put('subjects', subject);
}

export async function saveSubjectsBulk(subjects: Subject[]): Promise<void> {
  const db = await getDB();
  const tx = db.transaction('subjects', 'readwrite');
  for (const s of subjects) {
    await tx.store.put(s);
  }
  await tx.done;
}

export async function deleteSubjectAndChapters(subjectId: string): Promise<void> {
  const db = await getDB();
  const tx = db.transaction(['subjects', 'chapters'], 'readwrite');
  await tx.objectStore('subjects').delete(subjectId);
  const chapters = await tx.objectStore('chapters').index('by-subject').getAllKeys(subjectId);
  for (const key of chapters) {
    await tx.objectStore('chapters').delete(key);
  }
  await tx.done;
}

export async function saveChapter(chapter: Chapter): Promise<void> {
  const db = await getDB();
  await db.put('chapters', chapter);
}

export async function saveChaptersBulk(chapters: Chapter[]): Promise<void> {
  const db = await getDB();
  const tx = db.transaction('chapters', 'readwrite');
  for (const c of chapters) {
    await tx.store.put(c);
  }
  await tx.done;
}

export async function deleteChapter(chapterId: string): Promise<void> {
  const db = await getDB();
  await db.delete('chapters', chapterId);
}

export async function deleteChaptersBulk(chapterIds: string[]): Promise<void> {
  if (!chapterIds.length) return;
  const db = await getDB();
  const tx = db.transaction('chapters', 'readwrite');
  for (const id of chapterIds) {
    await tx.store.delete(id);
  }
  await tx.done;
}

export async function saveTask(task: StudyTask): Promise<void> {
  const db = await getDB();
  await db.put('tasks', task);
}

export async function deleteTask(taskId: string): Promise<void> {
  const db = await getDB();
  await db.delete('tasks', taskId);
}

export async function saveSession(session: StudySession): Promise<void> {
  const db = await getDB();
  await db.put('sessions', session);
}

export async function saveRevision(revision: RevisionItem): Promise<void> {
  const db = await getDB();
  await db.put('revisions', revision);
}

export async function saveRevisionsBulk(revisions: RevisionItem[]): Promise<void> {
  const db = await getDB();
  const tx = db.transaction('revisions', 'readwrite');
  for (const r of revisions) {
    await tx.store.put(r);
  }
  await tx.done;
}

export async function deleteRevision(revisionId: string): Promise<void> {
  const db = await getDB();
  await db.delete('revisions', revisionId);
}

export async function saveExam(exam: ExamRecord): Promise<void> {
  const db = await getDB();
  await db.put('exams', exam);
}

export async function deleteExam(examId: string): Promise<void> {
  const db = await getDB();
  await db.delete('exams', examId);
}

export async function saveEvent(event: CalendarEvent): Promise<void> {
  const db = await getDB();
  await db.put('events', event);
}

export async function deleteEvent(eventId: string): Promise<void> {
  const db = await getDB();
  await db.delete('events', eventId);
}

export async function saveAchievementUnlock(unlock: AchievementUnlock): Promise<void> {
  const db = await getDB();
  await db.put('achievements', unlock);
}

export async function saveActiveTimer(timer: ActiveTimerState | null): Promise<void> {
  const db = await getDB();
  if (timer) {
    await db.put('meta', timer, 'activeTimer');
  } else {
    await db.delete('meta', 'activeTimer');
  }
}

export async function saveCloudConfig(config: CloudSyncConfig): Promise<void> {
  const db = await getDB();
  await db.put('meta', config, 'cloudConfig');
}

export async function getMetaValue<T = unknown>(key: string): Promise<T | undefined> {
  const db = await getDB();
  return (await db.get('meta', key)) as T | undefined;
}

export async function setMetaValue(key: string, value: unknown): Promise<void> {
  const db = await getDB();
  await db.put('meta', value, key);
}

export async function deleteMetaValue(key: string): Promise<void> {
  const db = await getDB();
  await db.delete('meta', key);
}

export async function exportAllDataToJson(): Promise<AppBackupPayload> {
  const data = await loadAllData();
  return {
    schemaVersion: DB_VERSION,
    exportedAt: new Date().toISOString(),
    app: 'HSC Study OS',
    profile: data.profile,
    subjects: data.subjects,
    chapters: data.chapters,
    tasks: data.tasks,
    sessions: data.sessions,
    revisions: data.revisions,
    exams: data.exams,
    events: data.events,
    achievements: data.achievements,
  };
}

export async function importBackupFromJson(rawJson: string): Promise<{ importedCounts: Record<string, number> }> {
  if (new Blob([rawJson]).size > MAX_IMPORT_BYTES) {
    throw new Error('Backup file exceeds the 15MB safety limit.');
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    throw new Error('Invalid JSON file format.');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Backup root must be a valid JSON object.');
  }

  const payload = parsed as Partial<AppBackupPayload>;
  if (payload.app !== 'HSC Study OS' && !Array.isArray(payload.subjects)) {
    throw new Error('Unrecognized backup format. Please select an HSC Study OS JSON backup.');
  }

  const db = await getDB();
  const tx = db.transaction(
    ['profile', 'subjects', 'chapters', 'tasks', 'sessions', 'revisions', 'exams', 'events', 'achievements', 'meta'],
    'readwrite'
  );

  await Promise.all([
    tx.objectStore('profile').clear(),
    tx.objectStore('subjects').clear(),
    tx.objectStore('chapters').clear(),
    tx.objectStore('tasks').clear(),
    tx.objectStore('sessions').clear(),
    tx.objectStore('revisions').clear(),
    tx.objectStore('exams').clear(),
    tx.objectStore('events').clear(),
    tx.objectStore('achievements').clear(),
    tx.objectStore('meta').delete('syllabusMigrationVersion'),
  ]);

  if (payload.profile && typeof payload.profile === 'object') {
    await tx.objectStore('profile').put({ ...payload.profile, id: 'primary-student' });
  }

  const counts: Record<string, number> = {};
  const putArray = async <T extends { id: string }>(
    storeName: 'subjects' | 'chapters' | 'tasks' | 'sessions' | 'revisions' | 'exams' | 'events' | 'achievements',
    arr?: T[]
  ) => {
    if (!Array.isArray(arr)) {
      counts[storeName] = 0;
      return;
    }
    const store = tx.objectStore(storeName);
    let count = 0;
    for (const item of arr) {
      if (item && typeof item === 'object' && typeof item.id === 'string') {
        await store.put(item as never);
        count++;
      }
    }
    counts[storeName] = count;
  };

  await Promise.all([
    putArray('subjects', payload.subjects),
    putArray('chapters', payload.chapters),
    putArray('tasks', payload.tasks),
    putArray('sessions', payload.sessions),
    putArray('revisions', payload.revisions),
    putArray('exams', payload.exams),
    putArray('events', payload.events),
    putArray('achievements', payload.achievements),
  ]);

  await tx.done;
  return { importedCounts: counts };
}

export async function clearAllDatabase(): Promise<void> {
  const db = await getDB();
  const tx = db.transaction(
    ['profile', 'subjects', 'chapters', 'tasks', 'sessions', 'revisions', 'exams', 'events', 'achievements', 'meta'],
    'readwrite'
  );
  await Promise.all([
    tx.objectStore('profile').clear(),
    tx.objectStore('subjects').clear(),
    tx.objectStore('chapters').clear(),
    tx.objectStore('tasks').clear(),
    tx.objectStore('sessions').clear(),
    tx.objectStore('revisions').clear(),
    tx.objectStore('exams').clear(),
    tx.objectStore('events').clear(),
    tx.objectStore('achievements').clear(),
    tx.objectStore('meta').clear(),
  ]);
  await tx.done;
}

export function formatLocalDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysLocal(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() + days);
  return formatLocalDate(dt);
}

/**
 * Generates clearly-labeled sample demonstration records for first-time exploration.
 * Every generated record carries `isDemo: true` so it can be cleanly removed at any time.
 */
export async function loadSampleDemoDataset(currentProfile: UserProfile): Promise<void> {
  const codes = currentProfile.selectedSubjectIds.length > 0
    ? currentProfile.selectedSubjectIds
    : getDefaultSubjectCodesForGroup(currentProfile.group);

  const { subjects, chapters } = buildSubjectsAndChaptersForCodes(
    codes,
    currentProfile.optionalSubjectId,
    currentProfile.syllabusVersion ?? 'nctb-full'
  );
  const todayStr = formatLocalDate(new Date());
  const yesterdayStr = addDaysLocal(todayStr, -1);
  const twoDaysAgoStr = addDaysLocal(todayStr, -2);
  const threeDaysAgoStr = addDaysLocal(todayStr, -3);
  const tomorrowStr = addDaysLocal(todayStr, 1);

  const demoChapters = chapters.map((ch, idx) => {
    if (idx === 0 || idx === 10 || idx === 20) {
      return {
        ...ch,
        isDemo: true,
        status: 'Completed' as const,
        readingStatus: 'Done' as const,
        lectureStatus: 'Done' as const,
        notesStatus: 'Done' as const,
        mcqStatus: 'Done' as const,
        cqStatus: 'Done' as const,
        testStatus: 'Done' as const,
        revisionStatus: 'Done' as const,
        understandingLevel: 4 as const,
        timeSpentMinutes: 145,
        latestTestScore: 84,
        mcqScore: 26,
        cqScore: 42,
        lastStudiedAt: yesterdayStr,
        notes: 'Sample study note: Focus on vector resolution formulas and board CQ patterns.',
        formulas: 'R = sqrt(P^2 + Q^2 + 2PQ cos(theta))',
        tasks: ch.tasks.map((t) => ({ ...t, completed: true })),
        topics: ch.topics.map((tp) => ({ ...tp, completed: true })),
      };
    }
    if (idx === 1 || idx === 11) {
      return {
        ...ch,
        isDemo: true,
        status: 'In Progress' as const,
        readingStatus: 'Done' as const,
        lectureStatus: 'Done' as const,
        notesStatus: 'In Progress' as const,
        understandingLevel: 2 as const,
        difficulty: 'Hard' as const,
        timeSpentMinutes: 65,
        latestTestScore: 52,
        lastStudiedAt: todayStr,
        tasks: ch.tasks.map((t, tIdx) => ({ ...t, completed: tIdx < 3 })),
      };
    }
    return { ...ch, isDemo: true };
  });

  const firstSubj = subjects[0]?.id ?? 'subj-ban-1';
  const secondSubj = subjects[5]?.id ?? subjects[1]?.id ?? firstSubj;
  const thirdSubj = subjects[6]?.id ?? subjects[2]?.id ?? firstSubj;

  const demoSessions: StudySession[] = [
    {
      id: 'demo-sess-1',
      subjectId: secondSubj,
      chapterId: demoChapters.find((c) => c.subjectId === secondSubj)?.id,
      mode: 'focus50',
      startTime: `${todayStr}T08:30:00`,
      endTime: `${todayStr}T09:20:00`,
      durationMinutes: 50,
      notes: 'Sample session: Core concept problem solving',
      date: todayStr,
      isDemo: true,
    },
    {
      id: 'demo-sess-2',
      subjectId: thirdSubj,
      mode: 'pomodoro25',
      startTime: `${yesterdayStr}T19:00:00`,
      endTime: `${yesterdayStr}T20:15:00`,
      durationMinutes: 75,
      notes: 'Sample session: Board CQ practice',
      date: yesterdayStr,
      isDemo: true,
    },
    {
      id: 'demo-sess-3',
      subjectId: firstSubj,
      mode: 'custom',
      startTime: `${twoDaysAgoStr}T20:00:00`,
      endTime: `${twoDaysAgoStr}T21:30:00`,
      durationMinutes: 90,
      notes: 'Sample session: Textbook reading and notes',
      date: twoDaysAgoStr,
      isDemo: true,
    },
    {
      id: 'demo-sess-4',
      subjectId: secondSubj,
      mode: 'focus50',
      startTime: `${threeDaysAgoStr}T18:00:00`,
      endTime: `${threeDaysAgoStr}T19:40:00`,
      durationMinutes: 100,
      notes: 'Sample session: MCQ timed drill',
      date: threeDaysAgoStr,
      isDemo: true,
    },
  ];

  const demoTasks: StudyTask[] = [
    {
      id: 'demo-task-1',
      title: 'Solve 30 Board MCQs (Sample)',
      subjectId: secondSubj,
      date: todayStr,
      startTime: '17:00',
      endTime: '18:00',
      priority: 'High',
      status: 'Pending',
      category: 'Study',
      estimatedMinutes: 60,
      actualMinutes: 0,
      notes: 'Sample task — feel free to edit or remove sample data in Settings.',
      isDemo: true,
    },
    {
      id: 'demo-task-2',
      title: 'Revise Key Formulas & Definitions (Sample)',
      subjectId: thirdSubj,
      date: todayStr,
      startTime: '20:00',
      endTime: '20:45',
      priority: 'Medium',
      status: 'Completed',
      category: 'Revision',
      estimatedMinutes: 45,
      actualMinutes: 45,
      notes: '',
      isDemo: true,
    },
  ];

  const targetChapter = demoChapters.find((c) => c.subjectId === secondSubj) ?? demoChapters[0];
  const demoRevisions: RevisionItem[] = targetChapter
    ? [
        {
          id: 'demo-rev-1',
          subjectId: targetChapter.subjectId,
          chapterId: targetChapter.id,
          chapterTitle: targetChapter.title,
          scheduledDate: todayStr,
          intervalDays: 3,
          status: 'Pending',
          isDemo: true,
        },
        {
          id: 'demo-rev-2',
          subjectId: targetChapter.subjectId,
          chapterId: targetChapter.id,
          chapterTitle: targetChapter.title,
          scheduledDate: yesterdayStr,
          intervalDays: 1,
          status: 'Pending',
          isDemo: true,
        },
      ]
    : [];

  const demoExams: ExamRecord[] = [
    {
      id: 'demo-exam-1',
      name: 'Chapter 1 Model Test (Sample)',
      subjectId: secondSubj,
      date: yesterdayStr,
      totalMarks: 50,
      obtainedMarks: 42,
      percentage: 84,
      grade: 'A+',
      examType: 'Chapter Test',
      mistakes: 'Missed 2 unit conversions in CQ part c',
      weakAreas: 'Numerical derivations',
      notes: 'Sample exam record',
      isCompleted: true,
      isDemo: true,
    },
    {
      id: 'demo-exam-2',
      name: 'Weekly MCQ Assessment (Sample)',
      subjectId: thirdSubj,
      date: tomorrowStr,
      totalMarks: 25,
      examType: 'MCQ',
      mistakes: '',
      weakAreas: '',
      notes: 'Upcoming sample exam',
      isCompleted: false,
      isDemo: true,
    },
  ];

  const db = await getDB();
  const tx = db.transaction(
    ['profile', 'subjects', 'chapters', 'tasks', 'sessions', 'revisions', 'exams'],
    'readwrite'
  );
  await tx.objectStore('profile').put({
    ...currentProfile,
    onboardingCompleted: true,
    isDemoMode: true,
    updatedAt: new Date().toISOString(),
  });
  for (const s of subjects) await tx.objectStore('subjects').put(s);
  for (const c of demoChapters) await tx.objectStore('chapters').put(c);
  for (const t of demoTasks) await tx.objectStore('tasks').put(t);
  for (const sess of demoSessions) await tx.objectStore('sessions').put(sess);
  for (const rev of demoRevisions) await tx.objectStore('revisions').put(rev);
  for (const ex of demoExams) await tx.objectStore('exams').put(ex);
  await tx.done;
}

export async function removeDemoRecordsOnly(): Promise<void> {
  const db = await getDB();
  const data = await loadAllData();
  const tx = db.transaction(
    ['profile', 'chapters', 'tasks', 'sessions', 'revisions', 'exams', 'events'],
    'readwrite'
  );

  for (const ch of data.chapters) {
    if (ch.isDemo) {
      await tx.objectStore('chapters').put({
        ...ch,
        isDemo: false,
        status: 'Not Started',
        readingStatus: 'Pending',
        lectureStatus: 'Pending',
        notesStatus: 'Pending',
        mcqStatus: 'Pending',
        cqStatus: 'Pending',
        testStatus: 'Pending',
        revisionStatus: 'Pending',
        understandingLevel: 3,
        timeSpentMinutes: 0,
        latestTestScore: undefined,
        mcqScore: undefined,
        cqScore: undefined,
        lastStudiedAt: undefined,
        notes: '',
        formulas: '',
        tasks: ch.tasks.map((t) => ({ ...t, completed: false })),
        topics: ch.topics.map((tp) => ({ ...tp, completed: false })),
      });
    }
  }
  for (const t of data.tasks) if (t.isDemo) await tx.objectStore('tasks').delete(t.id);
  for (const s of data.sessions) if (s.isDemo) await tx.objectStore('sessions').delete(s.id);
  for (const r of data.revisions) if (r.isDemo) await tx.objectStore('revisions').delete(r.id);
  for (const e of data.exams) if (e.isDemo) await tx.objectStore('exams').delete(e.id);
  for (const ev of data.events) if (ev.isDemo) await tx.objectStore('events').delete(ev.id);

  if (data.profile) {
    await tx.objectStore('profile').put({
      ...data.profile,
      isDemoMode: false,
      updatedAt: new Date().toISOString(),
    });
  }
  await tx.done;
}

export function exportStudyStatsToCsv(
  subjects: Subject[],
  chapters: Chapter[],
  sessions: StudySession[],
  exams: ExamRecord[]
): string {
  const escapeCsv = (val: string | number | undefined) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const lines: string[] = [];
  lines.push('SECTION,SUBJECT,CHAPTER_OR_EXAM,STATUS_OR_TYPE,TIME_MINUTES,SCORE_PERCENT,DATE');

  for (const ch of chapters) {
    const subj = subjects.find((s) => s.id === ch.subjectId);
    const completedTasks = ch.tasks.filter((t) => t.completed).length;
    const pct = ch.manualCompletionOverride ?? (ch.tasks.length ? Math.round((completedTasks / ch.tasks.length) * 100) : 0);
    lines.push(
      [
        'Chapter',
        escapeCsv(subj?.name ?? ch.subjectId),
        escapeCsv(`Ch ${ch.chapterNumber}: ${ch.title}`),
        escapeCsv(ch.status),
        ch.timeSpentMinutes,
        pct,
        escapeCsv(ch.lastStudiedAt ?? ''),
      ].join(',')
    );
  }

  for (const sess of sessions) {
    const subj = subjects.find((s) => s.id === sess.subjectId);
    lines.push(
      [
        'Study Session',
        escapeCsv(subj?.name ?? sess.subjectId),
        escapeCsv(sess.mode),
        escapeCsv(sess.notes || 'Focused study'),
        sess.durationMinutes,
        '',
        escapeCsv(sess.date),
      ].join(',')
    );
  }

  for (const ex of exams) {
    const subj = subjects.find((s) => s.id === ex.subjectId);
    lines.push(
      [
        'Exam',
        escapeCsv(subj?.name ?? ex.subjectId),
        escapeCsv(ex.name),
        escapeCsv(ex.examType),
        '',
        ex.percentage ?? '',
        escapeCsv(ex.date),
      ].join(',')
    );
  }

  return lines.join('\n');
}
