import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Award,
  BarChart2,
  BookOpen,
  CalendarDays,
  CheckSquare,
  CornerDownLeft,
  FileText,
  GraduationCap,
  LayoutDashboard,
  Moon,
  RefreshCw,
  Search,
  Settings,
  Sun,
  Timer,
  UserCheck,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';

interface CommandItem {
  id: string;
  label: string;
  subtitle?: string;
  section: 'Quick Actions' | 'Modules' | 'Subjects' | 'Chapters';
  keywords: string;
  icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
  iconColor?: string;
  onSelect: () => void;
}

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({ open, onClose }) => {
  const { subjects, chapters, profile, updateProfile, resolvedDark } = useApp();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
      const t = window.setTimeout(() => inputRef.current?.focus(), 20);
      return () => window.clearTimeout(t);
    }
  }, [open]);

  const items = useMemo<CommandItem[]>(() => {
    const go = (path: string) => () => {
      onClose();
      navigate(path);
    };

    const list: CommandItem[] = [
      {
        id: 'act-timer',
        label: 'Start Focus Study Timer',
        subtitle: 'Open Pomodoro / Deep Focus workspace',
        section: 'Quick Actions',
        keywords: 'focus pomodoro stopwatch start timer study',
        icon: Timer,
        onSelect: go('/timer'),
      },
      {
        id: 'act-planner',
        label: 'Schedule Today’s Study Tasks',
        subtitle: 'Open Smart Study Planner',
        section: 'Quick Actions',
        keywords: 'plan schedule task today planner',
        icon: CheckSquare,
        onSelect: go('/planner'),
      },
      {
        id: 'act-theme',
        label: resolvedDark ? 'Switch to Light Mode' : 'Switch to Dark Mode',
        subtitle: 'Toggle studio color theme',
        section: 'Quick Actions',
        keywords: 'theme light dark mode appearance',
        icon: resolvedDark ? Sun : Moon,
        onSelect: () => {
          if (profile) {
            updateProfile({ ...profile, theme: resolvedDark ? 'light' : 'dark' });
          }
          onClose();
        },
      },
      { id: 'mod-dash', label: 'Dashboard', subtitle: 'Overview & daily progress', section: 'Modules', keywords: 'home dashboard summary', icon: LayoutDashboard, onSelect: go('/dashboard') },
      { id: 'mod-subj', label: 'My Subjects', subtitle: 'All enrolled 1st & 2nd paper subjects', section: 'Modules', keywords: 'subjects syllabus books', icon: BookOpen, onSelect: go('/subjects') },
      { id: 'mod-plan', label: 'Study Planner', subtitle: 'Daily, weekly & monthly task grid', section: 'Modules', keywords: 'planner tasks todo', icon: CheckSquare, onSelect: go('/planner') },
      { id: 'mod-time', label: 'Study Timer', subtitle: 'Pomodoro, deep focus & stopwatch', section: 'Modules', keywords: 'timer clock stopwatch', icon: Timer, onSelect: go('/timer') },
      { id: 'mod-rev', label: 'Revision Center', subtitle: 'Spaced repetition queue', section: 'Modules', keywords: 'revision spaced repetition review', icon: RefreshCw, onSelect: go('/revisions') },
      { id: 'mod-exam', label: 'Exams & Tests', subtitle: 'CQ, MCQ & Model Test scores', section: 'Modules', keywords: 'exams tests marks grades gpa', icon: GraduationCap, onSelect: go('/exams') },
      { id: 'mod-ana', label: 'Study Analytics', subtitle: 'Heatmap, trends & subject hours', section: 'Modules', keywords: 'analytics charts heatmap hours', icon: BarChart2, onSelect: go('/analytics') },
      { id: 'mod-weak', label: 'Weak Chapters', subtitle: 'Auto-prioritized revision targets', section: 'Modules', keywords: 'weak difficult priority', icon: AlertTriangle, onSelect: go('/weak-chapters') },
      { id: 'mod-notes', label: 'Notes Center', subtitle: 'Search saved notes & formulas', section: 'Modules', keywords: 'notes formulas definitions bookmarks', icon: FileText, onSelect: go('/notes') },
      { id: 'mod-cal', label: 'Academic Calendar', subtitle: 'Unified study & exam calendar', section: 'Modules', keywords: 'calendar timeline deadlines', icon: CalendarDays, onSelect: go('/calendar') },
      { id: 'mod-acc', label: 'Account & Cloud Sync', subtitle: 'Sign in or sync backup', section: 'Modules', keywords: 'account login supabase cloud backup', icon: UserCheck, onSelect: go('/account') },
      { id: 'mod-set', label: 'Settings', subtitle: 'Profile, subjects, notifications & exports', section: 'Modules', keywords: 'settings export backup preferences', icon: Settings, onSelect: go('/settings') },
    ];

    if (profile?.gamificationEnabled !== false) {
      list.push({
        id: 'mod-ach',
        label: 'Achievements & Milestones',
        subtitle: 'XP level & study badges',
        section: 'Modules',
        keywords: 'achievements badges xp streak',
        icon: Award,
        onSelect: go('/achievements'),
      });
    }

    for (const s of subjects) {
      list.push({
        id: `subj-${s.id}`,
        label: s.name,
        subtitle: `${s.code} · ${s.paper}${s.banglaName ? ` · ${s.banglaName}` : ''}`,
        section: 'Subjects',
        keywords: `${s.name} ${s.shortName} ${s.code} ${s.banglaName ?? ''}`,
        icon: BookOpen,
        iconColor: s.color,
        onSelect: go(`/subjects/${s.id}`),
      });
    }

    for (const ch of chapters) {
      const subj = subjects.find((s) => s.id === ch.subjectId);
      list.push({
        id: `ch-${ch.id}`,
        label: `Ch ${ch.chapterNumber}: ${ch.title}`,
        subtitle: `${subj?.shortName ?? 'Subject'}${ch.banglaTitle ? ` · ${ch.banglaTitle}` : ''} · ${ch.status}`,
        section: 'Chapters',
        keywords: `${ch.title} ${ch.banglaTitle ?? ''} ${subj?.name ?? ''} ${subj?.shortName ?? ''} chapter ${ch.chapterNumber}`,
        icon: FileText,
        iconColor: subj?.color,
        onSelect: go(`/chapters/${ch.id}`),
      });
    }

    return list;
  }, [subjects, chapters, profile, resolvedDark, updateProfile, navigate, onClose]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      return items.filter((i) => i.section === 'Quick Actions' || i.section === 'Modules' || i.section === 'Subjects').slice(0, 14);
    }
    const terms = q.split(/\s+/).filter(Boolean);
    return items
      .filter((item) => {
        const hay = `${item.label} ${item.subtitle ?? ''} ${item.keywords}`.toLowerCase();
        return terms.every((t) => hay.includes(t));
      })
      .slice(0, 24);
  }, [items, query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((prev) => (filtered.length ? (prev + 1) % filtered.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((prev) => (filtered.length ? (prev - 1 + filtered.length) % filtered.length : 0));
      } else if (e.key === 'Enter' && filtered[activeIndex]) {
        e.preventDefault();
        filtered[activeIndex].onSelect();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, filtered, activeIndex, onClose]);

  useEffect(() => {
    const el = listRef.current?.querySelector(`[data-cmd-idx="${activeIndex}"]`);
    if (el instanceof HTMLElement) {
      el.scrollIntoView({ block: 'nearest' });
    }
  }, [activeIndex]);

  if (!open) return null;

  const groupedSections: Array<CommandItem['section']> = ['Quick Actions', 'Modules', 'Subjects', 'Chapters'];

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/65 backdrop-blur-sm px-4 pt-[10vh] sm:pt-[12vh]"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-label="Quick command palette"
        className="os-modal-panel max-w-xl overflow-hidden"
      >
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-slate-200/85 dark:border-white/[0.08]">
          <Search className="w-4 h-4 text-violet-500 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to any module, HSC subject, or chapter..."
            className="w-full bg-transparent text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close command palette"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/5"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div ref={listRef} className="max-h-[58vh] overflow-y-auto p-2 space-y-3">
          {filtered.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
              No matching subjects, chapters, or modules found.
            </div>
          ) : (
            groupedSections.map((sec) => {
              const secItems = filtered.filter((i) => i.section === sec);
              if (secItems.length === 0) return null;
              return (
                <div key={sec}>
                  <div className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                    {sec}
                  </div>
                  <div className="space-y-0.5">
                    {secItems.map((item) => {
                      const idx = filtered.indexOf(item);
                      const isActive = idx === activeIndex;
                      const Icon = item.icon;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          data-cmd-idx={idx}
                          onMouseEnter={() => setActiveIndex(idx)}
                          onClick={item.onSelect}
                          className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl text-left transition-colors ${
                            isActive
                              ? 'bg-violet-500/14 text-slate-900 dark:text-white'
                              : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100/70 dark:hover:bg-white/[0.04]'
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div
                              className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 bg-slate-100 dark:bg-white/[0.06]"
                              style={item.iconColor ? { backgroundColor: `${item.iconColor}1A` } : undefined}
                            >
                              <Icon
                                className="w-4 h-4"
                                {...(item.iconColor ? { style: { color: item.iconColor } } : {})}
                              />
                            </div>
                            <div className="min-w-0">
                              <div className="text-sm font-medium truncate">{item.label}</div>
                              {item.subtitle && (
                                <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                                  {item.subtitle}
                                </div>
                              )}
                            </div>
                          </div>
                          {isActive && (
                            <CornerDownLeft className="w-3.5 h-3.5 text-violet-500 shrink-0" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="px-4 py-2.5 border-t border-slate-200/80 dark:border-white/[0.07] bg-slate-50/80 dark:bg-[#0E111E]/70 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
          <div className="flex items-center gap-3">
            <span>↑↓ Navigate</span>
            <span>↵ Open</span>
            <span>Esc Close</span>
          </div>
          <span className="font-mono-tabular">{filtered.length} results</span>
        </div>
      </div>
    </div>
  );
};
