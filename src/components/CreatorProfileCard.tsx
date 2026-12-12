import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Bug, Check, Copy, ExternalLink, Mail } from 'lucide-react';

export const CREATOR_FACEBOOK_URL = 'https://www.facebook.com/risatadnan24/';
export const CREATOR_EMAIL = 'risatadnan5@gmail.com';
export const CREATOR_MAILTO_URL =
  'mailto:risatadnan5@gmail.com?subject=HSC%20Study%20OS%20-%20Suggestions%20%26%20Bug%20Report';
export const CREATOR_NAME = 'Risat Adnan';

interface CreatorProfileCardProps {
  showAboutLink?: boolean;
  className?: string;
}

export const CreatorProfileCard: React.FC<CreatorProfileCardProps> = ({
  showAboutLink = true,
  className = '',
}) => {
  const [copied, setCopied] = useState(false);

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(CREATOR_EMAIL);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked; mailto link remains available
    }
  };

  return (
    <aside
      aria-label="Creator profile for suggestions and bug reports"
      className={`os-card px-5 py-4.5 flex flex-col md:flex-row md:items-center justify-between gap-4 ${className}`}
    >
      <div className="flex items-start md:items-center gap-3.5 min-w-0">
        <div className="w-10 h-10 rounded-xl bg-violet-500/12 text-violet-600 dark:text-violet-400 flex items-center justify-center shrink-0">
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
            Found a bug, syllabus issue, or have a suggestion? Send an email to{' '}
            <a
              href={CREATOR_MAILTO_URL}
              className="text-slate-700 dark:text-slate-200 underline underline-offset-2 hover:text-violet-500"
            >
              {CREATOR_EMAIL}
            </a>{' '}
            or message on Facebook.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 shrink-0 self-start md:self-center">
        {showAboutLink && (
          <Link
            to="/about"
            className="os-btn-secondary px-3 py-2 text-xs whitespace-nowrap"
          >
            About
          </Link>
        )}
        <a
          href={CREATOR_MAILTO_URL}
          className="os-btn-secondary px-3.5 py-2 text-xs whitespace-nowrap"
        >
          <Mail className="w-3.5 h-3.5 text-violet-500" />
          <span>Send Email</span>
        </a>
        <button
          type="button"
          onClick={handleCopyEmail}
          title="Copy creator email"
          aria-label="Copy creator email address"
          className="os-btn-secondary px-3 py-2 text-xs"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
          <span className="sr-only sm:not-sr-only">{copied ? 'Copied' : 'Copy'}</span>
        </button>
        <a
          href={CREATOR_FACEBOOK_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="os-btn-primary px-3.5 py-2 text-xs whitespace-nowrap"
        >
          <span>Facebook</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </div>
    </aside>
  );
};
