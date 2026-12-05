import assert from 'node:assert/strict';
import {
  calculateStreaks,
  computeWeakChapters,
  deriveChapterStatus,
  getBangladeshHscGrade,
  getChapterCompletion,
} from '../services/analyticsService';
import { createChapterFromTemplate } from '../data/syllabusData';
import { StudySession, Subject } from '../types';
import { addDaysLocal, formatLocalDate } from '../db/database';

// 1. Test Chapter Completion & Auto-Status
const ch = createChapterFromTemplate('subj-phy-1', 1, 'Vectors', ['Dot Product']);
assert.equal(getChapterCompletion(ch), 0);
assert.equal(deriveChapterStatus(ch), 'Not Started');

ch.tasks = ch.tasks.map((t) => ({ ...t, completed: true }));
assert.equal(getChapterCompletion(ch), 100);
assert.equal(deriveChapterStatus(ch), 'Completed');

// 2. Test Bangladesh HSC Grading
assert.equal(getBangladeshHscGrade(85), 'A+');
assert.equal(getBangladeshHscGrade(72), 'A');
assert.equal(getBangladeshHscGrade(60), 'A-');
assert.equal(getBangladeshHscGrade(50), 'B');
assert.equal(getBangladeshHscGrade(40), 'C');
assert.equal(getBangladeshHscGrade(33), 'D');
assert.equal(getBangladeshHscGrade(25), 'F');

// 3. Test Streak Calculation
const today = formatLocalDate(new Date());
const yesterday = addDaysLocal(today, -1);
const twoDaysAgo = addDaysLocal(today, -2);
const sessions: StudySession[] = [
  { id: '1', subjectId: 's1', mode: 'custom', startTime: '', endTime: '', durationMinutes: 120, notes: '', date: today },
  { id: '2', subjectId: 's1', mode: 'custom', startTime: '', endTime: '', durationMinutes: 120, notes: '', date: yesterday },
  { id: '3', subjectId: 's1', mode: 'custom', startTime: '', endTime: '', durationMinutes: 60, notes: '', date: twoDaysAgo },
];
const streaks = calculateStreaks(sessions, 120);
assert.equal(streaks.currentStreak, 3);
assert.equal(streaks.longestStreak, 3);
assert.equal(streaks.goalStreak, 2);

// 4. Test Weak Chapter Detection
const weakCh = createChapterFromTemplate('subj-phy-1', 2, 'Dynamics');
weakCh.understandingLevel = 1;
weakCh.latestTestScore = 40;
const subjects: Subject[] = [
  {
    id: 'subj-phy-1',
    code: 'PHY-1',
    name: 'Physics 1st Paper',
    shortName: 'Physics 1st',
    paper: '1st Paper',
    category: 'Science',
    isOptional: false,
    color: '#6366F1',
    iconName: 'Atom',
    syllabusVersion: 'editable-sample',
    isCustom: false,
    order: 1,
    createdAt: '',
  },
];
const weak = computeWeakChapters([weakCh], subjects, []);
assert.equal(weak.length, 1);
assert.ok(weak[0].priorityScore >= 50);

console.log('All HSC Study OS core unit assertions passed.');
