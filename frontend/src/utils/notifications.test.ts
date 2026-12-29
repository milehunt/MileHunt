import { describe, expect, it } from 'vitest';
import { buildNotifications, getProfileViewNotificationId } from './notifications';

describe('buildNotifications profile views', () => {
  it('adds profile view notifications for seekers linking to /profile', () => {
    const viewItem = {
      id: 'pv-1',
      type: 'view' as const,
      title: 'Viewed by trueHRS',
      subtitle: 'Acme Tech',
      date: '29 Dec 2026',
      occurredAt: '2026-12-29T13:30:00.000Z',
    };

    const items = buildNotifications({
      isAuthenticated: true,
      user: {
        id: 'seek-1',
        name: 'Arth Jadav',
        email: 'arth@example.com',
        role: 'seeker',
      },
      applications: [],
      recruiterJobs: [],
      adminJobs: [],
      reports: [],
      auditLogs: [],
      platformSettings: {
        autoApproveJobs: true,
        maintenanceMode: false,
        announcementBanner: '',
      },
      recruiterActivity: [viewItem],
    });

    const notif = items.find((item) => item.id === getProfileViewNotificationId(viewItem));
    expect(notif).toMatchObject({
      title: 'Viewed by trueHRS',
      description: 'Acme Tech viewed your profile.',
      meta: '29 Dec 2026',
      path: '/profile',
    });
  });
});
