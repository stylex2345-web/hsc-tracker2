import {
  AcademicGroup,
  Chapter,
  ChapterTask,
  DifficultyLevel,
  Subject,
  SubtopicItem,
  SyllabusVersion,
  TopicItem,
} from '../../types';
import { BUSINESS_SYLLABUS } from './business';
import { COMMON_SUBJECTS_SYLLABUS } from './common-subjects';
import { HUMANITIES_SYLLABUS } from './humanities';
import { SCIENCE_SYLLABUS } from './science';
import { ChapterTemplate, ChapterTopicTemplate, SyllabusSubjectTemplate } from './types';

export type { ChapterTemplate, ChapterTopicTemplate, SyllabusSubjectTemplate };
export type SyllabusTemplate = SyllabusSubjectTemplate;

export {
  BUSINESS_SYLLABUS,
  COMMON_SUBJECTS_SYLLABUS,
  HUMANITIES_SYLLABUS,
  SCIENCE_SYLLABUS,
};

export const DEFAULT_CHAPTER_TASKS: Omit<ChapterTask, 'id'>[] = [
  { label: 'Read textbook', completed: false, required: true },
  { label: 'Understand concepts', completed: false, required: true },
  { label: 'Complete lecture', completed: false, required: true },
  { label: 'Prepare notes', completed: false, required: true },
  { label: 'Practice MCQ', completed: false, required: true },
  { label: 'Practice CQ', completed: false, required: true },
  { label: 'Complete chapter test', completed: false, required: true },
  { label: 'Revise chapter', completed: false, required: true },
];

export const HSC_SUBJECT_CATALOG: SyllabusSubjectTemplate[] = [
  ...COMMON_SUBJECTS_SYLLABUS,
  ...SCIENCE_SYLLABUS,
  ...BUSINESS_SYLLABUS,
  ...HUMANITIES_SYLLABUS,
];

export function getCatalogSubjectByCode(code: string): SyllabusSubjectTemplate | undefined {
  return HSC_SUBJECT_CATALOG.find((s) => s.code === code);
}

export function getDefaultSubjectCodesForGroup(group: AcademicGroup): string[] {
  const compulsory = ['BAN-1', 'BAN-2', 'ENG-1', 'ENG-2', 'ICT'];
  if (group === 'Science') {
    return [...compulsory, 'PHY-1', 'PHY-2', 'CHE-1', 'CHE-2', 'BIO-1', 'BIO-2', 'MAT-1', 'MAT-2'];
  }
  if (group === 'Business Studies') {
    return [...compulsory, 'ACC-1', 'ACC-2', 'FIN-1', 'FIN-2', 'BOM-1', 'BOM-2', 'PMM-1', 'PMM-2'];
  }
  return [...compulsory, 'ECO-1', 'ECO-2', 'CIV-1', 'CIV-2', 'HIS-1', 'HIS-2', 'SOC-1', 'SOC-2'];
}

export function getDefaultOptionalCodeForGroup(group: AcademicGroup): string {
  if (group === 'Science') return 'MAT-1';
  if (group === 'Business Studies') return 'PMM-1';
  return 'SOC-1';
}

export function getCatalogForGroup(group: AcademicGroup): SyllabusSubjectTemplate[] {
  return HSC_SUBJECT_CATALOG.filter(
    (s) =>
      s.category === 'Compulsory' ||
      s.category === group ||
      (Array.isArray(s.applicableGroups) && s.applicableGroups.includes(group))
  );
}

export interface CreateChapterOptions {
  isDemo?: boolean;
  uniqueSuffix?: string;
  stableKey?: string;
  banglaTitle?: string;
  concepts?: string[];
  objectives?: string[];
  estimatedMinutes?: number;
  difficulty?: DifficultyLevel;
  isShortSyllabus?: boolean;
}

