export type EducationBoard =
  | 'Dhaka'
  | 'Chattogram'
  | 'Cumilla'
  | 'Rajshahi'
  | 'Jashore'
  | 'Barishal'
  | 'Sylhet'
  | 'Dinajpur'
  | 'Mymensingh'
  | 'Madrasah'
  | 'Technical'
  | 'Other';

export type AcademicGroup = 'Science' | 'Humanities' | 'Business Studies';

export type ThemePreference = 'dark' | 'light' | 'system';

export type ChapterStatus =
  | 'Not Started'
  | 'Started'
  | 'In Progress'
  | 'Completed'
  | 'Needs Revision'
  | 'Mastered';

export type ChapterStageStatus = 'Pending' | 'In Progress' | 'Done';

export type DifficultyLevel = 'Easy' | 'Medium' | 'Hard';

export type ExamType =
  | 'MCQ'
  | 'CQ'
  | 'Model Test'
  | 'Chapter Test'
  | 'Full Test'
  | 'Practical'
  | 'Mock Exam';

export type TimerMode = 'pomodoro25' | 'focus50' | 'custom' | 'stopwatch' | 'countdown';

export type TaskPriority = 'Low' | 'Medium' | 'High';

export type StudyTaskStatus = 'Pending' | 'In Progress' | 'Completed' | 'Cancelled';

export type StudyTaskCategory = 'Study' | 'Revision' | 'Exam Prep' | 'Homework' | 'Deadline';

export interface NotificationPreferences {
  dailyStudyReminder: boolean;
  dailyStudyTime: string; // HH:mm
  studySessionReminder: boolean;
  revisionReminder: boolean;
  examCountdownReminder: boolean;
  unfinishedTaskReminder: boolean;
  dailyGoalReminder: boolean;
  streakReminder: boolean;
}

export interface TimerSettings {
  pomodoroFocusMinutes: number;
  pomodoroBreakMinutes: number;
  longFocusMinutes: number;
  longBreakMinutes: number;
  customFocusMinutes: number;
  countdownMinutes: number;
  autoSaveSessions: boolean;
  soundEnabled: boolean;
}

export type SyllabusVerificationStatus = 'verified' | 'partial' | 'unverified';

export type SyllabusVersion = 'nctb-full' | 'nctb-short' | 'custom' | 'editable-sample';

export interface BoardExamMilestone {
  id: string;
  title: string;
  subtitle: string;
  targetDaysBefore: number;
  completed: boolean;
  isCustom?: boolean;
}

