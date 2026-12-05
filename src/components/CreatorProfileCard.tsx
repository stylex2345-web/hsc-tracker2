import React from 'react';
import { Link } from 'react-router-dom';
import { Bug, ExternalLink, MessageSquarePlus } from 'lucide-react';

export const CREATOR_FACEBOOK_URL = 'https://www.facebook.com/risatadnan24/';
export const CREATOR_NAME = 'Risat Adnan';

interface CreatorProfileCardProps {
  variant?: 'banner' | 'compact' | 'sidebar';
  showAboutLink?: boolean;
  className?: string;
}

export const CreatorProfileCard: React.FC<CreatorProfileCardProps> = ({
  variant = 'banner',
  showAboutLink = true,
  className = '',
}) => {
  if (variant === 'sidebar') {
    return (
      <a
        href={CREATOR_FACEBOOK_URL}
        target="_blank"
        rel="noopener noreferrer"
        className={`flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl border border-slate-200 dark:border-white/8 bg-slate-50 dark:bg-[#1B2033]/80 hover:border-violet-500/40 transition-colors group ${className}`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-violet-600/15 text-violet-600 dark:text-violet-400 flex items-center justify-center shrink-0">
            <MessageSquarePlus className="w-3.5 h-3.5" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
              Creator Profile
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              {CREATOR_NAME} · Suggestions &amp; Bugs
            </div>
          </div>
        </div>
        <ExternalLink className="w-3.5 h-3.5 text-slate-400 group-hover:text-violet-500 shrink-0 transition-colors" />
      </a>
    );
  }

  if (variant === 'compact') {
    return (
      <div
        className={`rounded-xl border border-slate-200 dark:border-white/8 bg-slate-50 dark:bg-[#1B2033] p-3.5 flex items-center justify-between gap-3 ${className}`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-violet-600/15 text-violet-600 dark:text-violet-400 flex items-center justify-center shrink-0">
            <Bug className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
              Creator Profile · Suggestions &amp; Bugs
            </div>
            <div className="font-display text-sm font-semibold text-slate-900 dark:text-white truncate">
              {CREATOR_NAME}
            </div>
          </div>
        </div>
        <a
          href={CREATOR_FACEBOOK_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0"
        >
          <span>Facebook</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </div>
    );
  }

  return (
    <aside
      aria-label="Creator profile for suggestions and bug reports"
      className={`rounded-2xl border border-slate-200 dark:border-white/8 bg-white dark:bg-[#141827] px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${className}`}
    >
      <div className="flex items-start sm:items-center gap-3.5 min-w-0">
        <div className="w-10 h-10 rounded-xl bg-violet-600/12 text-violet-600 dark:text-violet-400 flex items-center justify-center shrink-0">
          <Bug className="w-4 h-4" />
        </div>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              Creator Profile · {CREATOR_NAME}
            </span>
            <span className="text-xs text-violet-600 dark:text-violet-400 font-medium">
              Suggestions &amp; Bug Reports
            </span>
          </div>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Notice a syllabus mismatch, app bug, or have a feature idea? Message the creator directly on Facebook.
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0 self-start sm:self-center">
        {showAboutLink && (
          <Link
            to="/about"
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5 transition-colors whitespace-nowrap"
          >
            About
          </Link>
        )}
        <a
          href={CREATOR_FACEBOOK_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-medium transition-colors whitespace-nowrap"
        >
          <span>Report / Suggest on Facebook</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </div>
    </aside>
  );
};
