import { AcademicGroup, DifficultyLevel, SyllabusVerificationStatus } from '../../types';

export interface ChapterTopicTemplate {
  title: string;
  subtopics: string[];
}

export interface ChapterTemplate {
  number: number;
  stableKey: string;
  title: string;
  banglaTitle?: string;
  topics: ChapterTopicTemplate[];
  concepts?: string[];
  objectives?: string[];
  difficulty: DifficultyLevel;
  estimatedMinutes: number;
  isShortSyllabus?: boolean;
}

export interface SyllabusSubjectTemplate {
  code: string;
  nctbCode?: string;
  name: string;
  shortName: string;
  banglaName?: string;
  paper: '1st Paper' | '2nd Paper' | 'Single';
  category: 'Compulsory' | 'Science' | 'Business Studies' | 'Humanities';
  applicableGroups?: AcademicGroup[];
  color: string;
  iconName: string;
  source: string;
  verificationStatus: SyllabusVerificationStatus;
  editionNote?: string;
  chapters: ChapterTemplate[];
}
