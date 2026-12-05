import React, { useState } from 'react';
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
import { CreatorProfileCard } from './CreatorProfileCard';

interface NavItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const PRIMARY_NAV: NavItem[] = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/subjects', label: 'My Subjects', icon: BookOpen },
  { to: '/planner', label: 'Study Planner', icon: CheckSquare },
  { to: '/timer', label: 'Study Timer', icon: Timer },
  { to: '/revisions', label: 'Revision Center', icon: RefreshCw },
  { to: '/exams', label: 'Exams & Tests', icon: GraduationCap },
  { to: '/analytics', label: 'Analytics', icon: BarChart2 },
  { to: '/weak-chapters', label: 'Weak Chapters', icon: AlertTriangle },
  { to: '/notes', label: 'Notes Center', icon: FileText },
  { to: '/calendar', label: 'Calendar', icon: CalendarDays },
  { to: '/achievements', label: 'Achievements', icon: Award },
  { to: '/account', label: 'Account & Sync', icon: UserCheck },
  { to: '/settings', label: 'Settings', icon: Settings },
];

const MOBILE_BOTTOM_TABS: NavItem[] = [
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

  const currentNav = PRIMARY_NAV.find((n) => location.pathname.startsWith(n.to));

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-[#0B0D17] text-slate-900 dark:text-[#F8FAFC]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 border-r border-slate-200 dark:border-white/8 bg-white dark:bg-[#141827]">
        <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200 dark:border-white/8">
          <button
            onClick={() => navigate('/dashboard')}
            className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0"
          >
            <img
              src="/pwa-192x192.png"
              alt="HSC Study OS"
              className="w-7 h-7 rounded-lg object-cover"
              referrerPolicy="no-referrer"
            />
            <span className="font-display font-bold text-base tracking-tight text-slate-900 dark:text-white">
              HSC Study OS
            </span>
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1" aria-label="Primary Navigation">
          {PRIMARY_NAV.filter((item) =>
            item.to === '/achievements' ? profile?.gamificationEnabled !== false : true
          ).map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap ${
                    isActive
                      ? 'bg-violet-600/12 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/5 hover:text-slate-900 dark:hover:text-slate-100'
                  }`
                }
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-200 dark:border-white/8 space-y-2">
          {activeTimer && (
            <button
              onClick={() => navigate('/timer')}
              className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-violet-600/10 border border-violet-500/20 text-xs font-medium text-violet-700 dark:text-violet-300"
            >
              <span>Active Session</span>
              <span className="font-mono-tabular">{formatTimerMini(timerElapsedMs)}</span>
            </button>
          )}
          <CreatorProfileCard variant="sidebar" />
          <div className="flex items-center justify-between gap-2">
            <PWAInstallButton />
            <button
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="ml-auto inline-flex items-center justify-center min-h-[40px] min-w-[40px] rounded-xl border border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5 transition-colors"
            >
              {resolvedDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </aside>

      {/* Main Viewport */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Compact Mobile Top Bar (h-14) & Desktop Context Header */}
        <header className="sticky top-0 z-30 h-14 px-4 lg:px-8 flex items-center justify-between gap-4 border-b border-slate-200 dark:border-white/8 bg-white/90 dark:bg-[#0B0D17]/90 backdrop-blur-md pt-safe">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => navigate('/dashboard')}
              className="lg:hidden flex items-center gap-2 shrink-0"
              aria-label="HSC Study OS Home"
            >
              <img
                src="/pwa-192x192.png"
                alt="HSC Study OS"
                className="w-7 h-7 rounded-lg object-cover"
                referrerPolicy="no-referrer"
              />
            </button>
            <span className="font-display font-semibold text-sm lg:text-base text-slate-900 dark:text-white truncate">
              {currentNav?.label ?? 'HSC Study OS'}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {!isOnline && (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-600 dark:text-amber-400">
                <WifiOff className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Offline</span>
              </span>
            )}
            {activeTimer && (
              <button
                onClick={() => navigate('/timer')}
                className="lg:hidden inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-violet-600/15 text-violet-700 dark:text-violet-300 text-xs font-mono-tabular font-medium"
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
                className="inline-flex items-center justify-center min-h-[36px] min-w-[36px] rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5"
              >
                {resolvedDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>
            </div>
            <div className="hidden xl:flex items-center gap-2.5 text-xs text-slate-500 dark:text-slate-400 mr-1">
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
              <strong>Sample Data Mode Active:</strong> Demonstration tasks, sessions, and test scores are currently shown alongside an editable sample HSC syllabus.
            </span>
            <button
              onClick={clearSampleData}
              className="font-medium underline underline-offset-2 hover:text-amber-900 dark:hover:text-amber-200 whitespace-nowrap"
            >
              Remove Sample Data
            </button>
          </div>
        )}

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 pb-24 lg:pb-10 max-w-7xl w-full mx-auto flex flex-col">
          <div className="flex-1">{children}</div>
          <CreatorProfileCard variant="banner" className="mt-10" />
        </main>
      </div>

      {/* Mobile Bottom Tab Bar (5 tabs: Home, Subjects, Timer, Planner, More) */}
      <nav
        aria-label="Mobile Navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-[#141827]/95 backdrop-blur-md border-t border-slate-200 dark:border-white/8 pb-safe"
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
                  `flex flex-col items-center justify-center min-h-[44px] transition-colors ${
                    isActive
                      ? 'text-violet-600 dark:text-violet-400'
                      : 'text-slate-500 dark:text-slate-400'
                  }`
                }
              >
                <Icon className="w-5 h-5" />
                <span className="text-[10px] font-medium mt-0.5 leading-none">{tab.label}</span>
              </NavLink>
            );
          })}
          <button
            onClick={() => setMoreOpen((v) => !v)}
            className={`flex flex-col items-center justify-center min-h-[44px] transition-colors ${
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
        <div className="lg:hidden fixed inset-0 z-50 flex items-end bg-black/60 backdrop-blur-xs">
          <div className="w-full rounded-t-3xl bg-white dark:bg-[#141827] border-t border-slate-200 dark:border-white/10 p-5 pb-8 animate-subtle-pop max-h-[80vh] overflow-y-auto">
            <div className="w-10 h-1 rounded-full bg-slate-300 dark:bg-white/15 mx-auto mb-4" />
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                All Modules
              </h2>
              <button
                onClick={() => setMoreOpen(false)}
                aria-label="Close menu"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {PRIMARY_NAV.slice(4)
                .filter((item) =>
                  item.to === '/achievements' ? profile?.gamificationEnabled !== false : true
                )
                .map((item) => {
                  const Icon = item.icon;
                  const active = location.pathname.startsWith(item.to);
                  return (
                    <button
                      key={item.to}
                      onClick={() => {
                        setMoreOpen(false);
                        navigate(item.to);
                      }}
                      className={`flex items-center gap-3 p-3.5 min-h-[48px] rounded-xl border text-left text-sm font-medium transition-colors ${
                        active
                          ? 'border-violet-500/40 bg-violet-500/10 text-violet-700 dark:text-violet-300'
                          : 'border-slate-200 dark:border-white/8 bg-slate-50 dark:bg-[#1B2033] text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0 text-violet-500" />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </div>
              <CreatorProfileCard variant="compact" className="mt-4" />
            </div>
          </div>
      )}
    </div>
  );
};
