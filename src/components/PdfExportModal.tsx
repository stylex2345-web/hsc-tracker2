import React, { useEffect, useMemo, useState } from 'react';
import { CheckSquare, Download, FileText, Printer, Square, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { filterByDateRange, formatMinutesToHours } from '../services/analyticsService';
import { exportPdfCrossPlatform } from '../services/nativeBridge';
import {
  generateHscPdfReport,
  PdfReportOptions,
  ReportDateRange,
} from '../services/pdfReportService';

interface PdfExportModalProps {
  open: boolean;
  onClose: () => void;
  initialRange?: ReportDateRange;
  preset?: 'analytics' | 'exams' | 'full';
}

const RANGE_OPTIONS: Array<{ id: ReportDateRange; label: string }> = [
  { id: '7d', label: '7 Days' },
  { id: '30d', label: '30 Days' },
  { id: '90d', label: '90 Days' },
  { id: 'year', label: 'This Year' },
  { id: 'all', label: 'All Time' },
];

export const PdfExportModal: React.FC<PdfExportModalProps> = ({
  open,
  onClose,
  initialRange = 'all',
  preset = 'full',
}) => {
  const { profile, subjects, chapters, sessions, revisions, exams, pushToast } = useApp();

  const [dateRange, setDateRange] = useState<ReportDateRange>(initialRange);
  const [includeAnalytics, setIncludeAnalytics] = useState(true);
  const [includeSubjectProgress, setIncludeSubjectProgress] = useState(true);
  const [includeExams, setIncludeExams] = useState(true);
  const [includeWeakChapters, setIncludeWeakChapters] = useState(preset !== 'exams');
  const [includeRecentSessions, setIncludeRecentSessions] = useState(preset !== 'exams');
  const [busyAction, setBusyAction] = useState<'download' | 'print' | null>(null);

  useEffect(() => {
    if (!open) return;
    setDateRange(initialRange);
    setIncludeAnalytics(true);
    setIncludeSubjectProgress(true);
    setIncludeExams(true);
    setIncludeWeakChapters(preset !== 'exams');
    setIncludeRecentSessions(preset !== 'exams');
  }, [open, initialRange, preset]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const previewStats = useMemo(() => {
    const filteredSessions = filterByDateRange(sessions, dateRange);
    const filteredExams = filterByDateRange(exams, dateRange);
    const totalMinutes = filteredSessions.reduce((acc, s) => acc + s.durationMinutes, 0);
    return {
      sessionsCount: filteredSessions.length,
      examsCount: filteredExams.length,
      subjectsCount: subjects.length,
      studyTime: formatMinutesToHours(totalMinutes),
    };
  }, [sessions, exams, subjects.length, dateRange]);

  if (!open) return null;

  const selectedCount = [
    includeAnalytics,
    includeSubjectProgress,
    includeExams,
    includeWeakChapters,
    includeRecentSessions,
  ].filter(Boolean).length;

  const buildReport = () => {
    const opts: PdfReportOptions = {
      dateRange,
      includeAnalytics,
      includeSubjectProgress,
      includeExams,
      includeWeakChapters,
      includeRecentSessions,
    };
    return generateHscPdfReport(
      { profile, subjects, chapters, sessions, revisions, exams },
      opts
    );
  };

  const handleDownloadPdf = async () => {
    if (selectedCount === 0) {
      pushToast({
        title: 'Select at least one section',
        description: 'Choose one or more report sections before exporting.',
        tone: 'warning',
      });
      return;
    }

    setBusyAction('download');
    try {
      const report = buildReport();
      const result = await exportPdfCrossPlatform(report.filename, report.base64, report.blob);
      pushToast({
        title: result.method === 'native-share' ? 'PDF Ready to Share' : 'PDF Report Exported',
        description: report.filename,
        tone: 'success',
      });
      onClose();
    } catch (err) {
      pushToast({
        title: 'PDF Export Failed',
        description: err instanceof Error ? err.message : 'Unable to generate PDF document.',
        tone: 'error',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handlePrintPdf = async () => {
    if (selectedCount === 0) {
      pushToast({
        title: 'Select at least one section',
        description: 'Choose one or more report sections before printing.',
        tone: 'warning',
      });
      return;
    }

    setBusyAction('print');
    try {
      const report = buildReport();
      const blobUrl = URL.createObjectURL(report.blob);
      const iframe = document.createElement('iframe');
      iframe.style.position = 'fixed';
      iframe.style.width = '0';
      iframe.style.height = '0';
      iframe.style.border = '0';
      iframe.style.opacity = '0';
      iframe.style.pointerEvents = 'none';
      iframe.src = blobUrl;

      let cleaned = false;
      const cleanup = () => {
        if (cleaned) return;
        cleaned = true;
        window.setTimeout(() => {
          iframe.remove();
          URL.revokeObjectURL(blobUrl);
        }, 4000);
      };

      iframe.onload = () => {
        try {
          iframe.contentWindow?.focus();
          iframe.contentWindow?.print();
          cleanup();
        } catch {
          cleanup();
          window.print();
        }
      };

      document.body.appendChild(iframe);
      window.setTimeout(cleanup, 60000);
    } catch {
      window.print();
    } finally {
      setBusyAction(null);
    }
  };

  const sectionItems: Array<{
    key: string;
    label: string;
    detail: string;
    checked: boolean;
    toggle: () => void;
  }> = [
    {
      key: 'analytics',
      label: 'Study Analytics Summary',
      detail: 'Overall syllabus progress, streaks, focus time, goal rate',
      checked: includeAnalytics,
      toggle: () => setIncludeAnalytics((v) => !v),
    },
    {
      key: 'subjects',
      label: 'Subject-Wise Syllabus Breakdown',
      detail: 'Completion %, chapters finished, hours & grade per subject',
      checked: includeSubjectProgress,
      toggle: () => setIncludeSubjectProgress((v) => !v),
    },
    {
      key: 'exams',
      label: 'Exam & Test Score Report',
      detail: 'Marks, percentages, Bangladesh HSC grades & weak areas',
      checked: includeExams,
      toggle: () => setIncludeExams((v) => !v),
    },
    {
      key: 'weak',
      label: 'Weak Chapters & Revision Focus',
      detail: 'Priority score, understanding level & diagnostic reasons',
      checked: includeWeakChapters,
      toggle: () => setIncludeWeakChapters((v) => !v),
    },
    {
      key: 'sessions',
      label: 'Recent Study Sessions Log',
      detail: 'Up to 25 recent focused sessions with durations and notes',
      checked: includeRecentSessions,
      toggle: () => setIncludeRecentSessions((v) => !v),
    },
  ];

  return (
    <div
      className="os-modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="os-modal-panel max-w-lg p-6 space-y-5 max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-violet-500/15 border border-violet-500/25 flex items-center justify-center shrink-0">
              <FileText className="w-4 h-4 text-violet-500 dark:text-violet-400" />
            </div>
            <div>
              <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                Export Academic Report (PDF)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                100% offline formatted A4 report for sharing or printing.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/5"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Date Range Picker */}
        <div>
          <span className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">
            Report Timeframe
          </span>
          <div className="os-segmented w-full overflow-x-auto">
            {RANGE_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setDateRange(opt.id)}
                className={`flex-1 px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-all ${
                  dateRange === opt.id
                    ? 'bg-white dark:bg-[#1B2033] text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Live Data Scope Preview */}
        <div className="os-surface-subtle p-3.5 grid grid-cols-3 gap-3 text-center">
          <div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">Study Time</div>
            <div className="mt-0.5 font-mono-tabular text-sm font-bold text-slate-900 dark:text-white">
              {previewStats.studyTime}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">Exams Included</div>
            <div className="mt-0.5 font-mono-tabular text-sm font-bold text-violet-600 dark:text-violet-400">
              {previewStats.examsCount}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">Subjects</div>
            <div className="mt-0.5 font-mono-tabular text-sm font-bold text-slate-900 dark:text-white">
              {previewStats.subjectsCount}
            </div>
          </div>
        </div>

        {/* Sections Checklist */}
        <div className="space-y-2">
          <span className="block text-xs font-medium text-slate-500 dark:text-slate-400">
            Included Sections ({selectedCount}/5)
          </span>
          <div className="space-y-1.5">
            {sectionItems.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={item.toggle}
                className={`w-full p-3 rounded-xl border text-left flex items-start gap-3 transition-all ${
                  item.checked
                    ? 'border-violet-500/40 bg-violet-500/[0.08] text-slate-900 dark:text-white'
                    : 'border-slate-200/80 dark:border-white/[0.07] bg-slate-50/70 dark:bg-[#1B2033]/65 text-slate-500 dark:text-slate-400 hover:border-slate-300 dark:hover:border-white/15'
                }`}
              >
                {item.checked ? (
                  <CheckSquare className="w-4 h-4 text-violet-500 dark:text-violet-400 mt-0.5 shrink-0" />
                ) : (
                  <Square className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
                )}
                <div className="min-w-0">
                  <div className="text-xs font-semibold">{item.label}</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    {item.detail}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Actions */}
        <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2 border-t border-slate-100 dark:border-white/[0.07]">
          <button
            type="button"
            onClick={onClose}
            className="os-btn-secondary px-4 py-2.5 text-xs"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={busyAction !== null || selectedCount === 0}
            onClick={handlePrintPdf}
            className="os-btn-secondary px-4 py-2.5 text-xs"
          >
            <Printer className="w-3.5 h-3.5 text-sky-500" />
            <span>{busyAction === 'print' ? 'Preparing...' : 'Print PDF'}</span>
          </button>
          <button
            type="button"
            disabled={busyAction !== null || selectedCount === 0}
            onClick={handleDownloadPdf}
            className="os-btn-primary px-4 py-2.5 text-xs"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{busyAction === 'download' ? 'Generating...' : 'Download PDF Report'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
