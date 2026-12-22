import { useMemo } from 'react';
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
  const seenNotificationIds = useMileHuntStore((s) => s.seenNotificationIds);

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
    ]
  );

  const unreadCount = useMemo(
    () => items.filter((item) => !seenNotificationIds.includes(item.id)).length,
    [items, seenNotificationIds]
  );

  return { items, unreadCount, seenNotificationIds };
}
