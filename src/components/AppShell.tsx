import React, { useEffect, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Award,
  BarChart2,
  BookOpen,
  CalendarDays,
  CheckSquare,
  FileText,
  GraduationCap,
  LayoutDashboard,
  MoreHorizontal,
  Moon,
  RefreshCw,
  Search,
  Settings,
  Sun,
  Timer,
  UserCheck,
  WifiOff,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { PWAInstallButton } from './PWAInstallButton';
import { TopCornerMenus } from './TopCornerMenus';
import { CommandPalette } from './CommandPalette';

interface NavItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  section: 'core' | 'insights' | 'system';
}

const PRIMARY_NAV: NavItem[] = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, section: 'core' },
  { to: '/subjects', label: 'My Subjects', icon: BookOpen, section: 'core' },
  { to: '/planner', label: 'Study Planner', icon: CheckSquare, section: 'core' },
  { to: '/timer', label: 'Study Timer', icon: Timer, section: 'core' },
  { to: '/revisions', label: 'Revision Center', icon: RefreshCw, section: 'insights' },
  { to: '/exams', label: 'Exams & Tests', icon: GraduationCap, section: 'insights' },
  { to: '/analytics', label: 'Analytics', icon: BarChart2, section: 'insights' },
  { to: '/weak-chapters', label: 'Weak Chapters', icon: AlertTriangle, section: 'insights' },
  { to: '/notes', label: 'Notes Center', icon: FileText, section: 'insights' },
  { to: '/calendar', label: 'Calendar', icon: CalendarDays, section: 'insights' },
  { to: '/achievements', label: 'Achievements', icon: Award, section: 'system' },
  { to: '/account', label: 'Account & Sync', icon: UserCheck, section: 'system' },
  { to: '/settings', label: 'Settings', icon: Settings, section: 'system' },
];

const NAV_GROUPS: Array<{ id: NavItem['section']; label: string }> = [
  { id: 'core', label: 'Workspace' },
  { id: 'insights', label: 'Mastery & Analytics' },
  { id: 'system', label: 'Account & System' },
];