export function createChapterFromTemplate(
  subjectId: string,
  chapterNumber: number,
  title: string,
  topicTemplates: Array<string | ChapterTopicTemplate> = [],
  options?: CreateChapterOptions
): Chapter {
  const baseUid = `${subjectId}-ch-${chapterNumber}`;
  const uid = options?.uniqueSuffix ? `${baseUid}-${options.uniqueSuffix}` : baseUid;

  const tasks: ChapterTask[] = DEFAULT_CHAPTER_TASKS.map((t, idx) => ({
    id: `${uid}-task-${idx}`,
    ...t,
  }));

  const topics: TopicItem[] = topicTemplates.map((tp, idx) => {
    const topicId = `${uid}-topic-${idx}`;
    if (typeof tp === 'string') {
      return {
        id: topicId,
        title: tp,
        completed: false,
        subtopics: [],
      };
    }
    const subtopics: SubtopicItem[] = (tp.subtopics || []).map((st, sIdx) => ({
      id: `${topicId}-sub-${sIdx}`,
      title: st,
      completed: false,
    }));
    return {
      id: topicId,
      title: tp.title,
      completed: false,
      subtopics,
    };
  });

  return {
    id: uid,
    stableKey: options?.stableKey || baseUid,
    subjectId,
    chapterNumber,
    title,
    banglaTitle: options?.banglaTitle,
    concepts: options?.concepts,
    objectives: options?.objectives,
    estimatedMinutes: options?.estimatedMinutes,
    isShortSyllabus: options?.isShortSyllabus,
    tasks,
    topics,
    status: 'Not Started',
    readingStatus: 'Pending',
    lectureStatus: 'Pending',
    notesStatus: 'Pending',
    mcqStatus: 'Pending',
    cqStatus: 'Pending',
    testStatus: 'Pending',
    revisionStatus: 'Pending',
    understandingLevel: 3,
    difficulty: options?.difficulty ?? 'Medium',
    timeSpentMinutes: 0,
    notes: '',
    checklistNotes: [],
    formulas: '',
    definitions: '',
    bookmarks: [],
    resources: [],
    testHistory: [],
    isWeakManual: false,
    revisionHistory: [],
    isDemo: options?.isDemo,
  };
}

export function createChapterFromSyllabusEntry(
  subjectId: string,
  tpl: ChapterTemplate,
  options?: { isDemo?: boolean; uniqueSuffix?: string }
): Chapter {
  return createChapterFromTemplate(subjectId, tpl.number, tpl.title, tpl.topics, {
    isDemo: options?.isDemo,
    uniqueSuffix: options?.uniqueSuffix,
    stableKey: tpl.stableKey,
    banglaTitle: tpl.banglaTitle,
    concepts: tpl.concepts,
    objectives: tpl.objectives,
    estimatedMinutes: tpl.estimatedMinutes,
    difficulty: tpl.difficulty,
    isShortSyllabus: tpl.isShortSyllabus,
  });
}

export function selectChaptersForSyllabusVersion(
  tpl: SyllabusSubjectTemplate,
  syllabusVersion: SyllabusVersion
): ChapterTemplate[] {
  if (syllabusVersion === 'nctb-short') {
    const shortChapters = tpl.chapters.filter((ch) => ch.isShortSyllabus === true);
    if (shortChapters.length > 0) {
      return shortChapters;
    }
  }
  return tpl.chapters;
}

export function createSubjectFromTemplate(
  tpl: SyllabusSubjectTemplate,
  options: {
    order: number;
    isOptional?: boolean;
    syllabusVersion?: SyllabusVersion;
    createdAt?: string;
  }
): Subject {
  const subjectId = `subj-${tpl.code.toLowerCase()}`;
  return {
    id: subjectId,
    code: tpl.code,
    nctbCode: tpl.nctbCode,
    name: tpl.name,
    shortName: tpl.shortName,
    banglaName: tpl.banglaName,
    paper: tpl.paper,
    category: tpl.category,
    isOptional: options.isOptional ?? false,
    color: tpl.color,
    iconName: tpl.iconName,
    syllabusVersion: options.syllabusVersion ?? 'nctb-full',
    verificationStatus: tpl.verificationStatus,
    source: tpl.source,
    editionNote: tpl.editionNote,
    isCustom: false,
    order: options.order,
    createdAt: options.createdAt ?? new Date().toISOString(),
  };
}

export function buildSubjectsAndChaptersForCodes(
  selectedCodes: string[],
  optionalCode: string,
  syllabusVersion: SyllabusVersion = 'nctb-full'
): { subjects: Subject[]; chapters: Chapter[] } {
  const now = new Date().toISOString();
  const subjects: Subject[] = [];
  const chapters: Chapter[] = [];
  const uniqueCodes = Array.from(new Set(selectedCodes));

  uniqueCodes.forEach((code, index) => {
    const tpl = getCatalogSubjectByCode(code);
    if (!tpl) return;
    const subject = createSubjectFromTemplate(tpl, {
      order: index + 1,
      isOptional: tpl.code === optionalCode,
      syllabusVersion,
      createdAt: now,
    });
    subjects.push(subject);

    const templateChapters = selectChaptersForSyllabusVersion(tpl, syllabusVersion);
    templateChapters.forEach((ch) => {
      chapters.push(createChapterFromSyllabusEntry(subject.id, ch));
    });
  });

  return { subjects, chapters };
}
