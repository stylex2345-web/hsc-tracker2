import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { ExamRecord, NotificationPreferences, RevisionItem, UserProfile } from '../types';

export type NotificationPermissionState = 'granted' | 'denied' | 'prompt' | 'unsupported';

export async function checkNotificationPermission(): Promise<NotificationPermissionState> {
  if (Capacitor.isNativePlatform()) {
    try {
      const status = await LocalNotifications.checkPermissions();
      if (status.display === 'granted') return 'granted';
      if (status.display === 'denied') return 'denied';
      return 'prompt';
    } catch {
      return 'unsupported';
    }
  }

  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission as NotificationPermissionState;
}

export async function requestNotificationPermission(): Promise<NotificationPermissionState> {
  if (Capacitor.isNativePlatform()) {
    try {
      const status = await LocalNotifications.requestPermissions();
      if (status.display === 'granted') return 'granted';
      if (status.display === 'denied') return 'denied';
      return 'prompt';
    } catch {
      return 'unsupported';
    }
  }

  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }

  try {
    const res = await Notification.requestPermission();
    return res as NotificationPermissionState;
  } catch {
    return 'denied';
  }
}

export async function sendImmediateNotification(title: string, body: string): Promise<void> {
  const perm = await checkNotificationPermission();
  if (perm !== 'granted') return;

  if (Capacitor.isNativePlatform()) {
    try {
      await LocalNotifications.schedule({
        notifications: [
          {
            id: Math.floor(Date.now() % 2147483000),
            title,
            body,
            schedule: { at: new Date(Date.now() + 500) },
          },
        ],
      });
      return;
    } catch {
      // Fallback
    }
  }

  if ('Notification' in window && Notification.permission === 'granted') {
    try {
      new Notification(title, {
        body,
        icon: '/pwa-192x192.png',
      });
    } catch {
      // Ignore on restricted mobile browsers that only allow service-worker notifications
    }
  }
}

export async function syncScheduledReminders(
  profile: UserProfile,
  revisions: RevisionItem[],
  exams: ExamRecord[]
): Promise<{ scheduledCount: number }> {
  if (!profile.notificationsEnabled) {
    if (Capacitor.isNativePlatform()) {
      try {
        const pending = await LocalNotifications.getPending();
        if (pending.notifications.length > 0) {
          await LocalNotifications.cancel({ notifications: pending.notifications });
        }
      } catch {
        // Ignore
      }
    }
    return { scheduledCount: 0 };
  }

  const perm = await checkNotificationPermission();
  if (perm !== 'granted') return { scheduledCount: 0 };

  if (!Capacitor.isNativePlatform()) {
    // Web browsers do not support persistent background local notification alarms without push servers.
    // We support immediate session/goal notifications while the tab/PWA is active.
    return { scheduledCount: 0 };
  }

  try {
    const pending = await LocalNotifications.getPending();
    if (pending.notifications.length > 0) {
      await LocalNotifications.cancel({ notifications: pending.notifications });
    }

    const prefs: NotificationPreferences = profile.notificationPrefs;
    const notifications: Parameters<typeof LocalNotifications.schedule>[0]['notifications'] = [];

    // 1. Daily study reminder
    if (prefs.dailyStudyReminder && prefs.dailyStudyTime) {
      const [hour, minute] = prefs.dailyStudyTime.split(':').map(Number);
      notifications.push({
        id: 1001,
        title: 'HSC Study OS — Daily Study Time',
        body: `Your ${profile.dailyGoalMinutes >= 60 ? `${Math.round(profile.dailyGoalMinutes / 60)}h` : `${profile.dailyGoalMinutes}m`} study session awaits. Keep your streak alive.`,
        schedule: {
          on: { hour: hour || 19, minute: minute || 0 },
          repeats: true,
          allowWhileIdle: true,
        },
      });
    }

    // 2. Pending revisions reminder (next 3 upcoming)
    if (prefs.revisionReminder) {
      const upcomingRevs = revisions
        .filter((r) => r.status === 'Pending')
        .slice(0, 3);

      upcomingRevs.forEach((rev, idx) => {
        const [y, m, d] = rev.scheduledDate.split('-').map(Number);
        const at = new Date(y, (m || 1) - 1, d || 1, 9, 30, 0);
        if (at.getTime() > Date.now()) {
          notifications.push({
            id: 2000 + idx,
            title: 'Spaced Revision Due',
            body: `Revise "${rev.chapterTitle}" (${rev.intervalDays}-day cycle).`,
            schedule: { at, allowWhileIdle: true },
          });
        }
      });
    }

    // 3. Upcoming exam countdown reminder
    if (prefs.examCountdownReminder) {
      const upcomingExams = exams.filter((e) => !e.isCompleted).slice(0, 3);
      upcomingExams.forEach((ex, idx) => {
        const [y, m, d] = ex.date.split('-').map(Number);
        const at = new Date(y, (m || 1) - 1, d || 1, 8, 0, 0);
        at.setDate(at.getDate() - 1);
        if (at.getTime() > Date.now()) {
          notifications.push({
            id: 3000 + idx,
            title: 'Exam Tomorrow',
            body: `${ex.name} (${ex.examType}) is scheduled for tomorrow.`,
            schedule: { at, allowWhileIdle: true },
          });
        }
      });
    }

    if (notifications.length > 0) {
      await LocalNotifications.schedule({ notifications });
    }
    return { scheduledCount: notifications.length };
  } catch {
    return { scheduledCount: 0 };
  }
}
