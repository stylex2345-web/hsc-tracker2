import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Check,
  Copy,
  ExternalLink,
  GraduationCap,
  LayoutDashboard,
  Mail,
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
} from './CreatorProfileCard';

interface TopCornerMenusProps {
  variant?: 'workspace' | 'landing';
}

export const TopCornerMenus: React.FC<TopCornerMenusProps> = ({ variant = 'workspace' }) => {
  const { profile, authUser } = useApp();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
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
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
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
    <div ref={containerRef} className="relative flex items-center shrink-0">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-label="Student profile and account menu"
        title="Profile & Account"
        className={`inline-flex items-center gap-2 h-9 pl-1.5 pr-2.5 rounded-xl border text-xs font-medium transition-all duration-150 active:scale-[0.97] whitespace-nowrap ${
          open
            ? 'border-violet-500/60 bg-violet-500/12 text-violet-700 dark:text-violet-200 shadow-xs'
            : 'border-slate-200/90 dark:border-white/10 bg-white dark:bg-[#1B2033] text-slate-800 dark:text-slate-100 hover:border-violet-500/40'
        }`}
      >
        <span className="w-6 h-6 rounded-lg bg-gradient-to-br from-violet-500/25 to-indigo-500/20 text-violet-700 dark:text-violet-200 font-display font-bold text-xs flex items-center justify-center shrink-0 ring-1 ring-inset ring-violet-500/20">
          {profile?.onboardingCompleted ? initialLetter : <User className="w-3.5 h-3.5" />}
        </span>
        <span className="hidden sm:inline max-w-[100px] truncate">{displayName}</span>
      </button>

      {open && (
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
                  ? `${profile.academicYear} · ${profile.board} · ${profile.group}`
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

          <div className="mt-3 flex flex-col gap-2">
            {profile?.onboardingCompleted ? (
              <>
                {variant === 'landing' && (
                  <button
                    type="button"
                    onClick={() => {
                      setOpen(false);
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
                    setOpen(false);
                    navigate('/settings');
                  }}
                  className="os-btn-secondary w-full px-3.5 py-2 text-xs"
                >
                  <Settings className="w-3.5 h-3.5 text-violet-500" />
                  <span>Edit Profile &amp; Settings</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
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
                setOpen(false);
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

          {/* Quiet Feedback / Creator link */}
          <div className="mt-3 pt-3 border-t border-slate-100 dark:border-white/8 flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
            <a
              href={CREATOR_MAILTO_URL}
              onClick={() => setOpen(false)}
              className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white transition-colors"
            >
              <Mail className="w-3 h-3" />
              <span>Feedback / Bug</span>
            </a>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopyCreatorEmail}
                title={`Copy ${CREATOR_EMAIL}`}
                className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white transition-colors"
              >
                {copiedEmail ? (
                  <Check className="w-3 h-3 text-emerald-500" />
                ) : (
                  <Copy className="w-3 h-3" />
                )}
                <span>{copiedEmail ? 'Copied' : 'Email'}</span>
              </button>
              <a
                href={CREATOR_FACEBOOK_URL}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setOpen(false)}
                className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white transition-colors"
              >
                <span>FB</span>
                <ExternalLink className="w-2.5 h-2.5" />
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
