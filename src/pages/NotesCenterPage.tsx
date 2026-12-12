import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowUpRight, Bookmark, ExternalLink, FileText, Search } from 'lucide-react';
import { useApp } from '../context/AppContext';

export const NotesCenterPage: React.FC = () => {
  const { subjects, chapters } = useApp();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('All');

  const chaptersWithContent = useMemo(() => {
    return chapters.filter((ch) => {
      const hasNotes =
        ch.notes.trim().length > 0 ||
        ch.formulas.trim().length > 0 ||
        ch.definitions.trim().length > 0 ||
        ch.bookmarks.length > 0 ||
        ch.resources.length > 0;
      if (!hasNotes) return false;
      if (subjectFilter !== 'All' && ch.subjectId !== subjectFilter) return false;
      if (!query.trim()) return true;
      const q = query.toLowerCase();
      return (
        ch.title.toLowerCase().includes(q) ||
        ch.notes.toLowerCase().includes(q) ||
        ch.formulas.toLowerCase().includes(q) ||
        ch.definitions.toLowerCase().includes(q) ||
        ch.bookmarks.some((b) => b.toLowerCase().includes(q)) ||
        ch.resources.some((r) => r.title.toLowerCase().includes(q))
      );
    });
  }, [chapters, query, subjectFilter]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
          Notes &amp; Resources Center
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Search across all offline study notes, formulas, definitions, bookmarks, and saved chapter links.
        </p>
      </div>

      <div className="os-card p-3 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search notes, formulas, definitions, bookmarks..."
            className="os-input w-full pl-10 pr-4 py-2.5 text-sm"
          />
        </div>
        <select
          value={subjectFilter}
          onChange={(e) => setSubjectFilter(e.target.value)}
          className="os-input px-3.5 py-2.5 text-sm"
        >
          <option value="All">All Subjects</option>
          {subjects.map((s) => (
            <option key={s.id} value={s.id}>{s.name}</option>
          ))}
        </select>
      </div>

      {chaptersWithContent.length === 0 ? (
        <div className="os-card p-12 text-center">
          <div className="w-12 h-12 rounded-2xl bg-violet-500/12 text-violet-500 flex items-center justify-center mx-auto mb-3">
            <FileText className="w-6 h-6" />
          </div>
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            No Notes or Resources Found
          </h2>
          <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            No saved notes or resources match your search yet. Open any chapter to write offline notes, formulas, or attach links.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {chaptersWithContent.map((ch) => {
            const subj = subjects.find((s) => s.id === ch.subjectId);
            return (
              <div
                key={ch.id}
                className="os-card os-card-interactive p-5 space-y-3 flex flex-col justify-between"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {subj?.shortName} · Ch {ch.chapterNumber}
                      </div>
                      <button
                        onClick={() => navigate(`/chapters/${ch.id}`)}
                        className="mt-0.5 font-display text-base font-semibold text-slate-900 dark:text-white hover:text-violet-500 text-left transition-colors"
                      >
                        {ch.title}
                      </button>
                    </div>
                    <button
                      onClick={() => navigate(`/chapters/${ch.id}`)}
                      className="os-btn-secondary px-3 py-1.5 text-xs shrink-0"
                    >
                      <span>Open</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {ch.notes && (
                    <p className="text-xs text-slate-600 dark:text-slate-300 whitespace-pre-line line-clamp-4 leading-relaxed">
                      {ch.notes}
                    </p>
                  )}

                  {ch.formulas && (
                    <div className="os-surface-subtle p-3 text-xs font-mono-tabular text-slate-700 dark:text-slate-200 whitespace-pre-line">
                      {ch.formulas}
                    </div>
                  )}

                  {ch.definitions && (
                    <div className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                      <strong className="text-slate-700 dark:text-slate-200">Definitions:</strong> {ch.definitions}
                    </div>
                  )}
                </div>

                {(ch.bookmarks.length > 0 || ch.resources.length > 0) && (
                  <div className="pt-2 border-t border-slate-100 dark:border-white/[0.06] space-y-2">
                    {ch.bookmarks.length > 0 && (
                      <div className="flex flex-wrap gap-2.5 text-[11px] text-slate-500 dark:text-slate-400">
                        {ch.bookmarks.map((b, i) => (
                          <span key={i} className="inline-flex items-center gap-1">
                            <Bookmark className="w-3 h-3 text-violet-500 shrink-0" />
                            {b}
                          </span>
                        ))}
                      </div>
                    )}

                    {ch.resources.length > 0 && (
                      <div className="flex flex-wrap gap-3">
                        {ch.resources.map((r) =>
                          r.type === 'image' ? (
                            <span key={r.id} className="text-xs text-slate-500">
                              Image: {r.title}
                            </span>
                          ) : (
                            <a
                              key={r.id}
                              href={r.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-xs font-medium text-sky-600 dark:text-sky-400 hover:underline"
                            >
                              <ExternalLink className="w-3 h-3" />
                              <span>{r.title}</span>
                            </a>
                          )
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
