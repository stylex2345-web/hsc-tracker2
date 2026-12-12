import React from 'react';
import { Link } from 'react-router-dom';
import { Eye, Users } from 'lucide-react';
import { useApp } from '../context/AppContext';

interface VisitorCounterStripProps {
  variant?: 'landing' | 'dashboard';
  className?: string;
}

export const VisitorCounterStrip: React.FC<VisitorCounterStripProps> = ({
  variant = 'landing',
  className = '',
}) => {
  const { visitorStats } = useApp();
  const { liveVisitors, totalVisitors, connectionState, needsSchemaSetup } = visitorStats;

  const formatNumber = (n: number) => n.toLocaleString('en-US');

  return (
    <div
      aria-label="Live and total visitor statistics"
      className={`os-card px-4 py-3 flex flex-wrap items-center justify-between gap-3 ${className}`}
    >
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
        {/* Live Visitors */}
        <div className="flex items-center gap-2.5">
          <span className="relative flex h-2.5 w-2.5 shrink-0" aria-hidden="true">
            {connectionState === 'live' ? (
              <>
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500" />
              </>
            ) : (
              <span
                className={`relative inline-flex rounded-full h-2.5 w-2.5 ${
                  connectionState === 'connecting' ? 'bg-amber-400 animate-pulse' : 'bg-slate-400'
                }`}
              />
            )}
          </span>
          <div className="flex items-baseline gap-1.5">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Live Visitors:
            </span>
            <span className="font-mono-tabular text-sm font-bold text-slate-900 dark:text-white">
              {connectionState === 'unconfigured'
                ? '—'
                : connectionState === 'connecting' && liveVisitors === null
                  ? '...'
                  : liveVisitors !== null
                    ? formatNumber(liveVisitors)
                    : 'Offline'}
            </span>
          </div>
        </div>

        <span className="hidden sm:inline text-slate-300 dark:text-white/10" aria-hidden="true">
          |
        </span>

        {/* Total Visitors */}
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded-lg bg-violet-500/12 flex items-center justify-center shrink-0">
            <Users className="w-3.5 h-3.5 text-violet-500 dark:text-violet-400" />
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Total Visitors:
            </span>
            <span className="font-mono-tabular text-sm font-bold text-slate-900 dark:text-white">
              {connectionState === 'unconfigured'
                ? '—'
                : totalVisitors !== null
                  ? formatNumber(totalVisitors)
                  : needsSchemaSetup
                    ? 'SQL Setup Required'
                    : '...'}
            </span>
          </div>
        </div>
      </div>

      {/* Contextual link/status */}
      <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
        {connectionState === 'unconfigured' ? (
          <Link
            to="/account"
            className="inline-flex items-center gap-1.5 font-medium text-violet-600 dark:text-violet-400 hover:underline"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Connect Supabase to activate live counters</span>
          </Link>
        ) : needsSchemaSetup ? (
          <Link
            to="/account"
            className="font-medium text-amber-600 dark:text-amber-400 hover:underline"
          >
            Run visitor SQL in Account &amp; Sync
          </Link>
        ) : (
          <span>
            {variant === 'landing'
              ? 'Real-time unique visitor count'
              : 'Real-time active & unique visitors'}
          </span>
        )}
      </div>
    </div>
  );
};
