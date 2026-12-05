import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppProvider, useApp } from './context/AppContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ToastContainer } from './components/ToastContainer';
import { AppShell } from './components/AppShell';
import { LandingPage } from './pages/LandingPage';
import { OnboardingPage } from './pages/OnboardingPage';
import { DashboardPage } from './pages/DashboardPage';
import { SubjectsPage } from './pages/SubjectsPage';
import { SubjectDetailPage } from './pages/SubjectDetailPage';
import { ChapterDetailPage } from './pages/ChapterDetailPage';
import { PlannerPage } from './pages/PlannerPage';
import { TimerPage } from './pages/TimerPage';
import { RevisionCenterPage } from './pages/RevisionCenterPage';
import { ExamsPage } from './pages/ExamsPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { WeakChaptersPage } from './pages/WeakChaptersPage';
import { NotesCenterPage } from './pages/NotesCenterPage';
import { CalendarPage } from './pages/CalendarPage';
import { AchievementsPage } from './pages/AchievementsPage';
import { SettingsPage } from './pages/SettingsPage';
import { AboutPage } from './pages/AboutPage';
import { PrivacyPage } from './pages/PrivacyPage';
import { AccountPage } from './pages/AccountPage';
import { isNativePlatform } from './services/nativeBridge';

const WorkspaceGuard: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isLoading, dbError, profile } = useApp();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-[#0B0D17] flex items-center justify-center p-6">
        <div className="w-full max-w-md space-y-4">
          <div className="h-6 w-40 rounded-lg bg-slate-200 dark:bg-white/10 animate-pulse" />
          <div className="h-32 rounded-2xl bg-slate-200 dark:bg-white/5 animate-pulse" />
          <div className="h-24 rounded-2xl bg-slate-200 dark:bg-white/5 animate-pulse" />
        </div>
      </div>
    );
  }

  if (dbError) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-[#0B0D17] flex items-center justify-center p-6">
        <div className="max-w-md rounded-2xl border border-rose-500/30 bg-white dark:bg-[#141827] p-6 text-center">
          <h2 className="font-display text-lg font-semibold">Storage Initialization Error</h2>
          <p className="mt-2 text-sm text-slate-500">{dbError}</p>
        </div>
      </div>
    );
  }

  if (!profile?.onboardingCompleted) {
    return <Navigate to="/onboarding" replace />;
  }

  return <AppShell>{children}</AppShell>;
};

const AccountRoute: React.FC = () => {
  const { isLoading, dbError, profile } = useApp();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-[#0B0D17] flex items-center justify-center p-6">
        <div className="w-8 h-8 rounded-xl bg-violet-600/20" />
      </div>
    );
  }

  if (dbError) {
    return <AccountPage standalone />;
  }

  if (profile?.onboardingCompleted) {
    return (
      <AppShell>
        <AccountPage />
      </AppShell>
    );
  }

  return <AccountPage standalone />;
};

const RootEntry: React.FC = () => {
  const { isLoading, profile } = useApp();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-[#0B0D17] flex items-center justify-center">
        <div className="w-8 h-8 rounded-xl bg-violet-600/20" />
      </div>
    );
  }

  // On native Android / installed standalone PWA, open straight into Dashboard or Onboarding
  const isStandalone =
    isNativePlatform() ||
    window.matchMedia('(display-mode: standalone)').matches;

  if (isStandalone) {
    return <Navigate to={profile?.onboardingCompleted ? '/dashboard' : '/onboarding'} replace />;
  }

  return <LandingPage />;
};

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<RootEntry />} />
            <Route path="/landing" element={<LandingPage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/privacy" element={<PrivacyPage />} />
            <Route path="/onboarding" element={<OnboardingPage />} />
            <Route path="/account" element={<AccountRoute />} />

            <Route
              path="/dashboard"
              element={
                <WorkspaceGuard>
                  <DashboardPage />
                </WorkspaceGuard>
              }
            />
            <Route
              path="/subjects"
              element={
                <WorkspaceGuard>
                  <SubjectsPage />
                </WorkspaceGuard>
              }
            />
            <Route
              path="/subjects/:subjectId"
              element={
                <WorkspaceGuard>
                  <SubjectDetailPage />
                </WorkspaceGuard>
              }
            />
            <Route
              path="/chapters/:chapterId"
              element={
                <WorkspaceGuard>
                  <ChapterDetailPage />
                </WorkspaceGuard>
              }
            />
            <Route
              path="/planner"
              element={
                <WorkspaceGuard>
                  <PlannerPage />
                </WorkspaceGuard>
              }
            />
            <Route
              path="/timer"
              element={
                <WorkspaceGuard>
                  <TimerPage />
                </WorkspaceGuard>
              }
            />
            <Route
              path="/revisions"
              element={
                <WorkspaceGuard>
                  <RevisionCenterPage />
                </WorkspaceGuard>
              }
            />
            <Route
              path="/exams"
              element={
                <WorkspaceGuard>
                  <ExamsPage />
                </WorkspaceGuard>
              }
            />
            <Route
              path="/analytics"
              element={
                <WorkspaceGuard>
                  <AnalyticsPage />
                </WorkspaceGuard>
              }
            />
            <Route
              path="/weak-chapters"
              element={
                <WorkspaceGuard>
                  <WeakChaptersPage />
                </WorkspaceGuard>
              }
            />
            <Route
              path="/notes"
              element={
                <WorkspaceGuard>
                  <NotesCenterPage />
                </WorkspaceGuard>
              }
            />
            <Route
              path="/calendar"
              element={
                <WorkspaceGuard>
                  <CalendarPage />
                </WorkspaceGuard>
              }
            />
            <Route
              path="/achievements"
              element={
                <WorkspaceGuard>
                  <AchievementsPage />
                </WorkspaceGuard>
              }
            />
            <Route
              path="/settings"
              element={
                <WorkspaceGuard>
                  <SettingsPage />
                </WorkspaceGuard>
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          <ToastContainer />
        </BrowserRouter>
      </AppProvider>
    </ErrorBoundary>
  );
}
