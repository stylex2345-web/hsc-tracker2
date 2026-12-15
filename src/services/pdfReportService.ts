import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  Chapter,
  ExamRecord,
  RevisionItem,
  StudySession,
  Subject,
  UserProfile,
} from '../types';
import {
  calculateStreaks,
  computeWeakChapters,
  filterByDateRange,
  formatMinutesToHours,
  getBangladeshHscGrade,
  getDaysUntilExam,
  getOverallCompletion,
  getSubjectCompletion,
} from './analyticsService';
import { formatLocalDate } from '../db/database';

export type ReportDateRange = '7d' | '30d' | '90d' | 'year' | 'all';

export interface PdfReportOptions {
  dateRange: ReportDateRange;
  includeAnalytics: boolean;
  includeSubjectProgress: boolean;
  includeExams: boolean;
  includeWeakChapters: boolean;
  includeRecentSessions: boolean;
}

export interface PdfReportInput {
  profile: UserProfile | null;
  subjects: Subject[];
  chapters: Chapter[];
  sessions: StudySession[];
  revisions: RevisionItem[];
  exams: ExamRecord[];
}

export interface GeneratedPdfReport {
  filename: string;
  base64: string;
  blob: Blob;
}

const RANGE_LABELS: Record<ReportDateRange, string> = {
  '7d': 'Last 7 Days',
  '30d': 'Last 30 Days',
  '90d': 'Last 90 Days',
  year: 'This Year',
  all: 'All Time',
};

function sanitizePdfText(input: string | undefined | null, fallback = '-'): string {
  if (!input) return fallback;
  // Standard PDF Helvetica supports Basic Latin & Latin-1. Strip unsupported codepoints cleanly.
  const cleaned = input
    .replace(/[\u0980-\u09FF]+/g, '')
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned || fallback;
}

function getTableFinalY(doc: jsPDF, fallbackY: number): number {
  const internal = doc as unknown as { lastAutoTable?: { finalY?: number } };
  return typeof internal.lastAutoTable?.finalY === 'number'
    ? internal.lastAutoTable.finalY
    : fallbackY;
}

function ensureSpace(doc: jsPDF, currentY: number, neededHeight: number): number {
  const pageHeight = doc.internal.pageSize.getHeight();
  if (currentY + neededHeight > pageHeight - 20) {
    doc.addPage();
    return 18;
  }
  return currentY;
}

function drawSectionHeading(doc: jsPDF, title: string, subtitle: string | null, y: number): number {
  let nextY = ensureSpace(doc, y, 22);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(20, 24, 39);
  doc.text(title, 14, nextY);

  if (subtitle) {
    nextY += 4.5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    doc.text(subtitle, 14, nextY);
  }

  nextY += 2.5;
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.35);
  doc.line(14, nextY, doc.internal.pageSize.getWidth() - 14, nextY);
  return nextY + 4.5;
}

