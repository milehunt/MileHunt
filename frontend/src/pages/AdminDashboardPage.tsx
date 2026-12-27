import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  BadgeCheck,
  Briefcase,
  Check,
  ClipboardList,
  CreditCard,
  Eye,
  History,
  ImagePlus,
  LayoutDashboard,
  Loader2,
  Mail,
  Megaphone,
  MessageSquare,
  Pause,
  Pencil,
  Pin,
  Plus,
  Search,
  Send,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { AdminPostJobModal } from '../components/admin/AdminPostJobModal';
import { AdminUserChatModal } from '../components/admin/AdminUserChatModal';
import { AdminUserProfileModal } from '../components/admin/AdminUserProfileModal';
import { SocialUsersPanel } from '../components/admin/SocialUsersPanel';
import { EmployeesPanel } from '../components/admin/EmployeesPanel';
import { EditJobModal } from '../components/modals/EditJobModal';
import { RecruiterApprovalsPanel } from '../components/admin/RecruiterApprovalsPanel';
import { SentEmailsPanel } from '../components/admin/SentEmailsPanel';
import { CandidateApplicationsPanel } from '../components/admin/CandidateApplicationsPanel';
import { AdminTrendsPanel } from '../components/admin/AdminTrendsPanel';
import { api, resolveApiUrl } from '../lib/api';
import { useMileHuntStore } from '../store/useMileHuntStore';
import type {
  AdBanner,
  Job,
  JobModerationStatus,
  ReportStatus,
  ReportItem,
  AdminUserRecord,
  AdminPermission,
} from '../types';

type AdminTab =
  | 'overview'
  | 'approvals'
  | 'emails'
  | 'jobs'
  | 'users'
  | 'applications'
  | 'social-users'
  | 'employees'
  | 'reports'
  | 'ads'
  | 'revenue'
  | 'audit'
  | 'settings';

const ADMIN_TABS: {
  id: AdminTab;
  label: string;
  icon: typeof LayoutDashboard;
  permission: AdminPermission;
  path: string;
}[] =
  [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard, permission: 'overview', path: 'overview' },
    { id: 'approvals', label: 'Recruiter Approvals', icon: UserCheck, permission: 'recruiter_approvals', path: 'recruiter-approvals' },
    { id: 'jobs', label: 'Job Moderation', icon: Briefcase, permission: 'job_moderation', path: 'job-moderation' },
    { id: 'users', label: 'Users', icon: Users, permission: 'users', path: 'users' },
    { id: 'applications', label: 'Candidate Activity', icon: ClipboardList, permission: 'users', path: 'candidate-activity' },
    { id: 'social-users', label: 'Social Users', icon: Users, permission: 'social_users', path: 'social-users' },
    { id: 'employees', label: 'Employees', icon: ShieldCheck, permission: 'employees', path: 'employees' },
    { id: 'reports', label: 'Reports', icon: ShieldAlert, permission: 'reports', path: 'reports' },
    { id: 'emails', label: 'Sent Emails', icon: Mail, permission: 'sent_emails', path: 'sent-emails' },
    { id: 'ads', label: 'Ads Manager', icon: Megaphone, permission: 'ads_manager', path: 'ads-manager' },
    { id: 'revenue', label: 'Plans & Revenue', icon: CreditCard, permission: 'plans_revenue', path: 'plans-revenue' },
    { id: 'audit', label: 'Audit Log', icon: History, permission: 'audit_log', path: 'audit-log' },
    { id: 'settings', label: 'Settings', icon: Settings, permission: 'settings', path: 'settings' },
  ];

const JOB_FILTERS: ('All' | JobModerationStatus)[] = [
  'All',
  'Pending',
  'Live',
  'Paused',
  'Rejected',
];

function ProfileCompletionRing({ percent }: { percent?: number }) {
  const value = Math.max(0, Math.min(100, Math.round(percent ?? 0)));
  const radius = 15;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - value / 100);
  const strokeColor =
    value >= 80 ? '#10B981' : value >= 40 ? '#F59E0B' : '#F25C19';
  const textColor =
    value >= 80
      ? 'text-emerald-700'
      : value >= 40
        ? 'text-amber-700'
        : 'text-[#c9470d]';

  return (
    <span
      role="img"
      aria-label={`Profile completion ${value}%`}
      title={`Profile completion: ${value}%`}
      className="relative inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white shadow-xs"
    >
      <svg className="h-9 w-9 -rotate-90" viewBox="0 0 36 36" aria-hidden="true">
        <circle
          cx="18"
          cy="18"
          r={radius}
          fill="none"
          stroke="#E2E8F0"
          strokeWidth="3.2"
        />
        <circle
          cx="18"
          cy="18"
          r={radius}
          fill="none"
          stroke={strokeColor}
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
        />
      </svg>
      <span
        className={`absolute inset-0 flex items-center justify-center text-[8.5px] font-extrabold leading-none tabular-nums ${textColor}`}
      >
        {value}%
      </span>
    </span>
  );
}