export interface UserProfile {
  id: string;
  name: string;
  academicYear: string;
  board: EducationBoard;
  group: AcademicGroup;
  selectedSubjectIds: string[];
  optionalSubjectId: string;
  syllabusVersion?: SyllabusVersion;
  dailyGoalMinutes: number;
  preferredSchedule: 'Morning' | 'Afternoon' | 'Evening' | 'Night Owl' | 'Flexible';
  preferredStudySlot: string;
  examDate: string; // YYYY-MM-DD
  boardMilestones?: BoardExamMilestone[];
  theme: ThemePreference;
  notificationsEnabled: boolean;
  notificationPrefs: NotificationPreferences;
  timerSettings: TimerSettings;
  revisionIntervals: number[]; // e.g., [1, 3, 7, 15, 30]
  autoScheduleRevisions: boolean;
  gamificationEnabled: boolean;
  onboardingCompleted: boolean;
  isDemoMode: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Subject {
  id: string;
  code: string;
  nctbCode?: string;
  name: string;
  shortName: string;
  banglaName?: string;
  paper: '1st Paper' | '2nd Paper' | 'Single';
  category: 'Compulsory' | 'Science' | 'Business Studies' | 'Humanities' | 'Custom';
  isOptional: boolean;
  color: string;
  iconName: string;
  syllabusVersion: SyllabusVersion;
  verificationStatus?: SyllabusVerificationStatus;
  source?: string;
  editionNote?: string;
  isCustom: boolean;
  order: number;
  createdAt: string;
}

export interface ChapterTask {
  id: string;
  label: string;
  completed: boolean;
  required: boolean;
}

export interface SubtopicItem {
  id: string;
  title: string;
  completed: boolean;
}

export interface TopicItem {
  id: string;
  title: string;
  completed: boolean;
  subtopics: SubtopicItem[];
}

export interface ChapterResource {
  id: string;
  type: 'youtube' | 'pdf' | 'image' | 'link';
  title: string;
  url: string;
  addedAt: string;
}

export interface ChapterTestRecord {
  id: string;
  date: string;
  examType: ExamType;
  totalMarks: number;
  obtainedMarks: number;
  percentage: number;
  mistakes: string;
  weakTopics: string;
  improvementNotes: string;
}

export interface ChapterRevisionHistory {
  id: string;
  scheduledFor: string;
  completedAt?: string;
  intervalDays: number;
}

export interface Chapter {
  id: string;
  stableKey?: string;
  subjectId: string;
  chapterNumber: number;
  title: string;
  banglaTitle?: string;
  description?: string;
  concepts?: string[];
  objectives?: string[];
  estimatedMinutes?: number;
  isShortSyllabus?: boolean;
  tasks: ChapterTask[];
  topics: TopicItem[];
  status: ChapterStatus;
  manualStatusOverride?: ChapterStatus;
  manualCompletionOverride?: number;
  readingStatus: ChapterStageStatus;
  lectureStatus: ChapterStageStatus;
  notesStatus: ChapterStageStatus;
  mcqStatus: ChapterStageStatus;
  cqStatus: ChapterStageStatus;
  testStatus: ChapterStageStatus;
  revisionStatus: ChapterStageStatus;
  understandingLevel: 1 | 2 | 3 | 4 | 5;
  difficulty: DifficultyLevel;
  timeSpentMinutes: number;
  lastStudiedAt?: string;
  mcqScore?: number;
  cqScore?: number;
  latestTestScore?: number;
  notes: string;
  checklistNotes: { id: string; text: string; checked: boolean }[];
  formulas: string;
  definitions: string;
  bookmarks: string[];
  resources: ChapterResource[];
  testHistory: ChapterTestRecord[];
  isWeakManual: boolean;
  revisionHistory: ChapterRevisionHistory[];
  nextRevisionDate?: string;
  isDemo?: boolean;
}

export interface StudyTask {
  id: string;
  title: string;
  subjectId: string;
  chapterId?: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  priority: TaskPriority;
  status: StudyTaskStatus;
  category: StudyTaskCategory;
  estimatedMinutes: number;
  actualMinutes: number;
  notes: string;
  isDemo?: boolean;
}

export interface StudySession {
  id: string;
  subjectId: string;
  chapterId?: string;
  mode: TimerMode;
  startTime: string;
  endTime: string;
  durationMinutes: number;
  notes: string;
  date: string; // YYYY-MM-DD
  isDemo?: boolean;
}

export interface RevisionItem {
  id: string;
  subjectId: string;
  chapterId: string;
  chapterTitle: string;
  scheduledDate: string; // YYYY-MM-DD
  intervalDays: number;
  status: 'Pending' | 'Completed' | 'Skipped';
  completedAt?: string;
  isDemo?: boolean;
}

export interface ExamRecord {
  id: string;
  name: string;
  subjectId: string;
  chapterId?: string;
  date: string; // YYYY-MM-DD
  totalMarks: number;
  obtainedMarks?: number;
  percentage?: number;
  grade?: string;
  examType: ExamType;
  mistakes: string;
  weakAreas: string;
  notes: string;
  isCompleted: boolean;
  isDemo?: boolean;
}

export interface CalendarEvent {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  startTime?: string;
  endTime?: string;
  type: 'Task' | 'Exam' | 'Revision' | 'Session' | 'Deadline' | 'Personal';
  subjectId?: string;
  notes: string;
  isDemo?: boolean;
}

export interface ActiveTimerState {
  isRunning: boolean;
  isPaused: boolean;
  mode: TimerMode;
  subjectId: string;
  chapterId?: string;
  notes: string;
  targetSeconds: number; // for countdown/pomodoro
  startedAtMs: number | null; // epoch ms when current running stretch started
  accumulatedMs: number; // elapsed ms before current running stretch
  phase: 'focus' | 'break';
  sessionStartedIso: string | null;
}

export interface AchievementDefinition {
  id: string;
  title: string;
  description: string;
  xp: number;
  category: 'Chapters' | 'Time' | 'Consistency' | 'Revision';
}

export interface AchievementUnlock {
  id: string;
  unlockedAt: string;
}

export interface CloudSyncConfig {
  enabled: boolean;
  supabaseUrl: string;
  supabaseAnonKey: string;
  lastSyncedAt?: string;
  userEmail?: string;
}

export interface AuthUser {
  id: string;
  email: string;
  fullName?: string;
  createdAt?: string;
}

export interface AppBackupPayload {
  schemaVersion: number;
  exportedAt: string;
  app: 'HSC Study OS';
  profile: UserProfile | null;
  subjects: Subject[];
  chapters: Chapter[];
  tasks: StudyTask[];
  sessions: StudySession[];
  revisions: RevisionItem[];
  exams: ExamRecord[];
  events: CalendarEvent[];
  achievements: AchievementUnlock[];
}

export interface WeakChapterInsight {
  chapter: Chapter;
  subject?: Subject;
  priorityScore: number; // 0 - 100
  reasons: string[];
}