export function generateHscPdfReport(
  data: PdfReportInput,
  options: PdfReportOptions
): GeneratedPdfReport {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const todayStr = formatLocalDate(new Date());

  const filteredSessions = filterByDateRange(data.sessions, options.dateRange);
  const filteredExams = filterByDateRange(data.exams, options.dateRange);
  const subjectMap = new Map(data.subjects.map((s) => [s.id, s]));
  const chapterMap = new Map(data.chapters.map((c) => [c.id, c]));

  // Header Banner (#141827 dark studio slate with #8B5CF6 accent bar)
  doc.setFillColor(20, 24, 39);
  doc.rect(0, 0, pageWidth, 38, 'F');
  doc.setFillColor(139, 92, 246);
  doc.rect(0, 38, pageWidth, 1.5, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(248, 250, 252);
  doc.text('HSC Study OS - Academic & Exam Report', 14, 15.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(203, 213, 225);
  const studentName = sanitizePdfText(data.profile?.name, 'HSC Student');
  const groupLabel = sanitizePdfText(data.profile?.group, 'Science');
  const boardLabel = sanitizePdfText(data.profile?.board, 'Dhaka');
  const yearLabel = sanitizePdfText(data.profile?.academicYear, 'HSC');
  doc.text(
    `Student: ${studentName}  |  Group: ${groupLabel}  |  ${boardLabel} Board  |  ${yearLabel}`,
    14,
    23.5
  );

  const daysUntilExam = getDaysUntilExam(data.profile?.examDate);
  const countdownText =
    daysUntilExam !== null
      ? daysUntilExam >= 0
        ? `HSC Countdown: ${daysUntilExam}d`
        : 'HSC Exam Period'
      : 'Exam Date: Not set';
  doc.setFontSize(8.5);
  doc.setTextColor(148, 163, 184);
  doc.text(
    `Scope: ${RANGE_LABELS[options.dateRange]}  |  Generated: ${todayStr}  |  ${countdownText}`,
    14,
    30.5
  );

  let y = 48;

  // Compute Core Metrics
  const overallProgress = getOverallCompletion(data.chapters);
  const completedChapters = data.chapters.filter(
    (c) => c.status === 'Completed' || c.status === 'Mastered'
  ).length;
  const lifetimeMinutes = data.sessions.reduce((s, x) => s + x.durationMinutes, 0);
  const rangeMinutes = filteredSessions.reduce((s, x) => s + x.durationMinutes, 0);
  const dailyGoal = data.profile?.dailyGoalMinutes ?? 240;
  const { currentStreak, longestStreak } = calculateStreaks(data.sessions, dailyGoal);

  const minutesByDate = new Map<string, number>();
  for (const s of filteredSessions) {
    minutesByDate.set(s.date, (minutesByDate.get(s.date) ?? 0) + s.durationMinutes);
  }
  const activeDaysCount = minutesByDate.size;
  const goalMetDays = Array.from(minutesByDate.values()).filter((m) => m >= dailyGoal).length;
  const goalCompletionRate = activeDaysCount
    ? Math.round((goalMetDays / activeDaysCount) * 100)
    : 0;
  const avgDailyMinutes = activeDaysCount ? Math.round(rangeMinutes / activeDaysCount) : 0;

  const scoredExams = filteredExams.filter(
    (e) => e.isCompleted && typeof e.percentage === 'number'
  );
  const avgExamScore = scoredExams.length
    ? Math.round(scoredExams.reduce((s, e) => s + (e.percentage ?? 0), 0) / scoredExams.length)
    : null;
  const highestExamScore = scoredExams.length
    ? Math.max(...scoredExams.map((e) => e.percentage ?? 0))
    : null;
  const completedRevisions = data.revisions.filter((r) => r.status === 'Completed').length;

  // Section 1: Analytics Overview KPI Grid
  if (options.includeAnalytics) {
    y = drawSectionHeading(
      doc,
      '1. Study Analytics Summary',
      `Calculated from local IndexedDB records (${RANGE_LABELS[options.dateRange]})`,
      y
    );

    const kpis = [
      {
        label: 'Syllabus Mastery',
        value: `${overallProgress}%`,
        sub: `${completedChapters} / ${data.chapters.length} chapters done`,
      },
      {
        label: `Study Time (${RANGE_LABELS[options.dateRange]})`,
        value: formatMinutesToHours(rangeMinutes),
        sub: `Lifetime: ${formatMinutesToHours(lifetimeMinutes)}`,
      },
      {
        label: 'Consistency & Streak',
        value: `${currentStreak}d active`,
        sub: `Best: ${longestStreak}d | ${activeDaysCount} active days`,
      },
      {
        label: 'Daily Goal Attainment',
        value: `${goalCompletionRate}%`,
        sub: `Avg active day: ${formatMinutesToHours(avgDailyMinutes)}`,
      },
      {
        label: 'Exam Score Average',
        value:
          avgExamScore !== null
            ? `${avgExamScore}% (${getBangladeshHscGrade(avgExamScore)})`
            : 'No scores yet',
        sub:
          highestExamScore !== null
            ? `Highest: ${highestExamScore}% (${scoredExams.length} graded)`
            : 'Log tests in Exams & Tests',
      },
      {
        label: 'Spaced Revisions',
        value: `${completedRevisions}`,
        sub: `Pending: ${data.revisions.filter((r) => r.status === 'Pending').length} scheduled`,
      },
    ];

    const colGap = 4;
    const cardW = (pageWidth - 28 - colGap * 2) / 3;
    const cardH = 19.5;

    kpis.forEach((kpi, idx) => {
      const col = idx % 3;
      const row = Math.floor(idx / 3);
      const x = 14 + col * (cardW + colGap);
      const cardY = y + row * (cardH + 3.5);

      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(226, 232, 240);
      doc.setLineWidth(0.3);
      doc.roundedRect(x, cardY, cardW, cardH, 2.2, 2.2, 'FD');

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(100, 116, 139);
      doc.text(kpi.label, x + 3, cardY + 5);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      doc.setTextColor(15, 23, 42);
      doc.text(kpi.value, x + 3, cardY + 11.5);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7);
      doc.setTextColor(100, 116, 139);
      doc.text(kpi.sub, x + 3, cardY + 16.5);
    });

    y += cardH * 2 + 12;
  }

  // Section 2: Subject-Wise Syllabus & Study Breakdown
  if (options.includeSubjectProgress) {
    y = drawSectionHeading(
      doc,
      '2. Subject-Wise Syllabus & Performance Breakdown',
      'Chapter completion, study time logged, and average exam grade per subject',
      y
    );

    if (data.subjects.length === 0) {
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(9);
      doc.setTextColor(100, 116, 139);
      doc.text('No active subjects configured in workspace.', 14, y + 3);
      y += 10;
    } else {
      const subjectRows = data.subjects.map((subj) => {
        const subjChapters = data.chapters.filter((c) => c.subjectId === subj.id);
        const doneCount = subjChapters.filter(
          (c) => c.status === 'Completed' || c.status === 'Mastered'
        ).length;
        const pct = getSubjectCompletion(subj.id, data.chapters);
        const mins = filteredSessions
          .filter((s) => s.subjectId === subj.id)
          .reduce((acc, s) => acc + s.durationMinutes, 0);
        const subjExams = scoredExams.filter((e) => e.subjectId === subj.id);
        const avg = subjExams.length
          ? Math.round(subjExams.reduce((acc, e) => acc + (e.percentage ?? 0), 0) / subjExams.length)
          : null;

        return [
          sanitizePdfText(subj.name) + (subj.isOptional ? ' (4th)' : ''),
          sanitizePdfText(subj.paper),
          `${pct}%`,
          `${doneCount}/${subjChapters.length}`,
          formatMinutesToHours(mins),
          avg !== null ? `${avg}% (${getBangladeshHscGrade(avg)})` : '-',
        ];
      });

      autoTable(doc, {
        startY: y,
        head: [['Subject', 'Paper', 'Completion', 'Chapters', 'Study Time', 'Avg Exam (Grade)']],
        body: subjectRows,
        margin: { left: 14, right: 14 },
        theme: 'grid',
        styles: {
          font: 'helvetica',
          fontSize: 8.5,
          cellPadding: 2.6,
          textColor: [30, 41, 59],
          lineColor: [226, 232, 240],
          lineWidth: 0.25,
        },
        headStyles: {
          fillColor: [20, 24, 39],
          textColor: [248, 250, 252],
          fontStyle: 'bold',
          fontSize: 8,
        },
        alternateRowStyles: {
          fillColor: [248, 250, 252],
        },
        columnStyles: {
          2: { halign: 'right', fontStyle: 'bold' },
          3: { halign: 'right' },
          4: { halign: 'right' },
          5: { halign: 'right' },
        },
      });

      y = getTableFinalY(doc, y) + 9;
    }
  }

  // Section 3: Exams & Test Score Ledger
  if (options.includeExams) {
    y = drawSectionHeading(
      doc,
      '3. Exam & Test Score Report',
      `Bangladesh HSC grading scale · ${filteredExams.length} exam record${filteredExams.length === 1 ? '' : 's'} in range`,
      y
    );

    if (filteredExams.length === 0) {
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(9);
      doc.setTextColor(100, 116, 139);
      doc.text('No exams recorded in the selected date range.', 14, y + 3);
      y += 10;
    } else {
      const sortedExams = [...filteredExams].sort((a, b) => b.date.localeCompare(a.date));
      const examRows = sortedExams.map((ex) => {
        const subj = subjectMap.get(ex.subjectId);
        const marksStr =
          ex.isCompleted && typeof ex.obtainedMarks === 'number'
            ? `${ex.obtainedMarks}/${ex.totalMarks}`
            : `/${ex.totalMarks}`;
        const pctStr =
          ex.isCompleted && typeof ex.percentage === 'number' ? `${ex.percentage}%` : 'Upcoming';
        const gradeStr = ex.isCompleted && ex.grade ? ex.grade : '-';
        const notesParts = [ex.weakAreas, ex.mistakes].filter(Boolean).join(' | ');

        return [
          ex.date,
          sanitizePdfText(ex.name),
          sanitizePdfText(subj?.shortName, 'Subject'),
          sanitizePdfText(ex.examType),
          marksStr,
          pctStr,
          gradeStr,
          sanitizePdfText(notesParts, '-'),
        ];
      });

      autoTable(doc, {
        startY: y,
        head: [['Date', 'Exam Name', 'Subject', 'Type', 'Marks', 'Score', 'Grade', 'Weak Areas / Notes']],
        body: examRows,
        margin: { left: 14, right: 14 },
        theme: 'grid',
        styles: {
          font: 'helvetica',
          fontSize: 8,
          cellPadding: 2.3,
          textColor: [30, 41, 59],
          lineColor: [226, 232, 240],
          lineWidth: 0.25,
          overflow: 'linebreak',
        },
        headStyles: {
          fillColor: [99, 102, 241],
          textColor: [255, 255, 255],
          fontStyle: 'bold',
          fontSize: 7.8,
        },
        alternateRowStyles: {
          fillColor: [248, 250, 252],
        },
        columnStyles: {
          0: { cellWidth: 20 },
          4: { halign: 'right', cellWidth: 16 },
          5: { halign: 'right', cellWidth: 15, fontStyle: 'bold' },
          6: { halign: 'center', cellWidth: 13, fontStyle: 'bold' },
        },
      });

      y = getTableFinalY(doc, y) + 9;
    }
  }

  // Section 4: Weak Chapters Requiring Focus
  if (options.includeWeakChapters) {
    const weakList = computeWeakChapters(data.chapters, data.subjects, data.revisions).slice(0, 15);
    y = drawSectionHeading(
      doc,
      '4. Weak Chapters & Revision Priority',
      `${weakList.length} priority chapter${weakList.length === 1 ? '' : 's'} flagged for targeted review`,
      y
    );

    if (weakList.length === 0) {
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(9);
      doc.setTextColor(100, 116, 139);
      doc.text('No weak chapters currently flagged. Great consistency!', 14, y + 3);
      y += 10;
    } else {
      const weakRows = weakList.map((item) => [
        `Ch ${item.chapter.chapterNumber}: ${sanitizePdfText(item.chapter.title)}`,
        sanitizePdfText(item.subject?.shortName, '-'),
        `${item.priorityScore}/100`,
        `${item.chapter.understandingLevel}/5`,
        sanitizePdfText(item.reasons.join('; '), '-'),
      ]);

      autoTable(doc, {
        startY: y,
        head: [['Chapter', 'Subject', 'Priority', 'Understanding', 'Diagnostic Reasons']],
        body: weakRows,
        margin: { left: 14, right: 14 },
        theme: 'grid',
        styles: {
          font: 'helvetica',
          fontSize: 8,
          cellPadding: 2.3,
          textColor: [30, 41, 59],
          lineColor: [226, 232, 240],
          lineWidth: 0.25,
        },
        headStyles: {
          fillColor: [20, 24, 39],
          textColor: [248, 250, 252],
          fontStyle: 'bold',
          fontSize: 7.8,
        },
        alternateRowStyles: {
          fillColor: [248, 250, 252],
        },
        columnStyles: {
          2: { halign: 'right', cellWidth: 18, fontStyle: 'bold' },
          3: { halign: 'center', cellWidth: 23 },
        },
      });

      y = getTableFinalY(doc, y) + 9;
    }
  }

  // Section 5: Recent Study Sessions Log
  if (options.includeRecentSessions) {
    const recentSessions = [...filteredSessions]
      .sort((a, b) => b.date.localeCompare(a.date) || b.endTime.localeCompare(a.endTime))
      .slice(0, 25);

    y = drawSectionHeading(
      doc,
      '5. Study Sessions Log',
      `Most recent ${recentSessions.length} logged session${recentSessions.length === 1 ? '' : 's'} in range`,
      y
    );

    if (recentSessions.length === 0) {
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(9);
      doc.setTextColor(100, 116, 139);
      doc.text('No study sessions logged in the selected date range.', 14, y + 3);
      y += 10;
    } else {
      const sessionRows = recentSessions.map((sess) => {
        const subj = subjectMap.get(sess.subjectId);
        const ch = sess.chapterId ? chapterMap.get(sess.chapterId) : undefined;
        return [
          sess.date,
          sanitizePdfText(subj?.shortName, 'General'),
          ch ? `Ch ${ch.chapterNumber}: ${sanitizePdfText(ch.title)}` : 'General study',
          sanitizePdfText(sess.mode),
          formatMinutesToHours(sess.durationMinutes),
          sanitizePdfText(sess.notes, '-'),
        ];
      });

      autoTable(doc, {
        startY: y,
        head: [['Date', 'Subject', 'Chapter', 'Mode', 'Duration', 'Session Notes']],
        body: sessionRows,
        margin: { left: 14, right: 14 },
        theme: 'grid',
        styles: {
          font: 'helvetica',
          fontSize: 7.8,
          cellPadding: 2.2,
          textColor: [30, 41, 59],
          lineColor: [226, 232, 240],
          lineWidth: 0.25,
        },
        headStyles: {
          fillColor: [20, 24, 39],
          textColor: [248, 250, 252],
          fontStyle: 'bold',
          fontSize: 7.8,
        },
        alternateRowStyles: {
          fillColor: [248, 250, 252],
        },
        columnStyles: {
          0: { cellWidth: 20 },
          4: { halign: 'right', cellWidth: 18, fontStyle: 'bold' },
        },
      });
    }
  }

  // Page numbers & footer on every page
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.25);
    doc.line(14, pageHeight - 13, pageWidth - 14, pageHeight - 13);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(
      'Generated offline by HSC Study OS · Academic progress & exam score ledger',
      14,
      pageHeight - 8.5
    );
    doc.text(`Page ${p} of ${totalPages}`, pageWidth - 14, pageHeight - 8.5, {
      align: 'right',
    });
  }

  const slugName = studentName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'student';
  const filename = `hsc-study-os-report-${slugName}-${todayStr}.pdf`;
  const dataUri = doc.output('datauristring');
  const base64 = dataUri.includes(',') ? dataUri.split(',')[1] : dataUri;
  const blob = doc.output('blob');

  return { filename, base64, blob };
}
