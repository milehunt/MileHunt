import type {
  AdminAuditLogItem,
  ApplicationItem,
  AuthUser,
  ChatPerson,
  ConnectionPostAlert,
  Job,
  PlatformSettings,
  RecruiterActivityItem,
  ReportItem,
} from '../types';

export type NotificationTone = 'info' | 'success' | 'warning' | 'danger';

export interface NotificationItem {
  id: string;
  title: string;
  description: string;
  meta: string;
  tone: NotificationTone;
  path: string;
  connectionId?: string;
  peerId?: string;
}

export interface NotificationSource {
  isAuthenticated: boolean;
  user: AuthUser | null;
  applications: ApplicationItem[];
  recruiterJobs: Job[];
  adminJobs: Job[];
  reports: ReportItem[];
  auditLogs: AdminAuditLogItem[];
  platformSettings: PlatformSettings;
  chatPeople?: ChatPerson[];
  connectionAlerts?: ConnectionPostAlert[];
  recruiterActivity?: RecruiterActivityItem[];
}

export function getProfileViewNotificationId(
  item: Pick<RecruiterActivityItem, 'id' | 'occurredAt' | 'date'>
): string {
  return `profile-view:${item.id}:${item.occurredAt || item.date}`;
}

export function buildNotifications(src: NotificationSource): NotificationItem[] {
  const items: NotificationItem[] = [];

  // Site-wide admin announcements (visible to everyone)
  if (src.platformSettings.announcementBanner.trim()) {
    items.push({
      id: `banner:${src.platformSettings.announcementBanner.trim()}`,
      title: 'Platform Announcement',
      description: src.platformSettings.announcementBanner.trim(),
      meta: 'Notice',
      tone: 'info',
      path: '/jobs',
    });
  }

  if (src.platformSettings.maintenanceMode) {
    items.push({
      id: 'maintenance:active',
      title: 'Scheduled Maintenance',
      description:
        src.user?.role === 'admin'
          ? 'Maintenance mode is currently enabled across the site.'
          : 'Some actions may be temporarily unavailable while maintenance runs.',
      meta: 'System',
      tone: 'warning',
      path: src.user?.role === 'admin' ? '/admin' : '/',
    });
  }

  if (!src.isAuthenticated || !src.user) {
    return items;
  }

  // Incoming connection requests from other members
  for (const person of (src.chatPeople ?? []).filter(
    (p) => p.connectionStatus === 'pending_received'
  )) {
    const roleText =
      person.role === 'recruiter'
        ? 'Recruiter'
        : person.role === 'admin'
          ? 'Admin'
          : person.role === 'employee'
            ? 'Employee'
          : 'Job Seeker';
    items.push({
      id: `conn-req:${person.connectionId ?? person.id}`,
      title: `Connection request from ${person.name}`,
      description: `${roleText}${person.city ? ` · ${person.city}` : ''} wants to connect with you. Accept to start chatting.`,
      meta: 'Request',
      tone: 'info',
      path: '/messages',
      connectionId: person.connectionId ?? undefined,
      peerId: person.id,
    });
  }

  // New posts (jobs) from connected people
  for (const alert of (src.connectionAlerts ?? []).slice(0, 10)) {
    items.push({
      id: alert.id,
      title: `${alert.authorName} posted: ${alert.title}`,
      description: `${alert.company} · ${alert.location} (${alert.workMode})${alert.salary ? ` · ${alert.salary}` : ''}`,
      meta: 'Connection Post',
      tone: 'success',
      path: '/jobs',
    });
  }

  // Seeker real profile views & application status updates
  if (src.user.role === 'seeker') {
    for (const item of (src.recruiterActivity ?? [])
      .filter((a) => a.type === 'view')
      .slice(0, 10)) {
      items.push({
        id: getProfileViewNotificationId(item),
        title: item.title,
        description: `${item.subtitle} viewed your profile.`,
        meta: item.date || 'Profile view',
        tone: 'info',
        path: '/profile',
      });
    }

    for (const app of src.applications.slice(0, 10)) {
      const jobTitle = app.job?.title ?? `Job #${app.jobId}`;
      const company = app.job?.company ? ` at ${app.job.company}` : '';
      const tone: NotificationTone =
        app.status === 'Hired' || app.status === 'Shortlisted'
          ? 'success'
          : app.status === 'Interview Scheduled'
            ? 'info'
            : app.status === 'Rejected'
              ? 'danger'
              : 'info';

      items.push({
        id: `app:${app.jobId}:${app.status}:${app.note}`,
        title: `${app.status}: ${jobTitle}`,
        description: app.note || `Application update for ${jobTitle}${company}.`,
        meta: app.appliedDate || 'Status',
        tone,
        path: '/applications',
      });
    }
  }

  // Recruiter real job moderation & applicant count updates
  if (src.user.role === 'recruiter') {
    for (const job of src.recruiterJobs.slice(0, 10)) {
      const status = job.moderationStatus ?? 'Live';
      const applicantCount = job.applicantsCount ?? 0;

      if (status === 'Pending') {
        items.push({
          id: `rec-job:${job.id}:Pending`,
          title: `Pending Approval: ${job.title}`,
          description: 'Your job post is waiting for admin review.',
          meta: 'Moderation',
          tone: 'warning',
          path: '/recruiter',
        });
      } else if (status === 'Rejected') {
        items.push({
          id: `rec-job:${job.id}:Rejected`,
          title: `Listing Rejected: ${job.title}`,
          description: 'This job post was rejected during moderation.',
          meta: 'Moderation',
          tone: 'danger',
          path: '/recruiter',
        });
      } else if (status === 'Paused') {
        items.push({
          id: `rec-job:${job.id}:Paused`,
          title: `Listing Paused: ${job.title}`,
          description: 'This job is currently hidden from public listings.',
          meta: 'Paused',
          tone: 'info',
          path: '/recruiter',
        });
      }

      if (applicantCount > 0) {
        items.push({
          id: `rec-apps:${job.id}:${applicantCount}`,
          title: `${applicantCount} ${applicantCount === 1 ? 'Applicant' : 'Applicants'} · ${job.title}`,
          description: `Review candidates who applied to ${job.company}.`,
          meta: 'Applicants',
          tone: 'success',
          path: '/recruiter',
        });
      }
    }
  }

  // Admin real moderation queue, open reports & recent audit log entries
  if (src.user.role === 'admin') {
    const pendingJobs = src.adminJobs.filter(
      (j) => j.moderationStatus === 'Pending'
    );
    if (pendingJobs.length > 0) {
      items.push({
        id: `admin-pending-jobs:${pendingJobs.length}:${pendingJobs[0].id}`,
        title: `${pendingJobs.length} Pending ${pendingJobs.length === 1 ? 'Job' : 'Jobs'} to Review`,
        description: `Latest: ${pendingJobs[0].title} (${pendingJobs[0].company})`,
        meta: 'Queue',
        tone: 'warning',
        path: '/admin',
      });
    }

    const openReports = src.reports.filter(
      (r) => r.status === 'Open' || r.status === 'Reviewing'
    );
    if (openReports.length > 0) {
      items.push({
        id: `admin-open-reports:${openReports.length}:${openReports[0].id}`,
        title: `${openReports.length} Open ${openReports.length === 1 ? 'Report' : 'Reports'}`,
        description: `Latest: ${openReports[0].targetTitle} — ${openReports[0].reason}`,
        meta: 'Safety',
        tone: 'danger',
        path: '/admin',
      });
    }

    for (const log of src.auditLogs.slice(0, 5)) {
      items.push({
        id: `audit:${log.id}`,
        title: `${log.action} · ${log.targetType} #${log.targetId}`,
        description: log.details || `By ${log.adminEmail}`,
        meta: 'Audit',
        tone: 'info',
        path: '/admin',
      });
    }
  }

  return items;
}
