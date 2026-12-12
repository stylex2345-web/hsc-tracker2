import React from 'react';
import { CheckCircle2, Info, AlertTriangle, XCircle, X } from 'lucide-react';
import { useApp } from '../context/AppContext';

export const ToastContainer: React.FC = () => {
  const { toasts, dismissToast } = useApp();

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed bottom-20 lg:bottom-5 right-4 z-50 flex flex-col gap-2.5 max-w-sm w-[calc(100vw-2rem)] pointer-events-none"
    >
      {toasts.map((toast) => {
        const Icon =
          toast.tone === 'success'
            ? CheckCircle2
            : toast.tone === 'warning'
              ? AlertTriangle
              : toast.tone === 'error'
                ? XCircle
                : Info;

        const badgeClass =
          toast.tone === 'success'
            ? 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400'
            : toast.tone === 'warning'
              ? 'bg-amber-500/12 text-amber-600 dark:text-amber-400'
              : toast.tone === 'error'
                ? 'bg-rose-500/12 text-rose-600 dark:text-rose-400'
                : 'bg-sky-500/12 text-sky-600 dark:text-sky-400';

        return (
          <div
            key={toast.id}
            className="pointer-events-auto animate-subtle-pop flex items-start gap-3 rounded-2xl border border-slate-200/90 dark:border-white/12 bg-white/95 dark:bg-[#181D30]/95 backdrop-blur-xl p-3.5 shadow-[0_14px_34px_-10px_rgba(0,0,0,0.35)]"
          >
            <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${badgeClass}`}>
              <Icon className="w-4 h-4" />
            </div>
            <div className="flex-1 min-w-0 pt-0.5">
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                {toast.title}
              </p>
              {toast.description && (
                <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {toast.description}
                </p>
              )}
            </div>
            <button
              onClick={() => dismissToast(toast.id)}
              aria-label="Dismiss notification"
              className="min-w-[32px] min-h-[32px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/5 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
