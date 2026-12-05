import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bookmark, ExternalLink, FileText, Search } from 'lucide-react';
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
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
          Notes & Resources Center
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Search across all offline study notes, formulas, definitions, bookmarks, and saved chapter links.
        </p>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search notes, formulas, definitions, bookmarks..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#141827] text-sm"
          />
        </div>
        <select
          value={subjectFilter}
          onChange={(e) => setSubjectFilter(e.target.value)}
          className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#141827] px-3 py-2.5 text-sm"
        >
          <option value="All">All Subjects</option>
          {subjects.map((s) => (
            <option key={s.id} value={s.id}>{s.name}</option>
          ))}
        </select>
      </div>

      {chaptersWithContent.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 dark:border-white/8 bg-white dark:bg-[#141827] p-10 text-center">
          <FileText className="w-8 h-8 text-slate-400 mx-auto mb-2" />
          <p className="text-sm text-slate-500">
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
                className="rounded-2xl border border-slate-200 dark:border-white/8 bg-white dark:bg-[#141827] p-5 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {subj?.shortName} · Ch {ch.chapterNumber}
                    </div>
                    <button
                      onClick={() => navigate(`/chapters/${ch.id}`)}
                      className="font-display text-base font-semibold text-slate-900 dark:text-white hover:text-violet-500 text-left"
                    >
                      {ch.title}
                    </button>
                  </div>
                  <button
                    onClick={() => navigate(`/chapters/${ch.id}`)}
                    className="text-xs font-medium text-violet-600 dark:text-violet-400 hover:underline shrink-0"
                  >
                    Open
                  </button>
                </div>

                {ch.notes && (
                  <p className="text-xs text-slate-600 dark:text-slate-300 whitespace-pre-line line-clamp-4">
                    {ch.notes}
                  </p>
                )}

                {ch.formulas && (
                  <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-[#1B2033] text-xs font-mono-tabular text-slate-700 dark:text-slate-200">
                    {ch.formulas}
                  </div>
                )}

                {ch.definitions && (
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    <strong>Definitions:</strong> {ch.definitions}
                  </div>
                )}

                {ch.bookmarks.length > 0 && (
                  <div className="flex flex-wrap gap-2 text-[11px] text-slate-500">
                    {ch.bookmarks.map((b, i) => (
                      <span key={i} className="inline-flex items-center gap-1">
                        <Bookmark className="w-3 h-3 text-violet-500" />
                        {b}
                      </span>
                    ))}
                  </div>
                )}

                {ch.resources.length > 0 && (
                  <div className="flex flex-wrap gap-3 pt-1">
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
                          className="inline-flex items-center gap-1 text-xs text-sky-500 hover:underline"
                        >
                          <ExternalLink className="w-3 h-3" />
                          <span>{r.title}</span>
                        </a>
                      )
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
