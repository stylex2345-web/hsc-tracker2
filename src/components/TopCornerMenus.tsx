import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bug,
  Check,
  Copy,
  ExternalLink,
  GraduationCap,
  LayoutDashboard,
  Mail,
  MessageSquarePlus,
  Settings,
  ShieldCheck,
  User,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  CREATOR_EMAIL,
  CREATOR_FACEBOOK_URL,
  CREATOR_MAILTO_URL,
  CREATOR_NAME,
} from './CreatorProfileCard';

interface TopCornerMenusProps {
  variant?: 'workspace' | 'landing';
}

export const TopCornerMenus: React.FC<TopCornerMenusProps> = ({ variant = 'workspace' }) => {
  const { profile, authUser } = useApp();
  const navigate = useNavigate();
  const [openMenu, setOpenMenu] = useState<'profile' | 'creator' | null>(null);
  const [copiedEmail, setCopiedEmail] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const handleCopyCreatorEmail = async () => {
    try {
      await navigator.clipboard.writeText(CREATOR_EMAIL);
      setCopiedEmail(true);
      window.setTimeout(() => setCopiedEmail(false), 2000);
    } catch {
      // Clipboard blocked; mailto link remains available
    }
  };

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMenu(null);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const displayName =
    (profile?.name && profile.name !== 'Student' ? profile.name : authUser?.fullName)?.trim() ||
    'Student';
  const initialLetter = displayName.charAt(0).toUpperCase() || 'S';

  return (
    <div ref={containerRef} className="relative flex items-center gap-1.5 sm:gap-2 shrink-0">
      {/* Creator Profile (for suggestions & bug reports) */}
      <button
        type="button"
        onClick={() => setOpenMenu((prev) => (prev === 'creator' ? null : 'creator'))}
        aria-expanded={openMenu === 'creator'}
        aria-label="Creator profile for suggestions and bug reports"
        title="Creator Profile (Suggestions & Bugs)"
        className={`inline-flex items-center gap-1.5 h-9 px-2.5 sm:px-3 rounded-xl border text-xs font-medium transition-all duration-150 active:scale-[0.97] whitespace-nowrap ${
          openMenu === 'creator'
            ? 'border-violet-500/60 bg-violet-500/12 text-violet-700 dark:text-violet-200 shadow-xs'
            : 'border-slate-200/90 dark:border-white/10 bg-slate-50/90 dark:bg-[#1B2033] text-slate-700 dark:text-slate-200 hover:border-violet-500/40 hover:bg-white dark:hover:bg-[#222840]'
        }`}
      >
        <MessageSquarePlus className="w-3.5 h-3.5 text-violet-500 shrink-0" />
        <span>Creator</span>
      </button>

      {/* Student Profile */}
      <button
        type="button"
        onClick={() => setOpenMenu((prev) => (prev === 'profile' ? null : 'profile'))}
        aria-expanded={openMenu === 'profile'}
        aria-label="Student profile"
        title="Student Profile"
        className={`inline-flex items-center gap-2 h-9 pl-1.5 pr-2 sm:pr-3 rounded-xl border text-xs font-medium transition-all duration-150 active:scale-[0.97] whitespace-nowrap ${
          openMenu === 'profile'
            ? 'border-violet-500/60 bg-violet-500/12 text-violet-700 dark:text-violet-200 shadow-xs'
            : 'border-slate-200/90 dark:border-white/10 bg-slate-50/90 dark:bg-[#1B2033] text-slate-800 dark:text-slate-100 hover:border-violet-500/40 hover:bg-white dark:hover:bg-[#222840]'
        }`}
      >
        <span className="w-6 h-6 rounded-lg bg-gradient-to-br from-violet-500/25 to-indigo-500/20 text-violet-700 dark:text-violet-200 font-display font-bold text-xs flex items-center justify-center shrink-0 ring-1 ring-inset ring-violet-500/20">
          {profile?.onboardingCompleted ? initialLetter : <User className="w-3.5 h-3.5" />}
        </span>
        <span className="hidden md:inline max-w-[100px] truncate">{displayName}</span>
      </button>

      {/* Creator Profile Popover */}
      {openMenu === 'creator' && (
        <div
          role="dialog"
          aria-label="Creator profile and feedback"
          className="os-modal-panel absolute right-0 top-full mt-2 w-72 sm:w-80 p-4 z-50"
        >
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-500/20 to-indigo-500/15 text-violet-600 dark:text-violet-300 flex items-center justify-center shrink-0 ring-1 ring-inset ring-violet-500/25">
              <Bug className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Creator Profile · Suggestions &amp; Bugs
              </div>
              <div className="font-display text-sm font-bold text-slate-900 dark:text-white mt-0.5">
                {CREATOR_NAME}
              </div>
            </div>
          </div>

          <p className="mt-3 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            Found a bug, syllabus issue, or have a feature suggestion for HSC Study OS? Email{' '}
            <span className="font-medium text-slate-900 dark:text-white">{CREATOR_EMAIL}</span> or message on Facebook.
          </p>

          <div className="mt-4 flex flex-col gap-2">
            <div className="flex items-center gap-1.5">
              <a
                href={CREATOR_MAILTO_URL}
                onClick={() => setOpenMenu(null)}
                className="os-btn-primary flex-1 px-3.5 py-2.5 text-xs"
              >
                <Mail className="w-3.5 h-3.5" />
                <span>Send Email</span>
              </a>
              <button
                type="button"
                onClick={handleCopyCreatorEmail}
                title={`Copy ${CREATOR_EMAIL}`}
                aria-label="Copy creator email address"
                className="os-btn-secondary h-[38px] px-3 text-xs"
              >
                {copiedEmail ? (
                  <Check className="w-3.5 h-3.5 text-emerald-500" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
            <a
              href={CREATOR_FACEBOOK_URL}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setOpenMenu(null)}
              className="os-btn-secondary w-full px-3.5 py-2 text-xs"
            >
              <span>Message on Facebook</span>
              <ExternalLink className="w-3.5 h-3.5 text-violet-500" />
            </a>
            <button
              type="button"
              onClick={() => {
                setOpenMenu(null);
                navigate('/about');
              }}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200/80 dark:border-white/10 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5 transition-colors"
            >
              About HSC Study OS
            </button>
          </div>
        </div>
      )}

      {/* Student Profile Popover */}
      {openMenu === 'profile' && (
        <div
          role="dialog"
          aria-label="Student profile menu"
          className="os-modal-panel absolute right-0 top-full mt-2 w-72 p-4 z-50"
        >
          <div className="flex items-center gap-3 pb-3 border-b border-slate-100 dark:border-white/8">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-500/20 to-indigo-500/15 text-violet-700 dark:text-violet-200 font-display font-bold text-base flex items-center justify-center shrink-0 ring-1 ring-inset ring-violet-500/25">
              {profile?.onboardingCompleted ? initialLetter : <User className="w-5 h-5" />}
            </div>
            <div className="min-w-0">
              <div className="font-display text-sm font-bold text-slate-900 dark:text-white truncate">
                {displayName}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                {profile?.onboardingCompleted
                  ? `${profile.academicYear} · ${profile.board} Board`
                  : 'Local profile not configured yet'}
              </div>
              {authUser && (
                <div className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400 truncate max-w-full">
                  <ShieldCheck className="w-3 h-3 shrink-0" />
                  <span className="truncate">{authUser.email}</span>
                </div>
              )}
            </div>
          </div>

          {profile?.onboardingCompleted && (
            <div className="py-3 space-y-1.5 text-xs text-slate-600 dark:text-slate-300 border-b border-slate-100 dark:border-white/8">
              <div className="flex items-center justify-between">
                <span className="text-slate-500 dark:text-slate-400">Group</span>
                <span className="font-medium text-slate-900 dark:text-white">{profile.group}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500 dark:text-slate-400">Daily Goal</span>
                <span className="font-mono-tabular font-medium text-slate-900 dark:text-white">
                  {(profile.dailyGoalMinutes / 60).toFixed(1)}h / day
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500 dark:text-slate-400">Target Exam</span>
                <span className="font-mono-tabular font-medium text-slate-900 dark:text-white">
                  {profile.examDate}
                </span>
              </div>
            </div>
          )}

          <div className="mt-3 flex flex-col gap-2">
            {profile?.onboardingCompleted ? (
              <>
                {variant === 'landing' && (
                  <button
                    type="button"
                    onClick={() => {
                      setOpenMenu(null);
                      navigate('/dashboard');
                    }}
                    className="os-btn-primary w-full px-3.5 py-2.5 text-xs"
                  >
                    <LayoutDashboard className="w-3.5 h-3.5" />
                    <span>Open Dashboard</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setOpenMenu(null);
                    navigate('/settings');
                  }}
                  className="os-btn-secondary w-full px-3.5 py-2 text-xs"
                >
                  <Settings className="w-3.5 h-3.5 text-violet-500" />
                  <span>Edit Profile &amp; Subjects</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setOpenMenu(null);
                  navigate('/onboarding');
                }}
                className="os-btn-primary w-full px-3.5 py-2.5 text-xs"
              >
                <GraduationCap className="w-3.5 h-3.5" />
                <span>Set Up Student Profile</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setOpenMenu(null);
                navigate('/account');
              }}
              className="os-btn-secondary w-full px-3.5 py-2 text-xs"
            >
              {authUser ? (
                <>
                  <UserCheck className="w-3.5 h-3.5 text-emerald-500" />
                  <span>Account &amp; Cloud Sync</span>
                </>
              ) : (
                <>
                  <UserPlus className="w-3.5 h-3.5 text-violet-500" />
                  <span>Create Account / Sign In</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
