import { useEffect, useMemo } from 'react';
import { useMileHuntStore } from '../store/useMileHuntStore';
import { buildNotifications } from '../utils/notifications';

export function useNotificationsData() {
  const isAuthenticated = useMileHuntStore((s) => s.isAuthenticated);
  const user = useMileHuntStore((s) => s.user);
  const applications = useMileHuntStore((s) => s.applications);
  const recruiterJobs = useMileHuntStore((s) => s.recruiterJobs);
  const adminJobs = useMileHuntStore((s) => s.adminJobs);
  const reports = useMileHuntStore((s) => s.reports);
  const auditLogs = useMileHuntStore((s) => s.auditLogs);
  const platformSettings = useMileHuntStore((s) => s.platformSettings);
  const chatPeople = useMileHuntStore((s) => s.chatPeople);
  const connectionAlerts = useMileHuntStore((s) => s.connectionAlerts);
  const profile = useMileHuntStore((s) => s.profile);
  const fetchChatPeople = useMileHuntStore((s) => s.fetchChatPeople);
  const fetchProfile = useMileHuntStore((s) => s.fetchProfile);
  const seenNotificationIds = useMileHuntStore((s) => s.seenNotificationIds);

  useEffect(() => {
    if (!isAuthenticated) return;
    void fetchChatPeople({ silent: true });
    if (user?.role === 'seeker') {
      void fetchProfile({ silent: true });
    }
    const timer = window.setInterval(() => {
      void fetchChatPeople({ silent: true });
      if (user?.role === 'seeker') {
        void fetchProfile({ silent: true });
      }
    }, 30_000);
    return () => window.clearInterval(timer);
  }, [isAuthenticated, user?.role, fetchChatPeople, fetchProfile]);

  const items = useMemo(
    () =>
      buildNotifications({
        isAuthenticated,
        user,
        applications,
        recruiterJobs,
        adminJobs,
        reports,
        auditLogs,
        platformSettings,
        chatPeople,
        connectionAlerts,
        recruiterActivity: profile.recruiterActivity,
      }),
    [
      isAuthenticated,
      user,
      applications,
      recruiterJobs,
      adminJobs,
      reports,
      auditLogs,
      platformSettings,
      chatPeople,
      connectionAlerts,
      profile.recruiterActivity,
    ]
  );

  const unreadCount = useMemo(
    () => items.filter((item) => !seenNotificationIds.includes(item.id)).length,
    [items, seenNotificationIds]
  );

  return { items, unreadCount, seenNotificationIds };
}