const MOBILE_BOTTOM_TABS: Array<{
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { to: '/dashboard', label: 'Home', icon: LayoutDashboard },
  { to: '/subjects', label: 'Subjects', icon: BookOpen },
  { to: '/timer', label: 'Timer', icon: Timer },
  { to: '/planner', label: 'Planner', icon: CheckSquare },
];

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { profile, updateProfile, resolvedDark, activeTimer, timerElapsedMs, clearSampleData } = useApp();
  const isOnline = useOnlineStatus();
  const location = useLocation();
  const navigate = useNavigate();
  const [moreOpen, setMoreOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);

  useEffect(() => {
    const onGlobalKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onGlobalKey);
    return () => window.removeEventListener('keydown', onGlobalKey);
  }, []);

  useEffect(() => {
    if (!moreOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMoreOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [moreOpen]);

  const toggleTheme = () => {
    if (!profile) return;
    const nextTheme = resolvedDark ? 'light' : 'dark';
    updateProfile({ ...profile, theme: nextTheme });
  };

  const formatTimerMini = (ms: number) => {
    const totalSec = Math.floor(ms / 1000);
    const m = Math.floor(totalSec / 60);
    const s = totalSec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const visibleNav = PRIMARY_NAV.filter((item) =>
    item.to === '/achievements' ? profile?.gamificationEnabled !== false : true
  );
  const currentNav = PRIMARY_NAV.find((n) => location.pathname.startsWith(n.to));

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-[#0B0D17] text-slate-900 dark:text-[#F8FAFC]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 border-r border-slate-200/85 dark:border-white/[0.07] bg-white/95 dark:bg-[#111524] backdrop-blur-xl">
        <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200/85 dark:border-white/[0.07]">
          <button
            onClick={() => navigate('/dashboard')}
            className="flex items-center gap-3 text-left whitespace-nowrap shrink-0 group"
          >
            <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-violet-500/20 to-sky-500/20 p-0.5 ring-1 ring-inset ring-violet-500/25 shrink-0 transition-transform duration-150 group-hover:scale-105">
              <img
                src="/pwa-192x192.png"
                alt="HSC Study OS"
                className="w-full h-full rounded-[10px] object-cover"
                referrerPolicy="no-referrer"
              />
            </span>
            <div className="min-w-0">
              <div className="font-display font-bold text-sm tracking-tight text-slate-900 dark:text-white leading-tight">
                HSC Study OS
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 leading-tight mt-0.5">
                {profile?.group ?? 'Academic'} Workspace
              </div>
            </div>
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5" aria-label="Primary Navigation">
          {NAV_GROUPS.map((group) => {
            const items = visibleNav.filter((item) => item.section === group.id);
            if (items.length === 0) return null;
            return (
              <div key={group.id}>
                <div className="px-3 mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                  {group.label}
                </div>
                <div className="space-y-0.5">
                  {items.map((item) => {
                    const Icon = item.icon;
                    return (
                      <NavLink
                        key={item.to}
                        to={item.to}
                        className={({ isActive }) =>
                          `group flex items-center gap-3 px-3 py-2 rounded-xl text-[13px] font-medium transition-all duration-150 whitespace-nowrap ${
                            isActive
                              ? 'bg-gradient-to-r from-violet-600/14 to-indigo-500/8 text-violet-700 dark:from-violet-500/20 dark:to-indigo-500/10 dark:text-violet-200 ring-1 ring-inset ring-violet-500/25 shadow-[0_2px_10px_-4px_rgba(139,92,246,0.3)]'
                              : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100/80 dark:hover:bg-white/[0.045] hover:text-slate-900 dark:hover:text-slate-100'
                          }`
                        }
                      >
                        {({ isActive }) => (
                          <>
                            <Icon
                              className={`w-4 h-4 shrink-0 transition-colors ${
                                isActive
                                  ? 'text-violet-600 dark:text-violet-300'
                                  : 'text-slate-400 dark:text-slate-500 group-hover:text-slate-700 dark:group-hover:text-slate-200'
                              }`}
                            />
                            <span className="truncate">{item.label}</span>
                          </>
                        )}
                      </NavLink>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-200/85 dark:border-white/[0.07] space-y-2.5 bg-slate-50/60 dark:bg-[#0D101D]/60">
          {activeTimer && (
            <button
              onClick={() => navigate('/timer')}
              className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl bg-gradient-to-r from-violet-600/15 to-sky-500/10 border border-violet-500/25 text-xs font-medium text-violet-700 dark:text-violet-200 hover:border-violet-500/45 transition-all active:scale-[0.98]"
            >
              <span className="flex items-center gap-2">
                <Timer className="w-3.5 h-3.5 text-violet-500" />
                <span>{activeTimer.isPaused ? 'Timer Paused' : 'Focus Active'}</span>
              </span>
              <span className="font-mono-tabular font-semibold">{formatTimerMini(timerElapsedMs)}</span>
            </button>
          )}
          <div className="flex items-center justify-between gap-2">
            <PWAInstallButton />
            <button
              onClick={toggleTheme}
              aria-label="Toggle theme"
              title={resolvedDark ? 'Switch to light theme' : 'Switch to dark theme'}
              className="ml-auto inline-flex items-center justify-center min-h-[38px] min-w-[38px] rounded-xl border border-slate-200/90 dark:border-white/10 bg-white dark:bg-[#1B2033] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#232942] transition-all active:scale-[0.96]"
            >
              {resolvedDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-violet-600" />}
            </button>
          </div>
        </div>
      </aside>

      {/* Main Viewport */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Compact Mobile Top Bar (h-14) & Desktop Context Header */}
        <header className="sticky top-0 z-30 h-14 px-4 lg:px-8 flex items-center justify-between gap-4 border-b border-slate-200/85 dark:border-white/[0.07] bg-white/85 dark:bg-[#0B0D17]/85 backdrop-blur-xl pt-safe">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => navigate('/dashboard')}
              className="lg:hidden flex items-center gap-2 shrink-0 min-h-[36px]"
              aria-label="HSC Study OS Home"
            >
              <img
                src="/pwa-192x192.png"
                alt="HSC Study OS"
                className="w-7 h-7 rounded-lg object-cover ring-1 ring-violet-500/25"
                referrerPolicy="no-referrer"
              />
            </button>
            <div className="flex items-center gap-2 min-w-0">
              <span className="hidden lg:inline text-xs text-slate-400 dark:text-slate-500">
                HSC Study OS
              </span>
              <span className="hidden lg:inline text-xs text-slate-300 dark:text-slate-700">/</span>
              <span className="font-display font-semibold text-sm lg:text-[15px] text-slate-900 dark:text-white truncate">
                {currentNav?.label ?? 'Workspace'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              aria-label="Quick search and jump (Ctrl+K)"
              title="Quick Jump (Ctrl+K)"
              className="inline-flex items-center gap-2 h-9 px-2.5 sm:px-3 rounded-xl border border-slate-200/90 dark:border-white/10 bg-slate-50/90 dark:bg-[#1B2033] text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:border-violet-500/40 transition-all text-xs"
            >
              <Search className="w-3.5 h-3.5 text-violet-500 shrink-0" />
              <span className="hidden sm:inline whitespace-nowrap">Quick Jump</span>
              <kbd className="hidden md:inline-block font-mono-tabular text-[10px] text-slate-400 dark:text-slate-500 pl-1 border-l border-slate-200 dark:border-white/10">
                ⌘K
              </kbd>
            </button>
            {!isOnline && (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-600 dark:text-amber-400">
                <WifiOff className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Offline</span>
              </span>
            )}
            {activeTimer && (
              <button
                onClick={() => navigate('/timer')}
                className="lg:hidden inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-violet-600/15 border border-violet-500/25 text-violet-700 dark:text-violet-300 text-xs font-mono-tabular font-semibold"
              >
                <Timer className="w-3.5 h-3.5" />
                {formatTimerMini(timerElapsedMs)}
              </button>
            )}
            <div className="lg:hidden flex items-center gap-1">
              <PWAInstallButton />
              <button
                onClick={toggleTheme}
                aria-label="Toggle theme"
                className="inline-flex items-center justify-center min-h-[36px] min-w-[36px] rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5 transition-colors"
              >
                {resolvedDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-violet-600" />}
              </button>
            </div>
            <div className="hidden xl:flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mr-1.5">
              <span>{profile?.academicYear ?? 'HSC'}</span>
              <span aria-hidden="true">·</span>
              <span>{profile?.board ?? 'Dhaka'} Board</span>
              <span aria-hidden="true">·</span>
              <span>{profile?.group ?? 'Science'}</span>
            </div>
            <TopCornerMenus variant="workspace" />
          </div>
        </header>

        {/* Clear Sample Mode Banner when demo dataset is active */}
        {profile?.isDemoMode && (
          <div className="px-4 lg:px-8 py-2.5 bg-amber-500/10 border-b border-amber-500/20 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-800 dark:text-amber-300">
            <span>
              <strong>Sample Data Mode Active:</strong> Demonstration tasks, sessions, and test scores are currently shown alongside an editable HSC syllabus.
            </span>
            <button
              onClick={clearSampleData}
              className="font-semibold underline underline-offset-2 hover:text-amber-900 dark:hover:text-amber-200 whitespace-nowrap"
            >
              Remove Sample Data
            </button>
          </div>
        )}

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 pb-24 lg:pb-12 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Tab Bar (5 tabs: Home, Subjects, Timer, Planner, More) */}
      <nav
        aria-label="Mobile Navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/92 dark:bg-[#111524]/92 backdrop-blur-xl border-t border-slate-200/85 dark:border-white/[0.08] pb-safe"
      >
        <div className="grid grid-cols-5 h-14 items-center">
          {MOBILE_BOTTOM_TABS.map((tab) => {
            const Icon = tab.icon;
            return (
              <NavLink
                key={tab.to}
                to={tab.to}
                onClick={() => setMoreOpen(false)}
                className={({ isActive }) =>
                  `relative flex flex-col items-center justify-center min-h-[44px] transition-colors ${
                    isActive
                      ? 'text-violet-600 dark:text-violet-400'
                      : 'text-slate-500 dark:text-slate-400'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon className="w-5 h-5" />
                    <span className="text-[10px] font-medium mt-0.5 leading-none">{tab.label}</span>
                    {isActive && (
                      <span className="w-1 h-1 rounded-full bg-violet-500 mt-1" aria-hidden="true" />
                    )}
                  </>
                )}
              </NavLink>
            );
          })}
          <button
            onClick={() => setMoreOpen((v) => !v)}
            aria-expanded={moreOpen}
            className={`relative flex flex-col items-center justify-center min-h-[44px] transition-colors ${
              moreOpen
                ? 'text-violet-600 dark:text-violet-400'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <MoreHorizontal className="w-5 h-5" />
            <span className="text-[10px] font-medium mt-0.5 leading-none">More</span>
          </button>
        </div>
      </nav>

      {/* Mobile "More" Bottom Sheet */}
      {moreOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 flex items-end bg-slate-950/60 backdrop-blur-sm"
          onClick={() => setMoreOpen(false)}
        >
          <div
            className="w-full rounded-t-3xl bg-white dark:bg-[#141827] border-t border-slate-200 dark:border-white/12 p-5 pb-8 animate-sheet-up max-h-[82vh] overflow-y-auto shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-white/15 mx-auto mb-4" />
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  All Modules
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {profile?.academicYear ?? 'HSC'} · {profile?.board ?? 'Dhaka'} · {profile?.group ?? 'Science'}
                </p>
              </div>
              <button
                onClick={() => setMoreOpen(false)}
                aria-label="Close menu"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/5"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <PWAInstallButton variant="sheet-card" onTriggered={() => setMoreOpen(false)} />
            <div className="grid grid-cols-2 gap-2.5">
              {visibleNav.slice(4).map((item) => {
                const Icon = item.icon;
                const active = location.pathname.startsWith(item.to);
                return (
                  <button
                    key={item.to}
                    onClick={() => {
                      setMoreOpen(false);
                      navigate(item.to);
                    }}
                    className={`flex items-center gap-3 p-3.5 min-h-[52px] rounded-xl border text-left text-sm font-medium transition-all active:scale-[0.98] ${
                      active
                        ? 'border-violet-500/45 bg-violet-500/12 text-violet-700 dark:text-violet-200'
                        : 'border-slate-200/85 dark:border-white/8 bg-slate-50 dark:bg-[#1B2033] text-slate-700 dark:text-slate-200 hover:border-violet-500/30'
                    }`}
                  >
                    <span className="w-8 h-8 rounded-lg bg-violet-500/12 flex items-center justify-center shrink-0">
                      <Icon className="w-4 h-4 text-violet-500 dark:text-violet-400" />
                    </span>
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </div>
  );
};
