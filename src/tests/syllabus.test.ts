import assert from 'node:assert/strict';
import {
  HSC_SUBJECT_CATALOG,
  buildSubjectsAndChaptersForCodes,
  createChapterFromTemplate,
  getCatalogForGroup,
  getCatalogSubjectByCode,
  getDefaultSubjectCodesForGroup,
} from '../data/syllabusData';
import { migrateSyllabusPreservingProgress } from '../db/database';
import { Chapter, Subject } from '../types';

// 1. Verify expected subject counts & exact NCTB chapter counts across all groups
const expectedCounts: Record<string, number> = {
  // Compulsory
  'BAN-1': 26,
  'BAN-2': 12,
  'ENG-1': 12,
  'ENG-2': 13,
  ICT: 6,
  // Science + cross-group electives
  'PHY-1': 10,
  'PHY-2': 11,
  'CHE-1': 5,
  'CHE-2': 5,
  'BIO-1': 12,
  'BIO-2': 12,
  'MAT-1': 10,
  'MAT-2': 10,
  'AGR-1': 6,
  'AGR-2': 6,
  'STAT-1': 0, // UNVERIFIED
  'STAT-2': 9,
  // Business Studies
  'ACC-1': 10,
  'ACC-2': 10,
  'FIN-1': 9,
  'FIN-2': 14,
  'BOM-1': 12,
  'BOM-2': 10,
  'PMM-1': 10,
  'PMM-2': 10,
  // Humanities
  'ECO-1': 10,
  'ECO-2': 10,
  'CIV-1': 10,
  'CIV-2': 10,
  'LOG-1': 8,
  'LOG-2': 8,
  'SOC-1': 11,
  'SOC-2': 10,
  'SWK-1': 8,
  'SWK-2': 9,
  'HIS-1': 8,
  'HIS-2': 8,
  'IHC-1': 7,
  'IHC-2': 6,
  'GEO-1': 10,
  'GEO-2': 10,
  'PSY-1': 8,
  'PSY-2': 8,
  // Unverified optional board electives
  'IST-1': 0,
  'IST-2': 0,
  'HSC-1': 0,
  'HSC-2': 0,
};

for (const [code, expectedLen] of Object.entries(expectedCounts)) {
  const tpl = getCatalogSubjectByCode(code);
  assert.ok(tpl, `Missing subject template: ${code}`);
  assert.equal(tpl.chapters.length, expectedLen, `Unexpected chapter count for ${code}`);
}

// 2. Verify NO placeholder titles, sequential chapter numbers, unique stableKeys, and honest unverified flagging
const genericPattern = /^(chapter|topic|unit|lesson)\s+\d+$/i;
const allStableKeys = new Set<string>();

for (const subj of HSC_SUBJECT_CATALOG) {
  if (subj.verificationStatus === 'unverified') {
    assert.equal(subj.chapters.length, 0, `Unverified subject ${subj.code} must not invent chapters`);
    continue;
  }

  assert.ok(subj.chapters.length > 0, `${subj.code} must have verified chapters`);
  subj.chapters.forEach((ch, idx) => {
    assert.equal(ch.number, idx + 1, `${subj.code} chapter numbering out of order at index ${idx}`);
    assert.ok(ch.title.trim().length > 0, `${subj.code} ch ${ch.number} missing title`);
    assert.ok(!genericPattern.test(ch.title.trim()), `${subj.code} ch ${ch.number} has generic title: ${ch.title}`);
    assert.ok(!allStableKeys.has(ch.stableKey), `Duplicate stableKey: ${ch.stableKey}`);
    allStableKeys.add(ch.stableKey);
    assert.ok(ch.topics.length > 0, `${subj.code} ch ${ch.number} must include topics`);
    for (const tp of ch.topics) {
      assert.ok(tp.title.trim().length > 0, `${subj.code} ch ${ch.number} empty topic`);
      assert.ok(!genericPattern.test(tp.title.trim()), `${subj.code} ch ${ch.number} generic topic: ${tp.title}`);
    }
  });
}

// 3. Verify deterministic chapter IDs and Full vs Short syllabus filtering
const scienceFull = buildSubjectsAndChaptersForCodes(
  getDefaultSubjectCodesForGroup('Science'),
  'BIO-1',
  'nctb-full'
);
const scienceShort = buildSubjectsAndChaptersForCodes(
  getDefaultSubjectCodesForGroup('Science'),
  'BIO-1',
  'nctb-short'
);

assert.equal(scienceFull.subjects.length, 13);
assert.equal(scienceFull.chapters.filter((c) => c.subjectId === 'subj-phy-2').length, 11);
assert.ok(
  scienceShort.chapters.filter((c) => c.subjectId === 'subj-phy-1').length <
    scienceFull.chapters.filter((c) => c.subjectId === 'subj-phy-1').length,
  'Short syllabus must filter down Physics 1st chapters'
);
assert.equal(scienceFull.chapters.find((c) => c.subjectId === 'subj-phy-1' && c.chapterNumber === 1)?.id, 'subj-phy-1-ch-1');

// 4. Verify group catalogs include Compulsory + Group + Cross-Group Electives
const humCatalogCodes = new Set(getCatalogForGroup('Humanities').map((s) => s.code));
assert.ok(humCatalogCodes.has('ECO-1'));
assert.ok(humCatalogCodes.has('AGR-1'));
assert.ok(humCatalogCodes.has('STAT-2'));
assert.ok(humCatalogCodes.has('BAN-1'));
assert.ok(!humCatalogCodes.has('PHY-1'));