export function AdminDashboardPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const [jobFilter, setJobFilter] = useState<'All' | JobModerationStatus>('All');
  const [userQuery, setUserQuery] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState<
    'all' | 'seeker' | 'recruiter' | 'admin'
  >('all');
  const [userStatusFilter, setUserStatusFilter] = useState<'all' | 'Active' | 'Suspended'>('all');
  const [deleteTarget, setDeleteTarget] = useState<{
    id: string;
    name: string;
    email: string;
    role: string;
  } | null>(null);
  const [profileUser, setProfileUser] = useState<AdminUserRecord | null>(null);
  const [chatUser, setChatUser] = useState<AdminUserRecord | null>(null);
  const [selectedReport, setSelectedReport] = useState<ReportItem | null>(null);
  const [reportReplyDraft, setReportReplyDraft] = useState('');
  const [reportReplyOpen, setReportReplyOpen] = useState(false);
  const [reportReplySending, setReportReplySending] = useState(false);
  const [reportDeleteConfirming, setReportDeleteConfirming] = useState(false);

  const currentUser = useMileHuntStore((s) => s.user);
  const isEmployee = currentUser?.role === 'employee';
  const visibleTabs = ADMIN_TABS.filter(
    (tab) =>
      currentUser?.role === 'admin' ||
      (isEmployee && currentUser.permissions?.includes(tab.permission))
  );
  const requestedPath = location.pathname.replace(/^\/admin\/?/, '').split('/')[0];
  const requestedTab = ADMIN_TABS.find((tab) => tab.path === requestedPath);
  const firstAllowedTab = visibleTabs[0];
  const activeTab = requestedTab?.id ?? firstAllowedTab?.id ?? 'overview';
  const goToTab = (tab: AdminTab) => {
    const target = ADMIN_TABS.find((item) => item.id === tab);
    if (target) navigate(`/admin/${target.path}`);
  };
  const openReportDetails = (report: ReportItem) => {
    setSelectedReport(report);
    setReportReplyDraft('');
    setReportReplyOpen(false);
    setReportDeleteConfirming(false);
  };
  const jobs = useMileHuntStore((s) => s.adminJobs);
  const adminUsers = useMileHuntStore((s) => s.adminUsers);
  const pendingRecruiterCount = useMileHuntStore(
    (s) => s.pendingRecruiterCount
  );
  const reports = useMileHuntStore((s) => s.reports);
  const adBanners = useMileHuntStore((s) => s.adBanners);
  const transactions = useMileHuntStore((s) => s.transactions);
  const monthlyRevenuePaise = useMileHuntStore((s) => s.monthlyRevenuePaise);
  const activePaidPasses = useMileHuntStore((s) => s.activePaidPasses);
  const auditLogs = useMileHuntStore((s) => s.auditLogs);
  const platformSettings = useMileHuntStore((s) => s.platformSettings);
  const adminOverview = useMileHuntStore((s) => s.adminOverview);
  const adminLoading = useMileHuntStore((s) => s.adminLoading);
  const adminError = useMileHuntStore((s) => s.adminError);
  const fetchAdminData = useMileHuntStore((s) => s.fetchAdminData);

  const moderateJob = useMileHuntStore((s) => s.moderateJob);
  const toggleFeatureJob = useMileHuntStore((s) => s.toggleFeatureJob);
  const deleteJob = useMileHuntStore((s) => s.deleteJob);
  const toggleVerifyUser = useMileHuntStore((s) => s.toggleVerifyUser);
  const toggleSuspendUser = useMileHuntStore((s) => s.toggleSuspendUser);
  const deleteAdminUser = useMileHuntStore((s) => s.deleteAdminUser);
  const updateReportStatus = useMileHuntStore((s) => s.updateReportStatus);
  const replyToReport = useMileHuntStore((s) => s.replyToReport);
  const deleteReport = useMileHuntStore((s) => s.deleteReport);
  const saveAdBanner = useMileHuntStore((s) => s.saveAdBanner);
  const toggleAdBanner = useMileHuntStore((s) => s.toggleAdBanner);
  const deleteAdBanner = useMileHuntStore((s) => s.deleteAdBanner);
  const updatePlatformSettings = useMileHuntStore(
    (s) => s.updatePlatformSettings
  );

  // Ads Manager Form State
  const [editingAdId, setEditingAdId] = useState<string | null>(null);
  const [adTitle, setAdTitle] = useState('');
  const [adSubtitle, setAdSubtitle] = useState('');
  const [adImageUrl, setAdImageUrl] = useState('');
  const [adLinkUrl, setAdLinkUrl] = useState('/jobs');
  const [adActive, setAdActive] = useState(true);
  const [adFormError, setAdFormError] = useState<string | null>(null);
  const [adImageUploading, setAdImageUploading] = useState(false);
  const adImageInputRef = useRef<HTMLInputElement | null>(null);

  // Platform Settings Local State
  const [bannerDraft, setBannerDraft] = useState<string | null>(null);
  const [postJobOpen, setPostJobOpen] = useState(false);
  const [editingJob, setEditingJob] = useState<Job | null>(null);
  const bannerValue = bannerDraft ?? platformSettings.announcementBanner;

  useEffect(() => {
    void fetchAdminData();
  }, [fetchAdminData]);

  // KPI Metrics
  const seekersCount = adminUsers.filter((u) => u.role === 'seeker').length;
  const recruitersCount = adminUsers.filter((u) => u.role === 'recruiter').length;
  const adminsCount = adminUsers.filter((u) => u.role === 'admin').length;
  const liveJobsCount = jobs.filter(
    (j) => (j.moderationStatus ?? 'Live') === 'Live'
  ).length;
  const pendingJobsCount = jobs.filter(
    (j) => j.moderationStatus === 'Pending'
  ).length;
  const openReportsCount = reports.filter(
    (r) => r.status === 'Open' || r.status === 'Reviewing'
  ).length;

  if (isEmployee && visibleTabs.length === 0) {
    return (
      <main className="mx-auto flex w-full max-w-3xl flex-1 items-center px-4 py-16">
        <section className="mh-card w-full rounded-3xl p-8 text-center">
          <ShieldAlert className="mx-auto h-10 w-10 text-rose-500" />
          <h1 className="mt-4 font-display text-2xl font-extrabold text-[#0E2239]">Access Denied</h1>
          <p className="mt-2 text-sm text-slate-600">No admin dashboard sections have been assigned to your account. Contact an administrator.</p>
        </section>
      </main>
    );
  }

  if (!requestedTab || !visibleTabs.some((tab) => tab.id === requestedTab.id)) {
    return <Navigate to={`/admin/${(firstAllowedTab ?? ADMIN_TABS[0]).path}`} replace />;
  }

  const filteredJobs = jobs.filter((j) => {
    const status = j.moderationStatus ?? 'Live';
    return jobFilter === 'All' || status === jobFilter;
  });

  const filteredUsers = adminUsers.filter((u) => {
    const q = userQuery.trim().toLowerCase();
    const matchesQ =
      !q || `${u.name} ${u.email} ${u.city}`.toLowerCase().includes(q);
    const matchesRole = userRoleFilter === 'all' || u.role === userRoleFilter;
    const matchesStatus =
      userStatusFilter === 'all' || u.status === userStatusFilter;
    return matchesQ && matchesRole && matchesStatus;
  });

  const startEditAd = (ad: AdBanner) => {
    setEditingAdId(ad.id);
    setAdTitle(ad.title);
    setAdSubtitle(ad.subtitle);
    setAdImageUrl(ad.imageUrl);
    setAdLinkUrl(ad.linkUrl);
    setAdActive(ad.active);
    setAdFormError(null);
  };

  const resetAdForm = () => {
    setEditingAdId(null);
    setAdTitle('');
    setAdSubtitle('');
    setAdImageUrl('');
    setAdLinkUrl('/jobs');
    setAdActive(true);
    setAdFormError(null);
    if (adImageInputRef.current) adImageInputRef.current.value = '';
  };

  const handleAdImageUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setAdFormError('Please select a JPEG, PNG, or WebP image.');
      e.target.value = '';
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setAdFormError('Image must be 5 MB or smaller.');
      e.target.value = '';
      return;
    }
    setAdFormError(null);
    setAdImageUploading(true);
    try {
      const formData = new FormData();
      formData.append('image', file);
      const { url } = await api.post<{ url: string }>(
        '/api/admin/ads/upload-image',
        formData
      );
      setAdImageUrl(url);
    } catch (err) {
      setAdFormError(
        err instanceof Error ? err.message : 'Failed to upload image.'
      );
    } finally {
      setAdImageUploading(false);
      e.target.value = '';
    }
  };

  const handleSaveAd = async (e: FormEvent) => {
    e.preventDefault();
    if (adTitle.trim().length < 2) {
      setAdFormError('Banner title must be at least 2 characters.');
      return;
    }
    setAdFormError(null);
    const ok = await saveAdBanner({
      id: editingAdId ?? undefined,
      title: adTitle.trim(),
      subtitle: adSubtitle.trim(),
      imageUrl: adImageUrl.trim(),
      linkUrl: adLinkUrl.trim() || '/jobs',
      active: adActive,
    });
    if (ok) {
      resetAdForm();
    }
  };

  return (
    <main className="mx-auto w-full max-w-[1380px] flex-1 px-4 py-8 pb-16 sm:px-8 animate-fade-up">
      {/* Header */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-3 py-1 text-xs font-semibold text-white">
            <span className="h-2 w-2 rounded-full bg-white" />
            {isEmployee ? 'Employee Control Center' : 'Admin Control Center'}
          </span>
          <h1 className="mt-2 font-display text-2xl font-extrabold text-[#0E2239] sm:text-3xl">
            MileHunt Admin Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Moderate jobs, verify recruiters, manage ads, and monitor platform
            health
          </p>
        </div>
      </div>

      {adminLoading && (
        <div className="mb-6 flex items-center gap-2 rounded-2xl border border-[#DCE8F2] bg-white px-4 py-3 text-xs font-semibold text-[#0E2239]">
          <Loader2 className="h-4 w-4 animate-spin text-[#F25C19]" />
          <span>Syncing live admin data...</span>
        </div>
      )}

      {adminError && (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700">
          <span>{adminError}</span>
          <button
            type="button"
            onClick={() => void fetchAdminData()}
            className="cursor-pointer rounded-lg border border-rose-200 bg-white px-3 py-1 text-[#0E2239]"
          >
            Retry
          </button>
        </div>
      )}

      {/* Mobile Scrollable Tabs */}
      <div className="no-scrollbar mb-6 flex items-center gap-2 overflow-x-auto pb-1 lg:hidden">
        {visibleTabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => goToTab(tab.id)}
              className={`font-nav inline-flex min-h-[40px] shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition ${
                active
                  ? 'bg-[#0E2239] text-white shadow-xs'
                  : 'border border-[#E2E8F0] bg-white text-[#0E2239]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{tab.label}</span>
              {tab.id === 'approvals' && pendingRecruiterCount > 0 && (
                <span className="rounded-full bg-amber-500 px-1.5 py-0.5 text-[10px] font-bold text-white">
                  {pendingRecruiterCount}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Desktop Sidebar + Main Content */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[240px_1fr]">
        <aside className="mh-card sticky top-24 hidden rounded-3xl p-3 lg:block">
          <nav aria-label="Admin Sections" className="space-y-1">
            {visibleTabs.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => goToTab(tab.id)}
                  className={`font-nav flex min-h-[42px] w-full cursor-pointer items-center justify-between rounded-2xl px-3.5 py-2.5 text-left text-sm font-medium transition ${
                    active
                      ? 'bg-[#0E2239] font-semibold text-white'
                      : 'text-[#0E2239] hover:bg-[#F8FAFC] hover:text-[#F25C19]'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4" />
                    <span>{tab.label}</span>
                  </span>
                  {tab.id === 'approvals' && pendingRecruiterCount > 0 && (
                    <span className="rounded-full bg-amber-500 px-2 py-0.5 text-[10px] font-bold text-white">
                      {pendingRecruiterCount}
                    </span>
                  )}
                  {tab.id === 'reports' && openReportsCount > 0 && (
                    <span className="rounded-full bg-[#F25C19] px-2 py-0.5 text-[10px] font-bold text-white">
                      {openReportsCount}
                    </span>
                  )}
                  {tab.id === 'jobs' && pendingJobsCount > 0 && (
                    <span className="rounded-full bg-amber-500 px-2 py-0.5 text-[10px] font-bold text-white">
                      {pendingJobsCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Tab Content */}
        <section className="min-w-0 space-y-6">
          {activeTab === 'approvals' && <RecruiterApprovalsPanel />}
          {activeTab === 'applications' && <CandidateApplicationsPanel />}
          {activeTab === 'emails' && <SentEmailsPanel />}
          {activeTab === 'social-users' && <SocialUsersPanel />}
          {activeTab === 'employees' && (
            <EmployeesPanel canManage={currentUser?.role === 'admin'} />
          )}

          {/* 1. OVERVIEW TAB */}
          {activeTab === 'overview' && isEmployee && adminOverview && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {[
                ['Total Users', adminOverview.totalUsers],
                ['Live Jobs', adminOverview.liveJobs],
                ['Pending Approvals', adminOverview.pendingJobs + adminOverview.pendingRecruiters],
                ['Open Reports', adminOverview.openReports],
              ].map(([label, value]) => (
                <div key={label} className="mh-card rounded-2xl p-5">
                  <p className="text-xs font-semibold text-slate-500">{label}</p>
                  <p className="mt-1 font-display text-2xl font-extrabold text-[#0E2239]">{value}</p>
                </div>
              ))}
            </div>
          )}
          {activeTab === 'overview' && !isEmployee && (
            <>
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
                <div className="mh-card rounded-2xl p-4 sm:p-5">
                  <p className="text-xs font-semibold text-slate-500">
                    Total Users
                  </p>
                  <p className="mt-1 font-display text-2xl font-extrabold text-[#0E2239]">
                    {adminUsers.length}
                  </p>
                  <p className="mt-1 text-[11px] font-medium text-slate-500">
                    {seekersCount} Seekers · {recruitersCount} Recruiters
                  </p>
                </div>

                <div className="mh-card rounded-2xl p-4 sm:p-5">
                  <p className="text-xs font-semibold text-slate-500">
                    Live Jobs
                  </p>
                  <p className="mt-1 font-display text-2xl font-extrabold text-[#0E2239]">
                    {liveJobsCount}
                  </p>
                  <p className="mt-1 text-[11px] font-medium text-emerald-600">
                    Verified active feed
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => goToTab('approvals')}
                  className="mh-card cursor-pointer rounded-2xl p-4 text-left transition hover:border-[#F25C19] sm:p-5"
                >
                  <p className="text-xs font-semibold text-slate-500">
                    Pending Approvals
                  </p>
                  <p className="mt-1 font-display text-2xl font-extrabold text-[#F25C19]">
                    {pendingRecruiterCount + pendingJobsCount}
                  </p>
                  <p className="mt-1 text-[11px] font-medium text-slate-500">
                    {pendingRecruiterCount} recruiters · {pendingJobsCount} jobs
                  </p>
                </button>

                <div className="mh-card rounded-2xl p-4 sm:p-5">
                  <p className="text-xs font-semibold text-slate-500">
                    Monthly Revenue
                  </p>
                  <p className="mt-1 font-display text-2xl font-extrabold text-emerald-600">
                    ₹{Math.round(monthlyRevenuePaise / 100).toLocaleString('en-IN')}
                  </p>
                  <p className="mt-1 text-[11px] font-medium text-slate-500">
                    {activePaidPasses} active paid{' '}
                    {activePaidPasses === 1 ? 'pass' : 'passes'}
                  </p>
                </div>
              </div>

              {/* Traffic & User Growth Trends */}
              <AdminTrendsPanel />

              {/* Live DB Breakdown Charts */}
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <div className="mh-card rounded-3xl p-6">
                  <h2 className="font-display text-base font-extrabold text-[#0E2239]">
                    Jobs by Status
                  </h2>
                  {jobs.length === 0 ? (
                    <p className="mt-4 text-xs text-slate-500">
                      No jobs in the database yet.
                    </p>
                  ) : (
                    <div className="mt-4 space-y-3">
                      {(['Live', 'Pending', 'Paused', 'Rejected'] as JobModerationStatus[]).map(
                        (st) => {
                          const count = jobs.filter(
                            (j) => (j.moderationStatus ?? 'Live') === st
                          ).length;
                          const pct = Math.round((count / jobs.length) * 100);
                          const color =
                            st === 'Live'
                              ? 'bg-emerald-500'
                              : st === 'Pending'
                                ? 'bg-amber-500'
                                : st === 'Paused'
                                  ? 'bg-slate-400'
                                  : 'bg-rose-500';
                          return (
                            <div key={st}>
                              <div className="mb-1 flex justify-between text-xs font-semibold text-[#0E2239]">
                                <span>{st}</span>
                                <span>
                                  {count} ({pct}%)
                                </span>
                              </div>
                              <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                                <div
                                  className={`h-full rounded-full ${color}`}
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            </div>
                          );
                        }
                      )}
                    </div>
                  )}
                </div>

                <div className="mh-card rounded-3xl p-6">
                  <h2 className="font-display text-base font-extrabold text-[#0E2239]">
                    Users by Role
                  </h2>
                  {adminUsers.length === 0 ? (
                    <p className="mt-4 text-xs text-slate-500">
                      No users in the database yet.
                    </p>
                  ) : (
                    <div className="mt-4 space-y-3">
                      {(
                        [
                          { label: 'Seekers', count: seekersCount, color: 'bg-[#0E2239]' },
                          { label: 'Recruiters', count: recruitersCount, color: 'bg-[#F25C19]' },
                          { label: 'Admins', count: adminsCount, color: 'bg-emerald-600' },
                        ] as const
                      ).map((row) => {
                        const total = Math.max(1, adminUsers.length);
                        const pct = Math.round((row.count / total) * 100);
                        return (
                          <div key={row.label}>
                            <div className="mb-1 flex justify-between text-xs font-semibold text-[#0E2239]">
                              <span>{row.label}</span>
                              <span>
                                {row.count} ({pct}%)
                              </span>
                            </div>
                            <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                              <div
                                className={`h-full rounded-full ${row.color}`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              <div className="mh-card rounded-3xl p-6">
                <h2 className="font-display text-lg font-extrabold text-[#0E2239]">
                  Recent Platform Activity
                </h2>
                <div className="mt-4 space-y-3">
                  {auditLogs.length === 0 && openReportsCount === 0 ? (
                    <p className="rounded-2xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-6 text-center text-xs text-slate-500">
                      No recent platform activity yet.
                    </p>
                  ) : (
                    <>
                      {auditLogs.slice(0, 5).map((log) => (
                        <div
                          key={log.id}
                          className="flex items-center justify-between gap-3 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-xs font-bold text-[#0E2239]">
                              {log.action} · {log.details}
                            </p>
                            <p className="text-[11px] text-slate-500">
                              {log.adminEmail}
                            </p>
                          </div>
                          <span className="shrink-0 rounded-full bg-[#DCE8F2] px-2.5 py-0.5 text-[11px] font-semibold text-[#0E2239]">
                            {log.targetType}
                          </span>
                        </div>
                      ))}
                      {openReportsCount > 0 && (
                        <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
                          <div>
                            <p className="text-xs font-bold text-[#0E2239]">
                              {openReportsCount} reports awaiting moderation
                            </p>
                            <p className="text-[11px] text-slate-500">
                              Review in Reports tab
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => goToTab('reports')}
                            className="cursor-pointer rounded-full bg-[#F25C19] px-3 py-1 text-[11px] font-semibold text-white"
                          >
                            Review
                          </button>
                        </div>
                      )}
                    </>
                  )}
                </div>
              </div>
            </>
          )}

          {/* 2. JOB MODERATION TAB */}
          {activeTab === 'jobs' && (
            <div className="mh-card rounded-3xl p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-3">
                  <h2 className="font-display text-lg font-extrabold text-[#0E2239]">
                    Job Moderation ({filteredJobs.length})
                  </h2>
                  <button
                    type="button"
                    onClick={() => setPostJobOpen(true)}
                    className="btn-orange font-nav inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold shadow-xs"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Post Curated Job</span>
                  </button>
                </div>
                <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-1">
                  {JOB_FILTERS.map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setJobFilter(f)}
                      className={`font-nav min-h-[36px] shrink-0 cursor-pointer rounded-full px-3.5 py-1 text-xs font-semibold transition ${
                        jobFilter === f
                          ? 'bg-[#0E2239] text-white'
                          : 'border border-[#E2E8F0] bg-white text-[#0E2239] hover:border-[#F25C19]'
                      }`}
                    >
                      {f}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-5 space-y-3">
                {filteredJobs.length === 0 ? (
                  <p className="py-8 text-center text-sm text-slate-500">
                    No jobs match this filter.
                  </p>
                ) : (
                  filteredJobs.map((job) => {
                    const status = job.moderationStatus ?? 'Live';
                    return (
                      <div
                        key={job.id}
                        className="flex flex-col justify-between gap-3 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 sm:flex-row sm:items-center"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="truncate font-display text-sm font-bold text-[#0E2239]">
                              {job.title}
                            </p>
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                                status === 'Live'
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : status === 'Pending'
                                  ? 'bg-amber-50 text-amber-800'
                                  : status === 'Paused'
                                  ? 'bg-slate-200 text-slate-700'
                                  : 'bg-rose-50 text-rose-700'
                              }`}
                            >
                              {status}
                            </span>
                            {job.featured && (
                              <span className="rounded-full bg-[#F25C19]/15 px-2 py-0.5 text-[10px] font-bold text-[#F25C19]">
                                Featured
                              </span>
                            )}
                            {job.hrEmail && (
                              <span
                                title={`Applications forward to ${job.hrEmail}`}
                                className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-[#4F46E5]"
                              >
                                <Mail className="h-3 w-3" />
                                HR Forward
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 text-xs text-slate-500">
                            {job.company} · {job.location} · {job.salary}
                          </p>
                          <div className="mt-2 flex flex-wrap items-center gap-2">
                            <span
                              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                                (job.applicantsCount ?? 0) > 0
                                  ? 'bg-[#F25C19]/10 text-[#F25C19]'
                                  : 'bg-slate-200/70 text-slate-600'
                              }`}
                            >
                              <Users className="h-3 w-3" />
                              {job.applicantsCount ?? 0} Applied
                            </span>
                            <span
                              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                                (job.hiredCount ?? 0) > 0
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : 'bg-slate-200/70 text-slate-600'
                              }`}
                            >
                              <UserCheck className="h-3 w-3" />
                              {job.hiredCount ?? 0} Hired
                            </span>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingJob(job)}
                            className="inline-flex min-h-[36px] cursor-pointer items-center gap-1 rounded-xl border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-semibold text-[#0E2239] hover:border-[#F25C19]"
                          >
                            <Pencil className="h-3.5 w-3.5 text-[#F25C19]" />
                            <span>Edit</span>
                          </button>
                          {status !== 'Live' && (
                            <button
                              type="button"
                              onClick={() => moderateJob(job.id, 'Live')}
                              className="inline-flex min-h-[36px] cursor-pointer items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                            >
                              <Check className="h-3.5 w-3.5" />
                              <span>Approve</span>
                            </button>
                          )}
                          {status === 'Live' && (
                            <button
                              type="button"
                              onClick={() => moderateJob(job.id, 'Paused')}
                              className="inline-flex min-h-[36px] cursor-pointer items-center gap-1 rounded-xl border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-semibold text-[#0E2239] hover:bg-slate-100"
                            >
                              <Pause className="h-3.5 w-3.5" />
                              <span>Pause</span>
                            </button>
                          )}
                          {status !== 'Rejected' && (
                            <button
                              type="button"
                              onClick={() => moderateJob(job.id, 'Rejected')}
                              className="inline-flex min-h-[36px] cursor-pointer items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                            >
                              <X className="h-3.5 w-3.5" />
                              <span>Reject</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => toggleFeatureJob(job.id)}
                            className={`inline-flex min-h-[36px] cursor-pointer items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-semibold ${
                              job.featured
                                ? 'border-[#F25C19] bg-[#F25C19] text-white'
                                : 'border-[#E2E8F0] bg-white text-[#0E2239] hover:border-[#F25C19]'
                            }`}
                          >
                            <Pin className="h-3.5 w-3.5" />
                            <span>{job.featured ? 'Pinned' : 'Pin'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteJob(job.id)}
                            aria-label="Delete job"
                            className="inline-flex min-h-[36px] cursor-pointer items-center justify-center rounded-xl border border-rose-200 bg-white px-2.5 text-rose-600 hover:bg-rose-50"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* 3. USER MANAGEMENT TAB */}
          {activeTab === 'users' && (
            <div className="mh-card rounded-3xl p-5 sm:p-6">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <h2 className="font-display text-lg font-extrabold text-[#0E2239]">
                  User Management ({filteredUsers.length})
                </h2>

                <div className="flex flex-wrap items-center gap-2">
                  <label className="flex items-center gap-2 rounded-full border border-[#E2E8F0] bg-white px-3.5 py-1.5">
                    <Search className="h-3.5 w-3.5 text-slate-400" />
                    <input
                      type="text"
                      value={userQuery}
                      onChange={(e) => setUserQuery(e.target.value)}
                      placeholder="Search name or email..."
                      className="w-36 bg-transparent text-xs focus:outline-none sm:w-44"
                    />
                  </label>
                  <select
                    value={userRoleFilter}
                    onChange={(e) =>
                      setUserRoleFilter(
                        e.target.value as 'all' | 'seeker' | 'recruiter' | 'admin'
                      )
                    }
                    className="rounded-full border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-semibold text-[#0E2239]"
                  >
                    <option value="all">All Roles</option>
                    <option value="seeker">Seekers</option>
                    <option value="recruiter">Recruiters</option>
                    <option value="admin">Admins</option>
                  </select>
                  <select
                    value={userStatusFilter}
                    onChange={(e) =>
                      setUserStatusFilter(
                        e.target.value as 'all' | 'Active' | 'Suspended'
                      )
                    }
                    className="rounded-full border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-semibold text-[#0E2239]"
                  >
                    <option value="all">All Status</option>
                    <option value="Active">Active</option>
                    <option value="Suspended">Suspended</option>
                  </select>
                </div>
              </div>

              <div className="mt-5 space-y-3">
                {filteredUsers.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-8 text-center">
                    <p className="font-display text-sm font-bold text-[#0E2239]">
                      No matching users found
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Try clearing your search or role/status filters.
                    </p>
                  </div>
                ) : (
                  filteredUsers.map((u) => (
                  <div
                    key={u.id}
                    className="flex flex-col justify-between gap-3 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-display text-sm font-bold text-[#0E2239]">
                          {u.name}
                        </p>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                            u.role === 'admin'
                              ? 'bg-emerald-100 text-emerald-800'
                              : u.role === 'employee'
                                ? 'bg-sky-100 text-sky-800'
                              : u.role === 'recruiter'
                                ? 'bg-[#F25C19]/15 text-[#F25C19]'
                                : 'bg-[#DCE8F2] text-[#0E2239]'
                          }`}
                        >
                          {u.role === 'admin'
                            ? 'Admin'
                            : u.role === 'employee'
                              ? 'Employee'
                            : u.role === 'recruiter'
                              ? 'Recruiter'
                              : 'Seeker'}
                        </span>
                        {u.verified && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                            <BadgeCheck className="h-3 w-3" />
                            Verified
                          </span>
                        )}
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            u.status === 'Active'
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-rose-50 text-rose-700'
                          }`}
                        >
                          {u.status}
                        </span>
                        <ProfileCompletionRing percent={u.profileCompletion} />
                      </div>
                      <p className="mt-0.5 truncate text-xs text-slate-500">
                        {u.email} · {u.city} · Joined {u.joinedAt}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {u.id !== currentUser?.id && (
                        <button
                          type="button"
                          onClick={() => setChatUser(u)}
                          className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-xl border border-[#F25C19]/30 bg-[#FFF3ED] px-3 py-1.5 text-xs font-semibold text-[#c9470d] transition hover:border-[#F25C19] hover:bg-[#F25C19] hover:text-white"
                        >
                          <MessageSquare className="h-3.5 w-3.5" />
                          Chat
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setProfileUser(u)}
                        className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-semibold text-[#0E2239] hover:border-[#F25C19]"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        View profile
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleVerifyUser(u.id)}
                        className={`min-h-[36px] cursor-pointer rounded-xl border px-3 py-1.5 text-xs font-semibold ${
                          u.verified
                            ? 'border-[#E2E8F0] bg-white text-[#0E2239]'
                            : 'border-emerald-200 bg-emerald-600 text-white'
                        }`}
                      >
                        {u.verified ? 'Unverify' : 'Verify'}
                      </button>
                      {u.role !== 'admin' && u.id !== currentUser?.id && (
                        <>
                          <button
                            type="button"
                            onClick={() => void toggleSuspendUser(u.id)}
                            className={`min-h-[36px] cursor-pointer rounded-xl border px-3 py-1.5 text-xs font-semibold ${
                              u.status === 'Active'
                                ? 'border-amber-200 bg-amber-50 text-amber-800'
                                : 'border-emerald-200 bg-emerald-50 text-emerald-700'
                            }`}
                          >
                            {u.status === 'Active' ? 'Suspend' : 'Activate'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget({ id: u.id, name: u.name, email: u.email, role: u.role })}
                            aria-label={`Delete ${u.name}`}
                            className="inline-flex min-h-[36px] cursor-pointer items-center justify-center rounded-xl border border-rose-200 bg-white px-2.5 text-rose-600 hover:bg-rose-50"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))
                )}
              </div>
            </div>
          )}

          {/* 4. REPORTS & SAFETY TAB */}
          {activeTab === 'reports' && (
            <div className="mh-card rounded-3xl p-5 sm:p-6">
              <h2 className="font-display text-lg font-extrabold text-[#0E2239]">
                Reports &amp; Safety Queue ({reports.length})
              </h2>
              <div className="mt-5 space-y-3">
                {reports.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-8 text-center">
                    <p className="font-display text-sm font-bold text-[#0E2239]">
                      No reports in the queue
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      No job, user, or bug reports are waiting for review.
                    </p>
                  </div>
                ) : (
                  reports.map((rep) => (
                  <div
                    key={rep.id}
                    className="flex flex-col justify-between gap-3 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <AlertTriangle className="h-4 w-4 shrink-0 text-[#F25C19]" />
                        <span className="rounded-full bg-[#DCE8F2] px-2 py-0.5 text-[10px] font-bold text-[#0E2239]">
                          {rep.targetType}
                        </span>
                        <button
                          type="button"
                          onClick={() => openReportDetails(rep)}
                          className="truncate font-display text-left text-sm font-bold text-[#0E2239] hover:text-[#F25C19]"
                        >
                          {rep.targetTitle}
                        </button>
                      </div>
                      <p className="mt-1 text-xs text-slate-600">{rep.reason}</p>
                      <p className="mt-1 text-[11px] text-slate-400">
                        Reported by {rep.reportedBy} · {rep.createdAt}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        aria-label={`View report details: ${rep.targetTitle}`}
                        onClick={() => openReportDetails(rep)}
                        className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3 py-1 text-xs font-semibold text-slate-600 hover:border-[#0E2239]"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        Details
                      </button>
                      {(['Open', 'Reviewing', 'Resolved', 'Dismissed'] as ReportStatus[]).map(
                        (status) => (
                          <button
                            key={status}
                            type="button"
                            onClick={() => updateReportStatus(rep.id, status)}
                            className={`min-h-[34px] cursor-pointer rounded-xl px-3 py-1 text-xs font-semibold transition ${
                              rep.status === status
                                ? 'bg-[#0E2239] text-white'
                                : 'border border-[#E2E8F0] bg-white text-slate-600 hover:border-[#0E2239]'
                            }`}
                          >
                            {status}
                          </button>
                        )
                      )}
                    </div>
                  </div>
                ))
                )}
              </div>
            </div>
          )}

          {/* 5. ADS MANAGER TAB */}
          {activeTab === 'ads' && (
            <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
              <form
                onSubmit={handleSaveAd}
                className="mh-card space-y-4 rounded-3xl p-6 xl:col-span-5"
              >
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-lg font-extrabold text-[#0E2239]">
                    {editingAdId ? 'Edit Ad Banner' : 'Create Ad Banner'}
                  </h2>
                  {editingAdId && (
                    <button
                      type="button"
                      onClick={resetAdForm}
                      className="cursor-pointer text-xs font-semibold text-slate-500 hover:text-[#0E2239]"
                    >
                      Cancel Edit
                    </button>
                  )}
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#0E2239]">
                    Banner Title
                  </label>
                  <input
                    required
                    type="text"
                    value={adTitle}
                    onChange={(e) => setAdTitle(e.target.value)}
                    placeholder="e.g., KiteStack Cloud Cohort"
                    className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-sm focus:border-[#F25C19] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#0E2239]">
                    Subtitle / Copy
                  </label>
                  <textarea
                    rows={2}
                    value={adSubtitle}
                    onChange={(e) => setAdSubtitle(e.target.value)}
                    placeholder="Short promotional copy..."
                    className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-sm focus:border-[#F25C19] focus:outline-none"
                  />
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label className="block text-xs font-semibold text-[#0E2239]">
                      Banner Image (optional)
                    </label>
                    <input
                      ref={adImageInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleAdImageUpload}
                      className="hidden"
                    />
                    <button
                      type="button"
                      disabled={adImageUploading}
                      onClick={() => adImageInputRef.current?.click()}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-[11px] font-semibold text-[#0E2239] transition hover:border-[#F25C19] hover:text-[#F25C19] disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {adImageUploading ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <ImagePlus className="h-3.5 w-3.5" />
                      )}
                      <span>
                        {adImageUploading ? 'Uploading...' : 'Upload Image'}
                      </span>
                    </button>
                  </div>
                  <input
                    type="text"
                    value={adImageUrl}
                    onChange={(e) => setAdImageUrl(e.target.value)}
                    placeholder="Upload an image or paste https://..."
                    className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-sm focus:border-[#F25C19] focus:outline-none"
                  />
                  {adImageUrl && (
                    <div className="relative overflow-hidden rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]">
                      <img
                        src={resolveApiUrl(adImageUrl)}
                        alt="Ad banner preview"
                        onError={(e) => {
                          e.currentTarget.style.display = 'none';
                        }}
                        className="h-28 w-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => setAdImageUrl('')}
                        aria-label="Remove banner image"
                        className="absolute top-2 right-2 flex h-6 w-6 cursor-pointer items-center justify-center rounded-full bg-white/90 text-slate-600 shadow-sm transition hover:bg-rose-50 hover:text-rose-600"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                  <p className="text-[11px] text-slate-400">
                    JPEG, PNG, or WebP · Max 5 MB
                  </p>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#0E2239]">
                    Destination Link
                  </label>
                  <input
                    type="text"
                    value={adLinkUrl}
                    onChange={(e) => setAdLinkUrl(e.target.value)}
                    placeholder="/jobs or https://..."
                    className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-sm focus:border-[#F25C19] focus:outline-none"
                  />
                </div>

                <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#0E2239]">
                  <input
                    type="checkbox"
                    checked={adActive}
                    onChange={(e) => setAdActive(e.target.checked)}
                    className="h-4 w-4 accent-[#F25C19]"
                  />
                  <span>Active in JobsPage AdSidebar</span>
                </label>

                {adFormError && (
                  <p className="text-xs font-medium text-rose-600">
                    {adFormError}
                  </p>
                )}

                <button
                  type="submit"
                  className="btn-orange font-nav inline-flex min-h-[42px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl px-5 py-2 text-xs font-semibold shadow-sm"
                >
                  <Plus className="h-4 w-4" />
                  <span>{editingAdId ? 'Update Ad Banner' : 'Add Ad Banner'}</span>
                </button>
              </form>

              <div className="mh-card space-y-3 rounded-3xl p-6 xl:col-span-7">
                <h2 className="font-display text-lg font-extrabold text-[#0E2239]">
                  Active &amp; Paused Ad Slots ({adBanners.length})
                </h2>
                {adBanners.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-8 text-center">
                    <p className="font-display text-sm font-bold text-[#0E2239]">
                      No ad banners configured
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Use the form to add a sponsored banner slot.
                    </p>
                  </div>
                ) : (
                  adBanners.map((ad) => (
                  <div
                    key={ad.id}
                    className="flex flex-col justify-between gap-3 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 sm:flex-row sm:items-center"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      {ad.imageUrl && (
                        <img
                          src={resolveApiUrl(ad.imageUrl)}
                          alt={ad.title}
                          onError={(e) => {
                            e.currentTarget.style.display = 'none';
                          }}
                          className="h-12 w-16 shrink-0 rounded-lg border border-[#E2E8F0] object-cover"
                        />
                      )}
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="truncate font-display text-sm font-bold text-[#0E2239]">
                            {ad.title}
                          </p>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              ad.active
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-slate-200 text-slate-600'
                            }`}
                          >
                            {ad.active ? 'Active' : 'Paused'}
                          </span>
                        </div>
                        <p className="mt-0.5 truncate text-xs text-slate-500">
                          {ad.subtitle}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => startEditAd(ad)}
                        className="min-h-[36px] cursor-pointer rounded-xl border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-semibold text-[#0E2239]"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleAdBanner(ad.id)}
                        className="min-h-[36px] cursor-pointer rounded-xl border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-semibold text-[#0E2239]"
                      >
                        {ad.active ? 'Pause' : 'Activate'}
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteAdBanner(ad.id)}
                        aria-label="Delete ad"
                        className="inline-flex min-h-[36px] cursor-pointer items-center justify-center rounded-xl border border-rose-200 bg-white px-2.5 text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))
                )}
              </div>
            </div>
          )}

          {/* 6. PLANS & REVENUE TAB */}
          {activeTab === 'revenue' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="mh-card rounded-3xl p-5">
                  <p className="font-display text-base font-bold text-[#0E2239]">
                    Free Plan
                  </p>
                  <p className="mt-1 font-display text-2xl font-extrabold text-[#0E2239]">
                    ₹0
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Standard candidate &amp; job browsing
                  </p>
                </div>
                <div className="mh-card rounded-3xl border-2 border-[#F25C19] p-5">
                  <p className="font-display text-base font-bold text-[#0E2239]">
                    Seeker Pass
                  </p>
                  <p className="mt-1 font-display text-2xl font-extrabold text-[#F25C19]">
                    ₹199/mo
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Priority badge &amp; WhatsApp alerts
                  </p>
                </div>
                <div className="mh-card rounded-3xl p-5">
                  <p className="font-display text-base font-bold text-[#0E2239]">
                    Recruiter Pass
                  </p>
                  <p className="mt-1 font-display text-2xl font-extrabold text-[#0E2239]">
                    ₹499/mo
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Unlimited posts &amp; Verified Hirer badge
                  </p>
                </div>
              </div>

              <div className="mh-card rounded-3xl p-5 sm:p-6">
                <h2 className="font-display text-lg font-extrabold text-[#0E2239]">
                  Transaction Log ({transactions.length})
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Real Razorpay payment records stored in PostgreSQL
                </p>
                {transactions.length === 0 ? (
                  <div className="mt-4 rounded-2xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-8 text-center">
                    <p className="font-display text-sm font-bold text-[#0E2239]">
                      No transactions yet
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Verified Razorpay orders will appear here automatically.
                    </p>
                  </div>
                ) : (
                  <div className="mt-4 overflow-x-auto">
                    <table className="w-full min-w-[540px] text-left text-xs">
                      <thead>
                        <tr className="border-b border-[#E2E8F0] text-slate-400 uppercase">
                          <th className="py-2.5 font-semibold">Txn ID</th>
                          <th className="py-2.5 font-semibold">User</th>
                          <th className="py-2.5 font-semibold">Plan</th>
                          <th className="py-2.5 font-semibold">Amount</th>
                          <th className="py-2.5 font-semibold">Date</th>
                          <th className="py-2.5 font-semibold">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {transactions.map((t) => (
                          <tr key={t.id}>
                            <td className="py-3 font-mono font-semibold text-[#0E2239]">
                              {t.id}
                            </td>
                            <td className="py-3 font-semibold text-[#0E2239]">
                              {t.userName}
                            </td>
                            <td className="py-3 text-slate-600">{t.planName}</td>
                            <td className="py-3 font-display font-bold text-[#0E2239]">
                              {t.amount}
                            </td>
                            <td className="py-3 text-slate-500">{t.date}</td>
                            <td className="py-3">
                              <span
                                className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                                  t.status === 'Paid'
                                    ? 'bg-emerald-50 text-emerald-700'
                                    : t.status === 'Refunded'
                                      ? 'bg-slate-200 text-slate-700'
                                      : 'bg-amber-50 text-amber-800'
                                }`}
                              >
                                {t.status}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 7. AUDIT LOG TAB */}
          {activeTab === 'audit' && (
            <div className="mh-card rounded-3xl p-5 sm:p-6">
              <h2 className="font-display text-lg font-extrabold text-[#0E2239]">
                Admin Action Audit Log ({auditLogs.length})
              </h2>
              <div className="mt-4 space-y-2.5">
                {auditLogs.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-8 text-center">
                    <p className="font-display text-sm font-bold text-[#0E2239]">
                      No admin actions logged yet
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Moderation, user, report, ad, and settings changes appear here.
                    </p>
                  </div>
                ) : (
                  auditLogs.map((log) => (
                    <div
                      key={log.id}
                      className="flex flex-col justify-between gap-2 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 sm:flex-row sm:items-center"
                    >
                      <div className="min-w-0">
                        <p className="font-display text-xs font-bold text-[#0E2239]">
                          {log.action} · {log.targetType} #{log.targetId}
                        </p>
                        <p className="truncate text-xs text-slate-600">
                          {log.details}
                        </p>
                      </div>
                      <span className="shrink-0 text-[11px] font-medium text-slate-500">
                        {log.adminEmail}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* 8. PLATFORM SETTINGS TAB */}
          {activeTab === 'settings' && (
            <div className="mh-card space-y-5 rounded-3xl p-6">
              <h2 className="font-display text-lg font-extrabold text-[#0E2239]">
                Platform Settings
              </h2>

              <div className="flex items-center justify-between gap-4 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
                <div>
                  <p className="text-sm font-bold text-[#0E2239]">
                    Auto-Approve New Jobs
                  </p>
                  <p className="text-xs text-slate-500">
                    When disabled, newly posted recruiter jobs enter Pending
                    status for moderation.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    updatePlatformSettings({
                      autoApproveJobs: !platformSettings.autoApproveJobs,
                    })
                  }
                  className={`min-h-[38px] cursor-pointer rounded-full px-4 text-xs font-semibold transition ${
                    platformSettings.autoApproveJobs
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-200 text-slate-700'
                  }`}
                >
                  {platformSettings.autoApproveJobs ? 'Enabled' : 'Disabled'}
                </button>
              </div>

              <div className="flex items-center justify-between gap-4 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
                <div>
                  <p className="text-sm font-bold text-[#0E2239]">
                    Maintenance Mode
                  </p>
                  <p className="text-xs text-slate-500">
                    Display a scheduled maintenance notice across the platform.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    updatePlatformSettings({
                      maintenanceMode: !platformSettings.maintenanceMode,
                    })
                  }
                  className={`min-h-[38px] cursor-pointer rounded-full px-4 text-xs font-semibold transition ${
                    platformSettings.maintenanceMode
                      ? 'bg-[#F25C19] text-white'
                      : 'bg-slate-200 text-slate-700'
                  }`}
                >
                  {platformSettings.maintenanceMode ? 'Active' : 'Off'}
                </button>
              </div>

              <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
                <label
                  htmlFor="admin-announcement"
                  className="block text-sm font-bold text-[#0E2239]"
                >
                  Site-Wide Announcement Banner
                </label>
                <p className="mt-0.5 text-xs text-slate-500">
                  Leave empty to hide the top announcement bar.
                </p>
                <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                  <input
                    id="admin-announcement"
                    type="text"
                    value={bannerValue}
                    onChange={(e) => setBannerDraft(e.target.value)}
                    placeholder="e.g., New Mumbai Tech Hiring Drive starts this Friday!"
                    className="flex-1 rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-sm text-[#0E2239] focus:border-[#F25C19] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      const ok = await updatePlatformSettings({
                        announcementBanner: bannerValue.trim(),
                      });
                      if (ok) setBannerDraft(null);
                    }}
                    className="btn-orange font-nav min-h-[42px] cursor-pointer rounded-xl px-5 py-2 text-xs font-semibold"
                  >
                    Save Banner
                  </button>
                </div>
              </div>
            </div>
          )}
        </section>
      </div>

      {selectedReport && (
        <div
          className="fixed inset-0 z-[110] flex items-center justify-center bg-[#0E2239]/55 px-4 py-6 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setSelectedReport(null);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="report-details-title"
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-[#E2E8F0] bg-white shadow-2xl"
          >
            <header className="flex items-start gap-3 border-b border-[#E2E8F0] p-5 sm:p-6">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#FFF2EA] text-[#F25C19]">
                <AlertTriangle className="h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-[#DCE8F2] px-2 py-0.5 text-[10px] font-bold text-[#0E2239]">
                    {selectedReport.targetType}
                  </span>
                  <span className="text-xs font-semibold text-slate-500">
                    {selectedReport.status}
                  </span>
                </div>
                <h2
                  id="report-details-title"
                  className="mt-1 break-words font-display text-lg font-extrabold text-[#0E2239]"
                >
                  {selectedReport.targetTitle}
                </h2>
                <p className="mt-1 break-words text-xs text-slate-500">
                  Reported by {selectedReport.reportedBy} · {selectedReport.createdAt}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close report details"
                onClick={() => setSelectedReport(null)}
                className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[#F8FAFC] text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </header>

            <div className="space-y-5 p-5 sm:p-6">
              <section>
                <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">
                  Report message
                </h3>
                <p className="mt-2 whitespace-pre-wrap break-words rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-sm leading-relaxed text-[#0E2239]">
                  {selectedReport.reason}
                </p>
              </section>

              {reportReplyOpen && (
                <form
                  onSubmit={async (event) => {
                    event.preventDefault();
                    if (!reportReplyDraft.trim()) return;
                    setReportReplySending(true);
                    const sent = await replyToReport(
                      selectedReport.id,
                      reportReplyDraft
                    );
                    setReportReplySending(false);
                    if (sent) {
                      setReportReplyDraft('');
                      setReportReplyOpen(false);
                    }
                  }}
                  className="space-y-3 rounded-2xl border border-[#E2E8F0] p-4"
                >
                  <label
                    htmlFor="report-reply-message"
                    className="block text-sm font-bold text-[#0E2239]"
                  >
                    Reply to reporter
                  </label>
                  <p className="break-words text-xs text-slate-500">
                    To: {selectedReport.reportedBy}
                  </p>
                  <textarea
                    id="report-reply-message"
                    value={reportReplyDraft}
                    onChange={(event) => setReportReplyDraft(event.target.value)}
                    required
                    maxLength={4000}
                    rows={5}
                    placeholder="Write your reply..."
                    className="w-full resize-y rounded-xl border border-[#E2E8F0] bg-white px-3 py-2.5 text-sm text-[#0E2239] outline-none focus:border-[#F25C19]"
                  />
                  <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                    <button
                      type="button"
                      onClick={() => setReportReplyOpen(false)}
                      className="min-h-[40px] cursor-pointer rounded-xl border border-[#E2E8F0] px-4 text-sm font-semibold text-[#0E2239]"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={reportReplySending || !reportReplyDraft.trim()}
                      className="inline-flex min-h-[40px] cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#0E2239] px-4 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      <Send className="h-4 w-4" />
                      {reportReplySending ? 'Sending...' : 'Send reply'}
                    </button>
                  </div>
                </form>
              )}

              {reportDeleteConfirming ? (
                <div
                  role="alertdialog"
                  aria-label="Confirm report deletion"
                  className="flex flex-col gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <p className="text-sm font-semibold text-rose-800">
                    Permanently delete this report?
                  </p>
                  <div className="flex shrink-0 gap-2">
                    <button
                      type="button"
                      onClick={() => setReportDeleteConfirming(false)}
                      className="min-h-[38px] cursor-pointer rounded-xl border border-rose-200 bg-white px-3 text-xs font-semibold text-rose-800"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        const deleted = await deleteReport(selectedReport.id);
                        if (deleted) setSelectedReport(null);
                        setReportDeleteConfirming(false);
                      }}
                      className="min-h-[38px] cursor-pointer rounded-xl bg-rose-600 px-3 text-xs font-bold text-white hover:bg-rose-700"
                    >
                      Delete permanently
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col-reverse gap-2 border-t border-[#E2E8F0] pt-4 sm:flex-row sm:justify-between">
                  <button
                    type="button"
                    onClick={() => setReportDeleteConfirming(true)}
                    className="inline-flex min-h-[42px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-rose-200 px-4 text-sm font-semibold text-rose-700 hover:bg-rose-50"
                  >
                    <Trash2 className="h-4 w-4" />
                    Delete report
                  </button>
                  <button
                    type="button"
                    onClick={() => setReportReplyOpen((open) => !open)}
                    className="inline-flex min-h-[42px] cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#F25C19] px-4 text-sm font-bold text-white hover:bg-[#df4d12]"
                  >
                    <Mail className="h-4 w-4" />
                    {reportReplyOpen ? 'Hide reply' : 'Reply to reporter'}
                  </button>
                </div>
              )}
            </div>
          </section>
        </div>
      )}

      <AdminPostJobModal
        open={postJobOpen}
        onClose={() => setPostJobOpen(false)}
        onCreated={() => {
          void fetchAdminData();
        }}
      />
      <EditJobModal job={editingJob} onClose={() => setEditingJob(null)} />

      {profileUser && (
        <AdminUserProfileModal
          key={profileUser.id}
          user={profileUser}
          onClose={() => setProfileUser(null)}
        />
      )}

      {chatUser && (
        <AdminUserChatModal
          user={chatUser}
          onClose={() => setChatUser(null)}
          onViewProfile={(u) => {
            setChatUser(null);
            setProfileUser(u);
          }}
        />
      )}

      {deleteTarget && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-[#0E2239]/55 px-4 py-6 backdrop-blur-sm"
          onMouseDown={(event) => { if (event.target === event.currentTarget) setDeleteTarget(null); }}
        >
          <section role="dialog" aria-modal="true" aria-labelledby="delete-user-title" className="w-full max-w-md overflow-hidden rounded-3xl border border-[#E2E8F0] bg-white shadow-2xl">
            <div className="flex items-start gap-3 border-b border-[#E2E8F0] p-5 sm:p-6">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-rose-50 text-rose-600"><AlertTriangle className="h-5 w-5" /></span>
              <div className="min-w-0 flex-1"><h2 id="delete-user-title" className="font-display text-lg font-extrabold text-[#0E2239]">Delete this {deleteTarget.role === 'recruiter' ? 'recruiter' : 'user'}?</h2><p className="mt-1 break-words text-sm text-slate-600">{deleteTarget.name} · {deleteTarget.email}</p></div>
              <button type="button" aria-label="Cancel deletion" onClick={() => setDeleteTarget(null)} className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[#F8FAFC] text-slate-500 hover:bg-slate-100"><X className="h-4 w-4" /></button>
            </div>
            <div className="p-5 sm:p-6">
              <p className="text-sm leading-relaxed text-slate-600">{deleteTarget.role === 'recruiter' ? 'All jobs posted by this recruiter, along with their applications and saves, will also be permanently deleted.' : 'This account and its associated data will be permanently deleted.'} This action cannot be undone.</p>
              <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <button type="button" onClick={() => setDeleteTarget(null)} className="min-h-[42px] cursor-pointer rounded-xl border border-[#E2E8F0] bg-white px-4 py-2 text-sm font-semibold text-[#0E2239] hover:bg-[#F8FAFC]">Cancel</button>
                <button type="button" onClick={() => { const target = deleteTarget; setDeleteTarget(null); void deleteAdminUser(target.id); }} className="inline-flex min-h-[42px] cursor-pointer items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-2 text-sm font-bold text-white hover:bg-rose-700"><Trash2 className="h-4 w-4" />Delete permanently</button>
              </div>
            </div>
          </section>
        </div>
      )}
    </main>
  );
}
