import React, { useEffect, useState } from 'react';
import { Check, Copy, Download, MoreVertical, Share, Smartphone, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'compact' | 'primary' | 'sheet-card';
  onTriggered?: () => void;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'compact',
  onTriggered,
}) => {
  const { isInstallable, isInstalled, isIOS, isMobile, isInAppBrowser, install } = usePWAInstall();
  const { pushToast } = useApp();
  const [guideOpen, setGuideOpen] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);

  useEffect(() => {
    if (!guideOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setGuideOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [guideOpen]);

  if (isInstalled) return null;

  // On desktop browsers without native prompt support (and non-iOS), hide compact header pill
  // while keeping it visible on all mobile devices and whenever native prompt is ready.
  const shouldRender = isInstallable || isIOS || isMobile || variant === 'sheet-card';
  if (!shouldRender) return null;

  const handleClick = async () => {
    if (isInstallable) {
      const result = await install();
      if (result === 'installed') {
        pushToast({
          title: 'HSC Study OS Installed',
          description: 'Launch anytime from your home screen or app drawer, even offline.',
          tone: 'success',
        });
        onTriggered?.();
        return;
      }
      if (result === 'dismissed') {
        onTriggered?.();
        return;
      }
    }
    setGuideOpen(true);
  };

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedUrl(true);
      pushToast({ title: 'App Link Copied', description: 'Paste in Chrome or Safari to install.', tone: 'success' });
      window.setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      pushToast({ title: 'Copy Failed', description: 'Copy the URL from your browser address bar.', tone: 'warning' });
    }
  };

  const triggerElement =
    variant === 'sheet-card' ? (
      <button
        type="button"
        onClick={handleClick}
        className="w-full mb-3 flex items-center justify-between gap-3 p-3.5 rounded-2xl border border-violet-500/35 bg-gradient-to-r from-violet-500/12 via-indigo-500/10 to-sky-500/10 text-left transition-all active:scale-[0.99]"
      >
        <div className="flex items-center gap-3 min-w-0">
          <span className="w-10 h-10 rounded-xl bg-gradient-to-b from-violet-500 to-indigo-600 text-white flex items-center justify-center shrink-0 shadow-sm">
            <Download className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
              Install App on Mobile
            </div>
            <div className="text-xs text-slate-600 dark:text-slate-300 truncate">
              {isInstallable
                ? 'Tap to install directly to your home screen'
                : 'Add to Home Screen for offline study access'}
            </div>
          </div>
        </div>
        <span className="px-3 py-1.5 rounded-lg bg-violet-600 text-white text-xs font-semibold shrink-0">
          Install
        </span>
      </button>
    ) : variant === 'primary' ? (
      <button
        type="button"
        onClick={handleClick}
        className="os-btn-secondary px-5 py-3.5 text-sm whitespace-nowrap shrink-0 border-violet-500/35 hover:border-violet-500/60"
      >
        <Download className="w-4 h-4 text-violet-500 dark:text-violet-400" />
        <span>Install App</span>
      </button>
    ) : (
      <button
        type="button"
        onClick={handleClick}
        aria-label="Install HSC Study OS App"
        className="os-btn-secondary px-2.5 sm:px-3 min-h-[36px] text-xs whitespace-nowrap shrink-0"
      >
        <Download className="w-3.5 h-3.5 text-violet-500 dark:text-violet-400" />
        <span>Install App</span>
      </button>
    );

  return (
    <>
      {triggerElement}

      {guideOpen && (
        <div
          className="os-modal-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) setGuideOpen(false);
          }}
        >
          <div className="os-modal-panel max-w-sm p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-xl bg-violet-500/15 border border-violet-500/25 flex items-center justify-center shrink-0">
                  <Smartphone className="w-4 h-4 text-violet-500 dark:text-violet-400" />
                </span>
                <div>
                  <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                    Install HSC Study OS
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Works offline like a native app
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setGuideOpen(false)}
                aria-label="Close"
                className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/5"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <div className="os-surface-subtle p-4 space-y-2.5 text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
                <div className="flex items-start gap-2.5">
                  <Share className="w-4 h-4 text-sky-500 shrink-0 mt-0.5" />
                  <span>
                    1. Open in <strong>Safari</strong> and tap the <strong>Share</strong> icon in the bottom/top bar.
                  </span>
                </div>
                <div className="flex items-start gap-2.5">
                  <Download className="w-4 h-4 text-violet-500 shrink-0 mt-0.5" />
                  <span>
                    2. Scroll down and tap <strong>Add to Home Screen</strong>, then tap <strong>Add</strong>.
                  </span>
                </div>
              </div>
            ) : (
              <div className="os-surface-subtle p-4 space-y-2.5 text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
                {isInAppBrowser && (
                  <p className="text-amber-600 dark:text-amber-300 font-medium">
                    You appear to be inside an in-app browser. Open this link in Chrome first to install:
                  </p>
                )}
                <div className="flex items-start gap-2.5">
                  <MoreVertical className="w-4 h-4 text-violet-500 shrink-0 mt-0.5" />
                  <span>
                    1. Tap Chrome&apos;s <strong>⋮</strong> menu in the top-right corner of your mobile browser.
                  </span>
                </div>
                <div className="flex items-start gap-2.5">
                  <Download className="w-4 h-4 text-sky-500 shrink-0 mt-0.5" />
                  <span>
                    2. Select <strong>Install app</strong> (or <strong>Add to Home screen</strong>) and confirm <strong>Install</strong>.
                  </span>
                </div>
              </div>
            )}

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={handleCopyUrl}
                className="os-btn-secondary flex-1 py-2.5 text-xs"
              >
                {copiedUrl ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedUrl ? 'Link Copied' : 'Copy App Link'}</span>
              </button>
              <button
                type="button"
                onClick={() => setGuideOpen(false)}
                className="os-btn-primary flex-1 py-2.5 text-xs"
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