// 5. Verify non-destructive migration from old v1 DB preserves all user progress & appends missing chapters
const oldPhy2: Subject = {
  id: 'subj-phy-2',
  code: 'PHY-2',
  name: 'Physics 2nd Paper',
  shortName: 'Physics 2nd',
  paper: '2nd Paper',
  category: 'Science',
  isOptional: false,
  color: '#4F46E5',
  iconName: 'Zap',
  syllabusVersion: 'editable-sample',
  isCustom: false,
  order: 1,
  createdAt: '2025-01-01T00:00:00.000Z',
};
const oldEco1: Subject = {
  id: 'subj-eco-1',
  code: 'ECO-1',
  name: 'Economics 1st Paper',
  shortName: 'Economics 1st',
  paper: '1st Paper',
  category: 'Humanities',
  isOptional: false,
  color: '#10B981',
  iconName: 'TrendingUp',
  syllabusVersion: 'editable-sample',
  isCustom: false,
  order: 2,
  createdAt: '2025-01-01T00:00:00.000Z',
};

const phy2Ch1Progress = createChapterFromTemplate('subj-phy-2', 1, 'Thermodynamics', ['Carnot Engine'], {
  uniqueSuffix: 'old99',
});
phy2Ch1Progress.timeSpentMinutes = 145;
phy2Ch1Progress.notes = 'Keep my Carnot derivation notes!';
phy2Ch1Progress.tasks = phy2Ch1Progress.tasks.map((t, idx) => (idx < 4 ? { ...t, completed: true } : t));
phy2Ch1Progress.status = 'In Progress';
phy2Ch1Progress.latestTestScore = 88;
phy2Ch1Progress.testHistory = [
  {
    id: 't-1',
    date: '2025-02-01',
    examType: 'MCQ',
    totalMarks: 25,
    obtainedMarks: 22,
    percentage: 88,
    mistakes: '',
    weakTopics: '',
    improvementNotes: '',
  },
];

const eco1Ch1Progress = createChapterFromTemplate('subj-eco-1', 1, 'Introduction to Microeconomics', ['Utility'], {
  uniqueSuffix: 'eco1',
});
eco1Ch1Progress.notes = 'Important PPF diagram note';
eco1Ch1Progress.status = 'Started';

const eco1Ch2Untouched = createChapterFromTemplate('subj-eco-1', 2, 'Demand, Supply & Market Equilibrium', ['Old Placeholder'], {
  uniqueSuffix: 'eco2',
});

const oldChapters: Chapter[] = [
  phy2Ch1Progress,
  createChapterFromTemplate('subj-phy-2', 2, 'Static Electricity', [], { uniqueSuffix: 'old2' }),
  eco1Ch1Progress,
  eco1Ch2Untouched,
];

const migration = migrateSyllabusPreservingProgress([oldPhy2, oldEco1], oldChapters);
assert.equal(migration.migrated, true);

// PHY-2 upgraded to 11 chapters and Ch 1 preserved exact ID + progress
const migratedPhy2Chapters = migration.chapters.filter((c) => c.subjectId === 'subj-phy-2');
assert.equal(migratedPhy2Chapters.length, 11);
const migratedPhy2Ch1 = migratedPhy2Chapters.find((c) => c.chapterNumber === 1)!;
assert.equal(migratedPhy2Ch1.id, phy2Ch1Progress.id);
assert.equal(migratedPhy2Ch1.timeSpentMinutes, 145);
assert.equal(migratedPhy2Ch1.notes, 'Keep my Carnot derivation notes!');
assert.equal(migratedPhy2Ch1.tasks.filter((t) => t.completed).length, 4);
assert.equal(migratedPhy2Ch1.latestTestScore, 88);
assert.equal(migratedPhy2Ch1.banglaTitle, 'তাপগতিবিদ্যা');
assert.equal(migratedPhy2Chapters.find((c) => c.chapterNumber === 11)?.title, 'Astronomy');

// ECO-1 upgraded to 10 chapters, Ch 1 kept progress, Ch 2 upgraded untouched placeholder to real NCTB chapter
const migratedEcoChapters = migration.chapters.filter((c) => c.subjectId === 'subj-eco-1');
assert.equal(migratedEcoChapters.length, 10);
assert.equal(migratedEcoChapters.find((c) => c.chapterNumber === 1)?.notes, 'Important PPF diagram note');
assert.equal(migratedEcoChapters.find((c) => c.chapterNumber === 1)?.id, eco1Ch1Progress.id);
assert.equal(
  migratedEcoChapters.find((c) => c.chapterNumber === 2)?.banglaTitle,
  'ভোক্তা ও উৎপাদকের আচরণ'
);
assert.equal(migratedEcoChapters.find((c) => c.chapterNumber === 7)?.banglaTitle, 'সংগঠন');

// 6. Switching to nctb-short preserves non-short chapters that have user progress
const phy1Full = buildSubjectsAndChaptersForCodes(['PHY-1'], '', 'nctb-full');
const phy1Ch1 = phy1Full.chapters.find((c) => c.chapterNumber === 1)!;
phy1Ch1.timeSpentMinutes = 30; // Ch 1 is NOT in short syllabus, but user studied it!
const shortSwitch = migrateSyllabusPreservingProgress(phy1Full.subjects, phy1Full.chapters, {
  targetVersion: 'nctb-short',
  pruneUntouchedNonTargetChapters: true,
});
assert.ok(
  shortSwitch.chapters.some((c) => c.chapterNumber === 1 && c.timeSpentMinutes === 30),
  'Chapter with user progress must never be deleted when switching to Short Syllabus'
);

console.log('All HSC Study OS syllabus catalog & non-destructive migration assertions passed.');
