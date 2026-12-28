import { create } from 'zustand';
import { ApiError, api, setUnauthorizedHandler } from '../lib/api';
import type {
  AdBanner,
  AdminAuditLogItem,
  AdminUserProfile,
  AdminUserProfileUpdate,
  AdminUserRecord,
  AdminPermission,
  AppMode,
  ApplicationItem,
  AuthUser,
  Candidate,
  ChatPeopleResponse,
  ChatPerson,
  ConnectionPostAlert,
  EmailLogItem,
  Job,
  JobModerationStatus,
  JobPagination,
  LivePlatformStats,
  OAuthProvidersStatus,
  PlanCode,
  PlanDefinition,
  PlatformSettings,
  RecruiterApplicant,
  RecruiterApprovalItem,
  ReportItem,
  ReportStatus,
  ResumeItem,
  SortOption,
  StatsModalKey,
  ToastMessage,
  TransactionItem,
  UserProfile,
} from '../types';
import { launchConfetti } from '../utils/confetti';

const EMPTY_PROFILE: UserProfile = {
  name: '',
  headline: '',
  bio: '',
  location: '',
  phone: '',
  currentRole: '',
  currentCompany: '',
  summary: '',
  preferredLocations: [],
  preferredRole: '',
  preferredSalary: '',
  preferredShift: '',
  jobType: '',
  employmentType: '',
  totalExperience: '',
  currentSalary: '',
  noticePeriod: '',
  recruiterStats: {
    resumeDownloads: 0,
    profileBookmarked: 0,
    profileShortlisted: 0,
  },
  recruiterActivity: [],
  skills: [],
  experience: [],
  education: [],
  resumeName: '',
  resumeSize: '',
  hasResume: false,
  resumes: [],
  photoUrl: '',
  openToWork: true,
  links: {
    github: '',
    linkedin: '',
    portfolio: '',
  },
};

const DEFAULT_PLATFORM_SETTINGS: PlatformSettings = {
  autoApproveJobs: true,
  maintenanceMode: false,
  announcementBanner: '',
};

export interface PostJobPayload {
  title: string;
  company: string;
  companyLogoUrl?: string;
  location: string;
  minSalary: number;
  maxSalary: number;
  salaryNegotiable?: boolean;
  workMode: Job['workMode'];
  experience?: string;
  category?: string;
  hiringGroup?: string;
  skills: string;
  description: string;
  hr_email?: string;
}

interface LoginPayload {
  email: string;
  password: string;
  rememberMe?: boolean;
}

interface RegisterPayload {
  name: string;
  email: string;
  password: string;
  role: AppMode;
  state?: string;
  companyName?: string;
  companyWebsite?: string;
}

export interface RegisterResult {
  requiresVerification: boolean;
  role?: AppMode;
  email: string;
  companyName?: string;
  resendCooldownSeconds: number;
  message: string;
}

export interface VerifyOtpResult {
  user?: AuthUser;
  pendingApproval?: boolean;
  email?: string;
  companyName?: string;
  message?: string;
}

interface MileHuntState {
  mode: AppMode;
  user: AuthUser | null;
  isAuthenticated: boolean;
  authInitialized: boolean;
  authLoading: boolean;
  authRestoreError: string | null;

  profile: UserProfile;
  profileLoading: boolean;
  profileError: string | null;

  keyword: string;
  location: string;
  activeFilter: string;
  sortBy: SortOption;
  savedOnly: boolean;
  openToWork: boolean;

  jobs: Job[];
  jobsLoading: boolean;
  jobsError: string | null;
  jobsPagination: JobPagination | null;

  savedJobIds: number[];
  savedJobs: Job[];
  savedJobsLoading: boolean;
  savedJobsError: string | null;

  applications: ApplicationItem[];
  applicationsLoading: boolean;
  applicationsError: string | null;

  recruiterJobs: Job[];
  recruiterJobsLoading: boolean;
  recruiterJobsError: string | null;
  selectedJobApplicants: RecruiterApplicant[];
  applicantsLoading: boolean;
  applicantsError: string | null;
  candidates: Candidate[];
  candidatesLoading: boolean;
  candidatesError: string | null;
  shortlistedCandidateIds: string[];

  compareJobIds: number[];

  adminJobs: Job[];
  adminUsers: AdminUserRecord[];
  recruiterApprovals: RecruiterApprovalItem[];
  pendingRecruiterCount: number;
  emailLogs: EmailLogItem[];
  reports: ReportItem[];
  adBanners: AdBanner[];
  transactions: TransactionItem[];
  monthlyRevenuePaise: number;
  activePaidPasses: number;
  auditLogs: AdminAuditLogItem[];
  adminOverview: {
    totalUsers: number;
    liveJobs: number;
    pendingJobs: number;
    pendingRecruiters: number;
    openReports: number;
  } | null;
  platformSettings: PlatformSettings;
  adminLoading: boolean;
  adminError: string | null;

  oauthProviders: OAuthProvidersStatus;
  oauthProvidersLoaded: boolean;
  plans: PlanDefinition[];
  plansLoading: boolean;
  plansError: string | null;
  paymentsConfigured: boolean;
  razorpayKeyId: string | null;
  currentPlan: PlanCode;
  currentPlanExpiresAt: string | null;

  liveStats: LivePlatformStats | null;
  liveStatsLoading: boolean;
  liveStatsError: string | null;

  chatPeople: ChatPerson[];
  connectionAlerts: ConnectionPostAlert[];
  chatLiveCount: number | null;
  chatUnreadCount: number;
  chatPeopleLoading: boolean;
  chatPeopleError: string | null;

  drawerJobId: number | null;
  statsModalKey: StatsModalKey | null;
  compareModalOpen: boolean;
  commandPaletteOpen: boolean;
  postJobModalOpen: boolean;
  isMobileMenuOpen: boolean;
  isNotificationsOpen: boolean;
  seenNotificationIds: string[];

  appsBadgePopKey: number;
  toast: ToastMessage | null;
  theme: 'light' | 'dark';

  setMode: (mode: AppMode) => void;
  toggleTheme: () => void;
  restoreSession: () => Promise<void>;
  login: (payload: LoginPayload) => Promise<AuthUser>;
  register: (payload: RegisterPayload) => Promise<RegisterResult>;
  verifyOtp: (email: string, code: string) => Promise<VerifyOtpResult>;
  resendOtp: (
    email: string
  ) => Promise<{ resendCooldownSeconds: number; message: string }>;
  logout: () => Promise<void>;
  resetPassword: (email: string) => Promise<string>;
  resetPasswordConfirm: (token: string, password: string) => Promise<string>;
  submitContactMessage: (payload: {
    name: string;
    email: string;
    subject: string;
    message: string;
    kind?: 'contact' | 'bug_report';
  }) => Promise<string>;

  fetchPublicConfig: () => Promise<void>;
  fetchLiveStats: () => Promise<void>;
  fetchChatPeople: (options?: { silent?: boolean }) => Promise<void>;
  fetchOAuthProviders: () => Promise<void>;
  fetchPlans: () => Promise<void>;
  fetchMyPlan: () => Promise<void>;
  createPaymentOrder: (planCode: 'seeker_pass' | 'recruiter_pass') => Promise<{
    orderId: string;
    amountPaise: number;
    currency: string;
    keyId: string;
    plan: PlanDefinition;
  }>;
  verifyPayment: (payload: {
    razorpay_order_id: string;
    razorpay_payment_id: string;
    razorpay_signature: string;
  }) => Promise<void>;

  fetchProfile: () => Promise<void>;
  updateProfile: (
    updates: Partial<UserProfile>,
    toastMessage?: string
  ) => Promise<UserProfile>;
  uploadPhoto: (file: File) => Promise<string>;
  removeAvatar: () => Promise<void>;
  uploadResume: (
    file: File
  ) => Promise<{
    resume?: ResumeItem;
    resumes?: ResumeItem[];
    resumeName: string;
    resumeSize: string;
    hasResume: boolean;
  }>;
  removeResume: (resumeId?: string) => Promise<void>;

  setKeyword: (keyword: string) => void;
  setLocation: (location: string) => void;
  setActiveFilter: (filter: string) => void;
  setSortBy: (sort: SortOption) => void;
  toggleSavedOnly: () => void;
  resetFeedFilters: () => void;
  toggleOpenToWork: () => Promise<void>;

  fetchJobs: (params?: { page?: number; limit?: number }) => Promise<void>;
  fetchSavedJobs: () => Promise<void>;
  fetchApplications: () => Promise<void>;
  applyToJob: (
    jobId: number,
    coords?: { x: number; y: number },
    resumeId?: string
  ) => Promise<boolean>;
  withdrawApplication: (jobId: number) => Promise<void>;
  toggleSaveJob: (jobId: number) => Promise<void>;
  reportJob: (jobId: number, reason: string) => Promise<void>;

  toggleCompareJob: (jobId: number) => void;
  clearCompare: () => void;

  fetchRecruiterJobs: () => Promise<void>;
  fetchJobApplicants: (jobId: number) => Promise<void>;
  updateApplicationStatus: (
    applicationId: string,
    status: string,
    note?: string
  ) => Promise<boolean>;
  scheduleInterview: (applicationId: string, details: {
    interviewAt: string;
    interviewUrl?: string;
    interviewNote?: string;
  }) => Promise<boolean>;
  fetchCandidates: (q?: string) => Promise<void>;
  toggleShortlistCandidate: (
    candidateId: string,
    candidateName: string
  ) => Promise<void>;
  postNewJob: (payload: PostJobPayload) => Promise<Job>;
  updateJob: (jobId: number, updates: Partial<PostJobPayload>) => Promise<Job>;
  closeJob: (jobId: number) => Promise<boolean>;
  deleteRecruiterJob: (jobId: number) => Promise<boolean>;

  fetchAdminData: () => Promise<void>;
  approveRecruiter: (id: string) => Promise<boolean>;
  rejectRecruiter: (id: string, reason: string) => Promise<boolean>;
  moderateJob: (jobId: number, status: JobModerationStatus) => Promise<void>;
  toggleFeatureJob: (jobId: number) => Promise<void>;
  deleteJob: (jobId: number) => Promise<void>;
  toggleVerifyUser: (userId: string) => Promise<void>;
  toggleSuspendUser: (userId: string) => Promise<void>;
  deleteAdminUser: (userId: string) => Promise<void>;
  fetchAdminUserProfile: (userId: string) => Promise<AdminUserProfile>;
  updateAdminUserProfile: (
    userId: string,
    updates: AdminUserProfileUpdate
  ) => Promise<AdminUserProfile>;
  updateReportStatus: (reportId: string, status: ReportStatus) => Promise<void>;
  replyToReport: (reportId: string, message: string) => Promise<boolean>;
  deleteReport: (reportId: string) => Promise<boolean>;
  saveAdBanner: (
    banner: Omit<AdBanner, 'id'> & { id?: string }
  ) => Promise<boolean>;
  toggleAdBanner: (bannerId: string) => Promise<void>;
  deleteAdBanner: (bannerId: string) => Promise<void>;
  updatePlatformSettings: (
    updates: Partial<PlatformSettings>
  ) => Promise<boolean>;

  openJobDrawer: (jobId: number) => void;
  closeJobDrawer: () => void;
  openStatsModal: (key: StatsModalKey) => void;
  closeStatsModal: () => void;
  setCompareModalOpen: (open: boolean) => void;
  setCommandPaletteOpen: (open: boolean) => void;
  setPostJobModalOpen: (open: boolean) => void;
  setMobileMenuOpen: (open: boolean) => void;
  toggleMobileMenu: () => void;
  setNotificationsOpen: (open: boolean) => void;
  toggleNotifications: () => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: (ids: string[]) => void;

  showToast: (message: string, type?: 'success' | 'error') => void;
  hideToast: () => void;
}

function getErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof ApiError) return err.message;
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}

const USER_SCOPED_RESET = {
  user: null,
  isAuthenticated: false,
  authRestoreError: null,
  mode: 'seeker' as AppMode,
  profile: EMPTY_PROFILE,
  profileLoading: false,
  profileError: null,
  openToWork: true,
  savedOnly: false,
  savedJobIds: [] as number[],
  savedJobs: [] as Job[],
  savedJobsLoading: false,
  savedJobsError: null,
  applications: [] as ApplicationItem[],
  applicationsLoading: false,
  applicationsError: null,
  recruiterJobs: [] as Job[],
  recruiterJobsLoading: false,
  recruiterJobsError: null,
  selectedJobApplicants: [] as RecruiterApplicant[],
  applicantsLoading: false,
  applicantsError: null,
  candidates: [] as Candidate[],
  candidatesLoading: false,
  candidatesError: null,
  shortlistedCandidateIds: [] as string[],
  adminJobs: [] as Job[],
  adminUsers: [] as AdminUserRecord[],
  recruiterApprovals: [] as RecruiterApprovalItem[],
  pendingRecruiterCount: 0,
  emailLogs: [] as EmailLogItem[],
  reports: [] as ReportItem[],
  transactions: [] as TransactionItem[],
  monthlyRevenuePaise: 0,
  activePaidPasses: 0,
  auditLogs: [] as AdminAuditLogItem[],
  adminOverview: null,
  adminLoading: false,
  adminError: null,
  currentPlan: 'free' as PlanCode,
  currentPlanExpiresAt: null,
  compareJobIds: [] as number[],
  compareModalOpen: false,
  drawerJobId: null,
  postJobModalOpen: false,
  isMobileMenuOpen: false,
  isNotificationsOpen: false,
  seenNotificationIds: [] as string[],
  chatPeople: [] as ChatPerson[],
  connectionAlerts: [] as ConnectionPostAlert[],
  chatLiveCount: null as number | null,
  chatUnreadCount: 0,
  chatPeopleLoading: false,
  chatPeopleError: null as string | null,
};

let jobsReqSeq = 0;
let applicantsReqSeq = 0;
let candidatesReqSeq = 0;

function readStoredTheme(): 'light' | 'dark' {
  try {
    const value = localStorage.getItem('milehunt-theme');
    return value === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

function applyDocumentTheme(theme: 'light' | 'dark') {
  if (typeof document === 'undefined') return;
  document.documentElement.classList.toggle('dark', theme === 'dark');
  document.documentElement.setAttribute('data-theme', theme);
}

function seenStorageKey(userId?: string | null): string {
  return `milehunt-seen-notifs:${userId || 'guest'}`;
}

function readSeenNotifications(userId?: string | null): string[] {
  try {
    const raw = localStorage.getItem(seenStorageKey(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((x): x is string => typeof x === 'string')
      : [];
  } catch {
    return [];
  }
}

function writeSeenNotifications(userId: string | null | undefined, ids: string[]) {
  try {
    localStorage.setItem(seenStorageKey(userId), JSON.stringify(ids.slice(-100)));
  } catch {
    // Ignore storage errors
  }
}

export const useMileHuntStore = create<MileHuntState>((set, get) => ({
  mode: 'seeker',
  user: null,
  isAuthenticated: false,
  authInitialized: false,
  authLoading: true,
  authRestoreError: null,

  profile: EMPTY_PROFILE,
  profileLoading: false,
  profileError: null,

  keyword: '',
  location: '',
  activeFilter: 'All',
  sortBy: 'newest',
  savedOnly: false,
  openToWork: true,

  jobs: [],
  jobsLoading: false,
  jobsError: null,
  jobsPagination: null,

  savedJobIds: [],
  savedJobs: [],
  savedJobsLoading: false,
  savedJobsError: null,

  applications: [],
  applicationsLoading: false,
  applicationsError: null,

  recruiterJobs: [],
  recruiterJobsLoading: false,
  recruiterJobsError: null,
  selectedJobApplicants: [],
  applicantsLoading: false,
  applicantsError: null,
  candidates: [],
  candidatesLoading: false,
  candidatesError: null,
  shortlistedCandidateIds: [],

  compareJobIds: [],

  adminJobs: [],
  adminUsers: [],
  recruiterApprovals: [],
  pendingRecruiterCount: 0,
  emailLogs: [],
  reports: [],
  adBanners: [],
  transactions: [],
  monthlyRevenuePaise: 0,
  activePaidPasses: 0,
  auditLogs: [],
  adminOverview: null,
  platformSettings: DEFAULT_PLATFORM_SETTINGS,
  adminLoading: false,
  adminError: null,

  oauthProviders: { google: false, linkedin: false },
  oauthProvidersLoaded: false,
  plans: [],
  plansLoading: false,
  plansError: null,
  paymentsConfigured: false,
  razorpayKeyId: null,
  currentPlan: 'free',
  currentPlanExpiresAt: null,

  liveStats: null,
  liveStatsLoading: false,
  liveStatsError: null,

  chatPeople: [],
  connectionAlerts: [],
  chatLiveCount: null,
  chatUnreadCount: 0,
  chatPeopleLoading: false,
  chatPeopleError: null,

  drawerJobId: null,
  statsModalKey: null,
  compareModalOpen: false,
  commandPaletteOpen: false,
  postJobModalOpen: false,
  isMobileMenuOpen: false,
  isNotificationsOpen: false,
  seenNotificationIds: readSeenNotifications(null),

  appsBadgePopKey: 0,
  toast: null,
  theme: readStoredTheme(),

  setMode: (mode) => set({ mode }),
  toggleTheme: () => {
    const next: 'light' | 'dark' = get().theme === 'dark' ? 'light' : 'dark';
    applyDocumentTheme(next);
    try {
      localStorage.setItem('milehunt-theme', next);
    } catch {
      // Ignore storage quota/privacy mode errors
    }
    set({ theme: next });
  },

  restoreSession: async () => {
    const retryDelays = [350, 900];
    set({ authLoading: true, authRestoreError: null });
    let response: { user: AuthUser } | null = null;
    let lastError: unknown;

    for (let attempt = 0; attempt <= retryDelays.length; attempt += 1) {
      try {
        response = await api.get<{ user: AuthUser }>('/api/auth/me', {
          skipUnauthorizedHandler: true,
        });
        break;
      } catch (err) {
        lastError = err;
        if (err instanceof ApiError && err.status === 401) {
          set({
            ...USER_SCOPED_RESET,
            authInitialized: true,
            authLoading: false,
            authRestoreError: null,
          });
          return;
        }

        const shouldRetry =
          !(err instanceof ApiError) || err.status >= 500 || err.status === 429;
        if (!shouldRetry || attempt === retryDelays.length) break;
        await new Promise((resolve) =>
          setTimeout(resolve, retryDelays[attempt])
        );
      }
    }

    if (!response) {
      const errorMessage =
        lastError instanceof ApiError &&
        lastError.status < 500 &&
        lastError.status !== 429
          ? lastError.message
          : 'We could not check your sign-in status. Please retry.';
      set({
        authLoading: false,
        authInitialized: false,
        authRestoreError: errorMessage,
      });
      return;
    }

    const { user } = response;
    set({
      user,
      isAuthenticated: true,
      authInitialized: true,
      authLoading: false,
      authRestoreError: null,
      mode: user.role === 'recruiter' ? 'recruiter' : 'seeker',
      seenNotificationIds: readSeenNotifications(user.id),
    });

    const tasks: Promise<void>[] = [
      get().fetchProfile(),
      get().fetchChatPeople({ silent: true }),
    ];
    if (user.role === 'seeker') {
      tasks.push(get().fetchSavedJobs(), get().fetchApplications());
    } else if (user.role === 'recruiter') {
      tasks.push(get().fetchRecruiterJobs(), get().fetchCandidates());
    } else if (user.role === 'admin') {
      tasks.push(get().fetchAdminData());
    }
    await Promise.allSettled(tasks);
  },

  login: async ({ email, password, rememberMe = true }) => {
    const { user } = await api.post<{ user: AuthUser }>(
      '/api/auth/login',
      { email, password, rememberMe },
      { skipUnauthorizedHandler: true }
    );
    set({
      ...USER_SCOPED_RESET,
      user,
      isAuthenticated: true,
      authInitialized: true,
      authLoading: false,
      mode: user.role === 'recruiter' ? 'recruiter' : 'seeker',
      seenNotificationIds: readSeenNotifications(user.id),
    });

    const tasks: Promise<void>[] = [
      get().fetchProfile(),
      get().fetchMyPlan(),
      get().fetchChatPeople({ silent: true }),
    ];
    if (user.role === 'seeker') {
      tasks.push(get().fetchSavedJobs(), get().fetchApplications());
    } else if (user.role === 'recruiter') {
      tasks.push(get().fetchRecruiterJobs(), get().fetchCandidates());
    } else if (user.role === 'admin') {
      tasks.push(get().fetchAdminData());
    }
    void Promise.allSettled(tasks);

    get().showToast(`Welcome back, ${user.name}!`);
    return user;
  },

  register: async ({
    name,
    email,
    password,
    role,
    state,
    companyName,
    companyWebsite,
  }) => {
    const result = await api.post<RegisterResult>(
      '/api/auth/register',
      {
        name,
        email,
        password,
        role,
        state: state ?? '',
        ...(role === 'recruiter'
          ? {
              companyName: companyName ?? '',
              companyWebsite: companyWebsite ?? '',
            }
          : {}),
      },
      { skipUnauthorizedHandler: true }
    );
    get().showToast(result.message);
    return result;
  },

  verifyOtp: async (email, code) => {
    const data = await api.post<VerifyOtpResult>(
      '/api/auth/verify-otp',
      { email, code },
      { skipUnauthorizedHandler: true }
    );
    if (!data.user) {
      get().showToast(
        data.message ?? 'Approval request sent to Admin.'
      );
      return data;
    }
    const user = data.user;
    set({
      ...USER_SCOPED_RESET,
      user,
      isAuthenticated: true,
      authInitialized: true,
      authLoading: false,
      mode: user.role === 'recruiter' ? 'recruiter' : 'seeker',
      profile: { ...EMPTY_PROFILE, name: user.name },
      seenNotificationIds: readSeenNotifications(user.id),
    });
    const tasks: Promise<void>[] = [
      get().fetchProfile(),
      get().fetchMyPlan(),
      get().fetchLiveStats(),
      get().fetchChatPeople({ silent: true }),
    ];
    if (user.role === 'seeker') {
      tasks.push(get().fetchSavedJobs(), get().fetchApplications());
    } else if (user.role === 'recruiter') {
      tasks.push(get().fetchRecruiterJobs(), get().fetchCandidates());
    }
    void Promise.allSettled(tasks);
    get().showToast(
      data.pendingApproval
        ? data.message ??
          'Email verified! Complete at least 80% of your profile so the Admin can verify your account.'
        : `Email verified! Welcome to MileHunt, ${user.name}.`
    );
    return data;
  },

  resendOtp: async (email) => {
    const res = await api.post<{
      ok: boolean;
      resendCooldownSeconds: number;
      message: string;
    }>('/api/auth/resend-otp', { email }, { skipUnauthorizedHandler: true });
    get().showToast(res.message);
    return {
      resendCooldownSeconds: res.resendCooldownSeconds ?? 60,
      message: res.message,
    };
  },

  logout: async () => {
    try {
      await api.post('/api/auth/logout', undefined, {
        skipUnauthorizedHandler: true,
      });
    } catch {
      // Clear client state even if server logout call fails
    }
    set(USER_SCOPED_RESET);
    get().showToast('You have been logged out.');
  },

  resetPassword: async (email) => {
    const res = await api.post<{ ok: boolean; message: string }>(
      '/api/auth/forgot-password',
      { email: email.trim() },
      { skipUnauthorizedHandler: true }
    );
    get().showToast(res.message);
    return res.message;
  },

  resetPasswordConfirm: async (token, password) => {
    const res = await api.post<{ ok: boolean; message: string }>(
      '/api/auth/reset-password',
      { token, password },
      { skipUnauthorizedHandler: true }
    );
    set(USER_SCOPED_RESET);
    get().showToast(res.message);
    return res.message;
  },

  submitContactMessage: async (payload) => {
    const res = await api.post<{ ok: boolean; message: string }>(
      '/api/contact',
      payload,
      { skipUnauthorizedHandler: true }
    );
    get().showToast(res.message);
    return res.message;
  },

  fetchPublicConfig: async () => {
    try {
      const data = await api.get<{
        adBanners: AdBanner[];
        platformSettings: {
          maintenanceMode: boolean;
          announcementBanner: string;
        };
      }>('/api/public', { skipUnauthorizedHandler: true });
      set((s) => ({
        adBanners: data.adBanners,
        platformSettings: {
          ...s.platformSettings,
          maintenanceMode: data.platformSettings.maintenanceMode,
          announcementBanner: data.platformSettings.announcementBanner,
        },
      }));
    } catch {
      // Non-critical public config
    }
  },

  fetchLiveStats: async () => {
    set({ liveStatsLoading: true, liveStatsError: null });
    try {
      const data = await api.get<LivePlatformStats>('/api/stats', {
        skipUnauthorizedHandler: true,
      });
      set({ liveStats: data, liveStatsLoading: false, liveStatsError: null });
    } catch (err) {
      set({
        liveStatsLoading: false,
        liveStatsError: getErrorMessage(err, 'Unable to load live stats'),
      });
    }
  },

  fetchChatPeople: async ({ silent = false } = {}) => {
    if (!get().isAuthenticated) return;
    if (!silent) {
      set({ chatPeopleLoading: true, chatPeopleError: null });
    }
    try {
      const data = await api.get<ChatPeopleResponse>('/api/chat/people');
      set({
        chatPeople: data.people,
        connectionAlerts: data.connectionAlerts ?? [],
        chatLiveCount: data.liveCount,
        chatUnreadCount: data.totalUnread,
        chatPeopleLoading: false,
        chatPeopleError: null,
      });
    } catch (err) {
      if (!silent) {
        set({
          chatPeopleLoading: false,
          chatPeopleError: getErrorMessage(err, 'Unable to load live people'),
        });
      }
    }
  },

  fetchOAuthProviders: async () => {
    try {
      const data = await api.get<OAuthProvidersStatus>(
        '/api/auth/oauth/providers',
        { skipUnauthorizedHandler: true }
      );
      set({ oauthProviders: data, oauthProvidersLoaded: true });
    } catch {
      set({
        oauthProviders: { google: false, linkedin: false },
        oauthProvidersLoaded: true,
      });
    }
  },

  fetchPlans: async () => {
    set({ plansLoading: true, plansError: null });
    try {
      const data = await api.get<{
        plans: PlanDefinition[];
        configured: boolean;
        keyId: string | null;
      }>('/api/payments/plans', { skipUnauthorizedHandler: true });
      set({
        plans: data.plans,
        paymentsConfigured: data.configured,
        razorpayKeyId: data.keyId,
        plansLoading: false,
        plansError: null,
      });
    } catch (err) {
      set({
        plansLoading: false,
        plansError: getErrorMessage(err, 'Unable to load pricing plans.'),
      });
    }
  },

  fetchMyPlan: async () => {
    if (!get().isAuthenticated) return;
    try {
      const data = await api.get<{
        plan: PlanCode;
        planExpiresAt: string | null;
      }>('/api/payments/my-plan');
      set({
        currentPlan: data.plan,
        currentPlanExpiresAt: data.planExpiresAt,
      });
    } catch {
      // Keep default free
    }
  },

  createPaymentOrder: async (planCode) => {
    return api.post<{
      orderId: string;
      amountPaise: number;
      currency: string;
      keyId: string;
      plan: PlanDefinition;
    }>('/api/payments/create-order', { planCode });
  },

  verifyPayment: async (payload) => {
    const res = await api.post<{
      verified: boolean;
      planCode: PlanCode;
      message: string;
    }>('/api/payments/verify', payload);
    await get().fetchMyPlan();
    get().showToast(res.message);
  },

  fetchProfile: async () => {
    set({ profileLoading: true, profileError: null });
    try {
      const { profile } = await api.get<{ profile: UserProfile }>('/api/profile');
      set((state) => ({
        profile,
        openToWork: profile.openToWork ?? true,
        ...(state.user && profile.verified
          ? { user: { ...state.user, verified: true, avatarUrl: profile.avatarUrl ?? state.user.avatarUrl } }
          : state.user && profile.avatarUrl
            ? { user: { ...state.user, avatarUrl: profile.avatarUrl } }
          : {}),
        profileLoading: false,
        profileError: null,
      }));
    } catch (err) {
      set({
        profileLoading: false,
        profileError: getErrorMessage(err, 'Unable to load profile'),
      });
    }
  },

  updateProfile: async (updates, toastMessage = 'Profile updated successfully!') => {
    const { profile } = await api.put<{ profile: UserProfile }>(
      '/api/profile',
      updates
    );
    const currentUser = get().user;
    set({
      profile,
      openToWork: profile.openToWork ?? true,
      ...(currentUser && profile.name
        ? { user: { ...currentUser, name: profile.name, verified: currentUser.verified || profile.verified, avatarUrl: profile.avatarUrl ?? currentUser.avatarUrl } }
        : currentUser && profile.verified
          ? { user: { ...currentUser, verified: true, avatarUrl: profile.avatarUrl ?? currentUser.avatarUrl } }
        : {}),
    });
    get().showToast(toastMessage);
    return profile;
  },

  uploadPhoto: async (file) => {
    const formData = new FormData();
    formData.append('avatar', file);
    const { avatarUrl } = await api.post<{
      avatarUrl: string;
      user: AuthUser;
    }>(
      '/api/profile/avatar',
      formData
    );
    set((s) => ({
      user: s.user ? { ...s.user, avatarUrl } : s.user,
      profile: { ...s.profile, avatarUrl, photoUrl: avatarUrl },
      chatPeople: s.chatPeople.map((person) =>
        person.isSelf ? { ...person, avatarUrl, photoUrl: avatarUrl } : person
      ),
    }));
    get().showToast('Profile photo updated!');
    return avatarUrl;
  },

  removeAvatar: async () => {
    await api.delete<{ avatarUrl: null }>('/api/profile/avatar');
    set((s) => ({
      user: s.user ? { ...s.user, avatarUrl: null } : s.user,
      profile: { ...s.profile, avatarUrl: null, photoUrl: '' },
      chatPeople: s.chatPeople.map((person) =>
        person.isSelf ? { ...person, avatarUrl: null, photoUrl: '' } : person
      ),
    }));
    get().showToast('Profile photo removed.');
  },

  uploadResume: async (file) => {
    const formData = new FormData();
    formData.append('resume', file);
    const result = await api.post<{
      resume?: ResumeItem;
      resumes?: ResumeItem[];
      resumeName: string;
      resumeSize: string;
      hasResume: boolean;
      verified?: boolean;
    }>('/api/profile/resume', formData);
    set((s) => ({
      profile: {
        ...s.profile,
        resumeName: result.resumeName,
        resumeSize: result.resumeSize,
        hasResume: result.hasResume,
        resumes: result.resumes ?? s.profile.resumes,
      },
      ...(result.verified && s.user ? { user: { ...s.user, verified: true } } : {}),
    }));
    get().showToast(`Resume "${result.resumeName}" uploaded!`);
    return result;
  },

  removeResume: async (resumeId) => {
    if (resumeId) {
      const result = await api.delete<{
        removed: boolean;
        resumes: ResumeItem[];
        resumeName: string;
        resumeSize: string;
        hasResume: boolean;
      }>(`/api/profile/resumes/${encodeURIComponent(resumeId)}`);
      set((s) => ({
        profile: {
          ...s.profile,
          resumes: result.resumes,
          resumeName: result.resumeName,
          resumeSize: result.resumeSize,
          hasResume: result.hasResume,
        },
      }));
      get().showToast('Resume deleted.');
      return;
    }
    await api.delete('/api/profile/resume');
    set((s) => ({
      profile: {
        ...s.profile,
        resumes: [],
        resumeName: '',
        resumeSize: '',
        hasResume: false,
      },
    }));
    get().showToast('Resume removed.');
  },

  setKeyword: (keyword) => set({ keyword }),
  setLocation: (location) => set({ location }),
  setActiveFilter: (activeFilter) => set({ activeFilter }),
  setSortBy: (sortBy) => set({ sortBy }),
  toggleSavedOnly: () => set((s) => ({ savedOnly: !s.savedOnly })),
  resetFeedFilters: () =>
    set({
      keyword: '',
      location: '',
      activeFilter: 'All',
      savedOnly: false,
    }),

  toggleOpenToWork: async () => {
    if (!get().isAuthenticated || get().user?.role !== 'seeker') {
      get().showToast('Please log in as a job seeker to update availability.', 'error');
      return;
    }
    const next = !get().openToWork;
    try {
      await api.patch('/api/profile', { openToWork: next });
      set((s) => ({
        openToWork: next,
        profile: { ...s.profile, openToWork: next },
      }));
      get().showToast(next ? 'Status set to Open to Work' : 'Job alerts paused');
    } catch (err) {
      get().showToast(getErrorMessage(err, 'Failed to update status'), 'error');
    }
  },

  fetchJobs: async (params = {}) => {
    const reqId = ++jobsReqSeq;
    set({ jobsLoading: true, jobsError: null });
    try {
      const { keyword, location, activeFilter, sortBy } = get();
      const qs = new URLSearchParams();
      if (keyword.trim()) qs.set('q', keyword.trim());
      if (location.trim()) qs.set('location', location.trim());
      if (['Remote', 'Hybrid', 'On-site'].includes(activeFilter)) {
        qs.set('workMode', activeFilter);
      } else if (activeFilter.startsWith('Fresher')) {
        qs.set('fresher', 'true');
      } else if (activeFilter === 'Voice / BPO') {
        qs.set('category', 'Voice / BPO');
      }
      qs.set('sort', sortBy);
      qs.set('page', String(params.page ?? 1));
      qs.set('limit', String(params.limit ?? 24));

      const data = await api.get<{
        items: Job[];
        pagination: JobPagination;
      }>(`/api/jobs?${qs.toString()}`, { skipUnauthorizedHandler: true });
      if (reqId !== jobsReqSeq) return;
      set({
        jobs: data.items,
        jobsPagination: data.pagination,
        jobsLoading: false,
        jobsError: null,
      });
    } catch (err) {
      if (reqId !== jobsReqSeq) return;
      set({
        jobsLoading: false,
        jobsError: getErrorMessage(err, 'Unable to load jobs'),
      });
    }
  },

  fetchSavedJobs: async () => {
    set({ savedJobsLoading: true, savedJobsError: null });
    try {
      const data = await api.get<{
        items: { jobId: number; job: Job }[];
        savedJobIds: number[];
      }>('/api/saved-jobs');
      set({
        savedJobIds: data.savedJobIds,
        savedJobs: data.items.map((item) => item.job),
        savedJobsLoading: false,
        savedJobsError: null,
      });
    } catch (err) {
      set({
        savedJobsLoading: false,
        savedJobsError: getErrorMessage(err, 'Unable to load saved jobs'),
      });
    }
  },

  fetchApplications: async () => {
    set({ applicationsLoading: true, applicationsError: null });
    try {
      const data = await api.get<{ items: ApplicationItem[] }>(
        '/api/applications'
      );
      set({
        applications: data.items,
        applicationsLoading: false,
        applicationsError: null,
      });
    } catch (err) {
      set({
        applicationsLoading: false,
        applicationsError: getErrorMessage(err, 'Unable to load applications'),
      });
    }
  },

  applyToJob: async (jobId, coords, resumeId) => {
    if (get().user?.role !== 'seeker') {
      get().showToast('Only job seeker accounts can apply for jobs.', 'error');
      return false;
    }
    try {
      const { application } = await api.post<{ application: ApplicationItem }>(
        `/api/applications/${jobId}`,
        resumeId ? { resumeId } : undefined
      );
      const job =
        get().jobs.find((j) => j.id === jobId) ??
        get().savedJobs.find((j) => j.id === jobId);
      set((s) => ({
        applications: [{ ...application, job }, ...s.applications],
        appsBadgePopKey: s.appsBadgePopKey + 1,
      }));
      launchConfetti(coords?.x, coords?.y);
      get().showToast(
        job ? `Applied to ${job.title} at ${job.company}!` : 'Application submitted!'
      );
      return true;
    } catch (err) {
      get().showToast(getErrorMessage(err, 'Unable to apply right now'), 'error');
      return false;
    }
  },

  withdrawApplication: async (jobId) => {
    try {
      await api.delete(`/api/applications/${jobId}`);
      set((s) => ({
        applications: s.applications.filter((a) => a.jobId !== jobId),
      }));
      get().showToast('Application withdrawn');
    } catch (err) {
      get().showToast(
        getErrorMessage(err, 'Unable to withdraw application'),
        'error'
      );
    }
  },

  toggleSaveJob: async (jobId) => {
    if (get().user?.role !== 'seeker') {
      get().showToast('Only job seeker accounts can save jobs.', 'error');
      return;
    }
    const exists = get().savedJobIds.includes(jobId);
    const job =
      get().jobs.find((j) => j.id === jobId) ??
      get().savedJobs.find((j) => j.id === jobId);
    try {
      if (exists) {
        await api.delete(`/api/saved-jobs/${jobId}`);
        set((s) => ({
          savedJobIds: s.savedJobIds.filter((id) => id !== jobId),
          savedJobs: s.savedJobs.filter((j) => j.id !== jobId),
        }));
        get().showToast(
          job ? `Removed ${job.title} from saved jobs` : 'Removed from saved jobs'
        );
      } else {
        await api.post(`/api/saved-jobs/${jobId}`);
        set((s) => ({
          savedJobIds: [...s.savedJobIds, jobId],
          savedJobs:
            job && !s.savedJobs.some((j) => j.id === jobId)
              ? [job, ...s.savedJobs]
              : s.savedJobs,
        }));
        get().showToast(job ? `Saved ${job.title} for later!` : 'Job saved!');
      }
    } catch (err) {
      get().showToast(
        getErrorMessage(err, 'Unable to update saved jobs'),
        'error'
      );
    }
  },

  reportJob: async (jobId, reason) => {
    await api.post('/api/reports', { jobId, reason });
    get().showToast('Report submitted for admin review.');
  },

  toggleCompareJob: (jobId) => {
    const { compareJobIds, showToast } = get();
    if (compareJobIds.includes(jobId)) {
      set({ compareJobIds: compareJobIds.filter((id) => id !== jobId) });
      return;
    }
    if (compareJobIds.length >= 3) {
      showToast('You can compare up to 3 jobs at once.', 'error');
      return;
    }
    set({ compareJobIds: [...compareJobIds, jobId] });
  },

  clearCompare: () => set({ compareJobIds: [] }),

  fetchRecruiterJobs: async () => {
    set({ recruiterJobsLoading: true, recruiterJobsError: null });
    try {
      const data = await api.get<{ items: Job[] }>('/api/recruiter/jobs');
      set({
        recruiterJobs: data.items,
        recruiterJobsLoading: false,
        recruiterJobsError: null,
      });
    } catch (err) {
      set({
        recruiterJobsLoading: false,
        recruiterJobsError: getErrorMessage(
          err,
          'Unable to load recruiter jobs'
        ),
      });
    }
  },

  fetchJobApplicants: async (jobId) => {
    const reqId = ++applicantsReqSeq;
    set({
      selectedJobApplicants: [],
      applicantsLoading: true,
      applicantsError: null,
    });
    try {
      const data = await api.get<{ items: RecruiterApplicant[] }>(
        `/api/recruiter/jobs/${jobId}/applicants`
      );
      if (reqId !== applicantsReqSeq) return;
      set({
        selectedJobApplicants: data.items,
        applicantsLoading: false,
        applicantsError: null,
      });
    } catch (err) {
      if (reqId !== applicantsReqSeq) return;
      set({
        applicantsLoading: false,
        applicantsError: getErrorMessage(err, 'Unable to load applicants'),
      });
    }
  },

  updateApplicationStatus: async (applicationId, status, note) => {
    try {
      const { application } = await api.patch<{
        application: { id: string; status: string; stepIndex: number; note: string };
      }>(`/api/recruiter/applications/${applicationId}/status`, {
        status,
        ...(note !== undefined ? { note } : {}),
      });
      set((s) => ({
        selectedJobApplicants: s.selectedJobApplicants.map((a) =>
          a.id === applicationId
            ? {
                ...a,
                status: application.status,
                stepIndex: application.stepIndex,
                note: application.note,
              }
            : a
        ),
      }));
      get().showToast(`Applicant status updated to ${status}`);
      return true;
    } catch (err) {
      get().showToast(
        getErrorMessage(err, 'Failed to update applicant status'),
        'error'
      );
      return false;
    }
  },

  scheduleInterview: async (applicationId, details) => {
    try {
      const { application } = await api.patch<{
        application: {
          id: string;
          status: string;
          stepIndex: number;
          interviewAt: string;
          interviewUrl: string | null;
          interviewNote: string | null;
        };
      }>(`/api/recruiter/applications/${applicationId}/interview`, details);
      set((s) => ({
        selectedJobApplicants: s.selectedJobApplicants.map((item) =>
          item.id === applicationId ? { ...item, ...application } : item
        ),
      }));
      get().showToast('Interview scheduled and candidate notified');
      return true;
    } catch (err) {
      get().showToast(getErrorMessage(err, 'Unable to schedule interview'), 'error');
      return false;
    }
  },

  fetchCandidates: async (q) => {
    const reqId = ++candidatesReqSeq;
    set({ candidatesLoading: true, candidatesError: null });
    try {
      const qs = q?.trim() ? `?q=${encodeURIComponent(q.trim())}` : '';
      const data = await api.get<{
        items: Candidate[];
        shortlistedCandidateIds: string[];
      }>(`/api/recruiter/candidates${qs}`);
      if (reqId !== candidatesReqSeq) return;
      set({
        candidates: data.items,
        shortlistedCandidateIds: data.shortlistedCandidateIds,
        candidatesLoading: false,
        candidatesError: null,
      });
    } catch (err) {
      if (reqId !== candidatesReqSeq) return;
      set({
        candidatesLoading: false,
        candidatesError: getErrorMessage(err, 'Unable to load candidates'),
      });
    }
  },

  toggleShortlistCandidate: async (candidateId, candidateName) => {
    const exists = get().shortlistedCandidateIds.includes(candidateId);
    try {
      if (exists) {
        await api.delete(`/api/recruiter/shortlist/${candidateId}`);
        set((s) => ({
          shortlistedCandidateIds: s.shortlistedCandidateIds.filter(
            (id) => id !== candidateId
          ),
        }));
        get().showToast(`Removed ${candidateName} from shortlist`);
      } else {
        await api.post(`/api/recruiter/shortlist/${candidateId}`);
        set((s) => ({
          shortlistedCandidateIds: [...s.shortlistedCandidateIds, candidateId],
        }));
        get().showToast(`${candidateName} shortlisted!`);
      }
    } catch (err) {
      get().showToast(
        getErrorMessage(err, 'Unable to update shortlist'),
        'error'
      );
    }
  },

  postNewJob: async (payload) => {
    const { job } = await api.post<{ job: Job }>('/api/jobs', payload);
    set((s) => ({
      jobs: job.moderationStatus === 'Live' ? [job, ...s.jobs] : s.jobs,
      recruiterJobs: [{ ...job, applicantsCount: 0 }, ...s.recruiterJobs],
      postJobModalOpen: false,
    }));
    void get().fetchLiveStats();
    get().showToast(
      job.moderationStatus === 'Live'
        ? `Published "${job.title}" live to the Seeker feed!`
        : `Submitted "${job.title}" for Admin approval.`
    );
    return job;
  },

  updateJob: async (jobId, updates) => {
    const { job } = await api.patch<{ job: Job }>(`/api/jobs/${jobId}`, updates);
    set((s) => ({
      jobs: s.jobs.map((j) => (j.id === jobId ? job : j)),
      adminJobs: s.adminJobs.map((j) => (j.id === jobId ? job : j)),
      recruiterJobs: s.recruiterJobs.map((j) =>
        j.id === jobId ? { ...j, ...job } : j
      ),
    }));
    get().showToast('Job updated');
    return job;
  },

  closeJob: async (jobId) => {
    try {
      const { job } = await api.post<{ job: Job }>(`/api/jobs/${jobId}/close`);
      set((s) => ({
        jobs: s.jobs.filter((j) => j.id !== jobId),
        recruiterJobs: s.recruiterJobs.map((j) =>
          j.id === jobId ? { ...j, ...job } : j
        ),
        drawerJobId: s.drawerJobId === jobId ? null : s.drawerJobId,
        compareJobIds: s.compareJobIds.filter((id) => id !== jobId),
      }));
      void get().fetchLiveStats();
      get().showToast('Job closed and removed from public feed');
      return true;
    } catch (err) {
      get().showToast(getErrorMessage(err, 'Failed to close job'), 'error');
      return false;
    }
  },

  deleteRecruiterJob: async (jobId) => {
    try {
      await api.delete(`/api/jobs/${jobId}`);
      set((s) => ({
        jobs: s.jobs.filter((j) => j.id !== jobId),
        recruiterJobs: s.recruiterJobs.filter((j) => j.id !== jobId),
        savedJobs: s.savedJobs.filter((j) => j.id !== jobId),
        drawerJobId: s.drawerJobId === jobId ? null : s.drawerJobId,
        compareJobIds: s.compareJobIds.filter((id) => id !== jobId),
      }));
      void get().fetchLiveStats();
      get().showToast('Job deleted');
      return true;
    } catch (err) {
      get().showToast(getErrorMessage(err, 'Failed to delete job'), 'error');
      return false;
    }
  },

  fetchAdminData: async () => {
    set({ adminLoading: true, adminError: null });
    try {
      const currentUser = get().user;
      const canAccess = (permission: AdminPermission) =>
        currentUser?.role === 'admin' ||
        (currentUser?.role === 'employee' &&
          currentUser.isActive !== false &&
          currentUser.permissions?.includes(permission) === true);
      const emptyItems = <T,>() => ({ items: [] as T[] });
      const [
        jobsRes,
        usersRes,
        reportsRes,
        adsRes,
        settingsRes,
        txRes,
        logsRes,
        approvalsRes,
        emailLogsRes,
        overviewRes,
      ] = await Promise.all([
        canAccess('job_moderation')
          ? api.get<{ items: Job[] }>('/api/admin/jobs')
          : Promise.resolve(emptyItems<Job>()),
        canAccess('users')
          ? api.get<{ items: AdminUserRecord[] }>('/api/admin/users')
          : Promise.resolve(emptyItems<AdminUserRecord>()),
        canAccess('reports')
          ? api.get<{ items: ReportItem[] }>('/api/admin/reports')
          : Promise.resolve(emptyItems<ReportItem>()),
        canAccess('ads_manager')
          ? api.get<{ items: AdBanner[] }>('/api/admin/ads')
          : Promise.resolve(emptyItems<AdBanner>()),
        canAccess('settings')
          ? api.get<{ settings: PlatformSettings }>('/api/admin/settings')
          : Promise.resolve({ settings: DEFAULT_PLATFORM_SETTINGS }),
        canAccess('plans_revenue')
          ? api.get<{
          items: TransactionItem[];
          monthlyRevenuePaise: number;
          activePaidPasses: number;
          }>('/api/admin/transactions')
          : Promise.resolve({
              items: [] as TransactionItem[],
              monthlyRevenuePaise: 0,
              activePaidPasses: 0,
            }),
        canAccess('audit_log')
          ? api.get<{ items: AdminAuditLogItem[] }>('/api/admin/audit-logs')
          : Promise.resolve(emptyItems<AdminAuditLogItem>()),
        canAccess('recruiter_approvals')
          ? api.get<{ items: RecruiterApprovalItem[]; pendingCount: number }>(
              '/api/admin/recruiter-approvals'
            )
          : Promise.resolve({
              items: [] as RecruiterApprovalItem[],
              pendingCount: 0,
            }),
        canAccess('sent_emails')
          ? api.get<{ items: EmailLogItem[] }>('/api/admin/email-logs')
          : Promise.resolve(emptyItems<EmailLogItem>()),
        currentUser?.role === 'employee' && canAccess('overview')
          ? api.get<{
              totalUsers: number;
              liveJobs: number;
              pendingJobs: number;
              pendingRecruiters: number;
              openReports: number;
            }>('/api/admin/overview')
          : Promise.resolve(null),
      ]);
      set({
        adminJobs: jobsRes.items,
        adminUsers: usersRes.items,
        reports: reportsRes.items,
        adBanners: adsRes.items,
        platformSettings: settingsRes.settings,
        transactions: txRes.items,
        monthlyRevenuePaise: txRes.monthlyRevenuePaise ?? 0,
        activePaidPasses: txRes.activePaidPasses ?? 0,
        auditLogs: logsRes.items,
        recruiterApprovals: approvalsRes.items,
        pendingRecruiterCount: approvalsRes.pendingCount ?? 0,
        emailLogs: emailLogsRes.items,
        adminOverview: overviewRes,
        adminLoading: false,
        adminError: null,
      });
    } catch (err) {
      set({
        adminLoading: false,
        adminError: getErrorMessage(err, 'Unable to load admin data'),
      });
    }
  },

  approveRecruiter: async (id) => {
    try {
      const res = await api.post<{
        recruiter: RecruiterApprovalItem;
        emailSent: boolean;
        emailError?: string;
      }>(`/api/admin/recruiter-approvals/${encodeURIComponent(id)}/approve`);
      set((s) => {
        const nextList = s.recruiterApprovals.map((r) =>
          r.id === id ? res.recruiter : r
        );
        return {
          recruiterApprovals: nextList,
          pendingRecruiterCount: nextList.filter(
            (r) => r.approvalStatus === 'pending_approval'
          ).length,
          adminUsers: s.adminUsers.map((u) =>
            u.id === id
              ? { ...u, verified: true, approvalStatus: 'approved' }
              : u
          ),
        };
      });
      void get().fetchAdminData();
      get().showToast(
        res.emailSent
          ? `Recruiter approved & confirmation email sent to ${res.recruiter.email}.`
          : `Recruiter approved, but email failed: ${res.emailError || 'check email config'}.`,
        res.emailSent ? 'success' : 'error'
      );
      return true;
    } catch (err) {
      get().showToast(
        getErrorMessage(err, 'Failed to approve recruiter'),
        'error'
      );
      return false;
    }
  },

  rejectRecruiter: async (id, reason) => {
    try {
      const res = await api.post<{
        recruiter: RecruiterApprovalItem;
        emailSent: boolean;
        emailError?: string;
      }>(`/api/admin/recruiter-approvals/${encodeURIComponent(id)}/reject`, {
        reason,
      });
      set((s) => {
        const nextList = s.recruiterApprovals.map((r) =>
          r.id === id ? res.recruiter : r
        );
        return {
          recruiterApprovals: nextList,
          pendingRecruiterCount: nextList.filter(
            (r) => r.approvalStatus === 'pending_approval'
          ).length,
          adminUsers: s.adminUsers.map((u) =>
            u.id === id
              ? {
                  ...u,
                  verified: false,
                  approvalStatus: 'rejected',
                  rejectionReason: reason,
                }
              : u
          ),
        };
      });
      void get().fetchAdminData();
      get().showToast(
        res.emailSent
          ? `Recruiter rejected & email sent to ${res.recruiter.email}.`
          : `Recruiter rejected, but email failed: ${res.emailError || 'check email config'}.`,
        res.emailSent ? 'success' : 'error'
      );
      return true;
    } catch (err) {
      get().showToast(
        getErrorMessage(err, 'Failed to reject recruiter'),
        'error'
      );
      return false;
    }
  },

  moderateJob: async (jobId, status) => {
    try {
      const { job } = await api.patch<{ job: Job }>(
        `/api/admin/jobs/${jobId}/moderate`,
        { status }
      );
      set((s) => ({
        adminJobs: s.adminJobs.map((j) => (j.id === jobId ? job : j)),
        ...(status !== 'Live'
          ? {
              compareJobIds: s.compareJobIds.filter((id) => id !== jobId),
              drawerJobId: s.drawerJobId === jobId ? null : s.drawerJobId,
            }
          : {}),
      }));
      void get().fetchJobs();
      void get().fetchLiveStats();
      get().showToast(`Job status updated to ${status}`);
    } catch (err) {
      get().showToast(getErrorMessage(err, 'Failed to update job status'), 'error');
    }
  },

  toggleFeatureJob: async (jobId) => {
    try {
      const { job } = await api.patch<{ job: Job }>(
        `/api/admin/jobs/${jobId}/feature`,
        {}
      );
      set((s) => ({
        adminJobs: s.adminJobs.map((j) => (j.id === jobId ? job : j)),
        jobs: s.jobs.map((j) => (j.id === jobId ? job : j)),
      }));
      get().showToast(
        job.featured ? 'Job pinned as Featured' : 'Removed Featured pin'
      );
    } catch (err) {
      get().showToast(getErrorMessage(err, 'Failed to toggle featured'), 'error');
    }
  },

  deleteJob: async (jobId) => {
    try {
      await api.delete(`/api/admin/jobs/${jobId}`);
      set((s) => ({
        adminJobs: s.adminJobs.filter((j) => j.id !== jobId),
        jobs: s.jobs.filter((j) => j.id !== jobId),
        savedJobIds: s.savedJobIds.filter((id) => id !== jobId),
        savedJobs: s.savedJobs.filter((j) => j.id !== jobId),
        applications: s.applications.filter((a) => a.jobId !== jobId),
        recruiterJobs: s.recruiterJobs.filter((j) => j.id !== jobId),
        compareJobIds: s.compareJobIds.filter((id) => id !== jobId),
        drawerJobId: s.drawerJobId === jobId ? null : s.drawerJobId,
      }));
      void get().fetchLiveStats();
      get().showToast('Job deleted from platform');
    } catch (err) {
      get().showToast(getErrorMessage(err, 'Failed to delete job'), 'error');
    }
  },

  toggleVerifyUser: async (userId) => {
    try {
      const { user } = await api.patch<{ user: AdminUserRecord }>(
        `/api/admin/users/${userId}/verify`,
        {}
      );
      set((s) => ({
        adminUsers: s.adminUsers.map((u) =>
          u.id === userId
            ? {
                ...u,
                ...user,
                profileCompletion: user.profileCompletion ?? u.profileCompletion,
              }
            : u
        ),
      }));
      get().showToast(
        user.verified ? `${user.name} verified` : `${user.name} unverified`
      );
    } catch (err) {
      get().showToast(getErrorMessage(err, 'Failed to update user'), 'error');
    }
  },

  toggleSuspendUser: async (userId) => {
    try {
      const { user } = await api.patch<{ user: AdminUserRecord }>(
        `/api/admin/users/${userId}/suspend`,
        {}
      );
      set((s) => ({
        adminUsers: s.adminUsers.map((u) =>
          u.id === userId
            ? {
                ...u,
                ...user,
                profileCompletion: user.profileCompletion ?? u.profileCompletion,
              }
            : u
        ),
      }));
      void get().fetchLiveStats();
      get().showToast(`${user.name} is now ${user.status}`);
    } catch (err) {
      get().showToast(getErrorMessage(err, 'Failed to update user'), 'error');
    }
  },

  fetchAdminUserProfile: async (userId) => {
    const { user } = await api.get<{ user: AdminUserProfile }>(
      `/api/admin/users/${encodeURIComponent(userId)}/profile`
    );
    return user;
  },

  updateAdminUserProfile: async (userId, updates) => {
    const { user } = await api.patch<{ user: AdminUserProfile }>(
      `/api/admin/users/${encodeURIComponent(userId)}/profile`,
      updates
    );
    set((s) => ({
      adminUsers: s.adminUsers.map((adminUser) =>
        adminUser.id === userId
          ? {
              ...adminUser,
              name: user.name,
              city: user.city,
              companyName: user.companyName ?? adminUser.companyName,
              companyWebsite: user.companyWebsite ?? adminUser.companyWebsite,
              ...(user.profileCompletion !== undefined
                ? { profileCompletion: user.profileCompletion }
                : {}),
            }
          : adminUser
      ),
      recruiterApprovals: s.recruiterApprovals.map((item) =>
        item.id === userId
          ? {
              ...item,
              name: user.name,
              companyName: user.companyName ?? item.companyName,
              companyWebsite: user.companyWebsite ?? item.companyWebsite,
              ...(user.profileCompletion !== undefined
                ? { profileCompletion: user.profileCompletion }
                : {}),
            }
          : item
      ),
    }));
    get().showToast(`${user.name}'s profile updated`);
    return user;
  },

  deleteAdminUser: async (userId) => {
    try {
      const res = await api.delete<{
        deleted: boolean;
        id: string;
        deletedJobsCount?: number;
      }>(`/api/admin/users/${userId}`);
      set((s) => {
        const removedJobIds = new Set(
          [...s.adminJobs, ...s.jobs]
            .filter((j) => j.recruiterId === userId)
            .map((j) => j.id)
        );
        return {
          adminUsers: s.adminUsers.filter((u) => u.id !== userId),
          adminJobs: s.adminJobs.filter((j) => j.recruiterId !== userId),
          jobs: s.jobs.filter((j) => j.recruiterId !== userId),
          savedJobIds: s.savedJobIds.filter((id) => !removedJobIds.has(id)),
          savedJobs: s.savedJobs.filter((j) => !removedJobIds.has(j.id)),
          applications: s.applications.filter(
            (a) => !removedJobIds.has(a.jobId)
          ),
          compareJobIds: s.compareJobIds.filter((id) => !removedJobIds.has(id)),
          drawerJobId:
            s.drawerJobId !== null && removedJobIds.has(s.drawerJobId)
              ? null
              : s.drawerJobId,
        };
      });
      void get().fetchLiveStats();
      get().showToast(
        res.deletedJobsCount
          ? `User and ${res.deletedJobsCount} posted job(s) removed`
          : 'User removed'
      );
    } catch (err) {
      get().showToast(getErrorMessage(err, 'Failed to delete user'), 'error');
    }
  },

  updateReportStatus: async (reportId, status) => {
    try {
      const { report } = await api.patch<{ report: ReportItem }>(
        `/api/admin/reports/${reportId}/status`,
        { status }
      );
      set((s) => ({
        reports: s.reports.map((r) => (r.id === reportId ? report : r)),
      }));
      get().showToast(`Report marked as ${status}`);
    } catch (err) {
      get().showToast(getErrorMessage(err, 'Failed to update report'), 'error');
    }
  },

  replyToReport: async (reportId, message) => {
    try {
      await api.post<{ sent: boolean }>(
        `/api/admin/reports/${reportId}/reply`,
        { message }
      );
      get().showToast('Reply sent to the reporter.');
      return true;
    } catch (err) {
      get().showToast(getErrorMessage(err, 'Failed to send reply'), 'error');
      return false;
    }
  },

  deleteReport: async (reportId) => {
    try {
      await api.delete<{ deleted: boolean }>(
        `/api/admin/reports/${reportId}`
      );
      set((s) => ({
        reports: s.reports.filter((report) => report.id !== reportId),
      }));
      get().showToast('Report deleted.');
      return true;
    } catch (err) {
      get().showToast(getErrorMessage(err, 'Failed to delete report'), 'error');
      return false;
    }
  },

  saveAdBanner: async (banner) => {
    try {
      if (banner.id) {
        const { ad } = await api.patch<{ ad: AdBanner }>(
          `/api/admin/ads/${banner.id}`,
          banner
        );
        set((s) => ({
          adBanners: s.adBanners.map((b) => (b.id === banner.id ? ad : b)),
        }));
        get().showToast('Ad banner updated');
      } else {
        const { ad } = await api.post<{ ad: AdBanner }>(
          '/api/admin/ads',
          banner
        );
        set((s) => ({ adBanners: [ad, ...s.adBanners] }));
        get().showToast('New ad banner created');
      }
      return true;
    } catch (err) {
      get().showToast(getErrorMessage(err, 'Failed to save ad banner'), 'error');
      return false;
    }
  },

  toggleAdBanner: async (bannerId) => {
    try {
      const { ad } = await api.patch<{ ad: AdBanner }>(
        `/api/admin/ads/${bannerId}/toggle`,
        {}
      );
      set((s) => ({
        adBanners: s.adBanners.map((b) => (b.id === bannerId ? ad : b)),
      }));
      get().showToast('Ad banner status updated');
    } catch (err) {
      get().showToast(getErrorMessage(err, 'Failed to toggle ad'), 'error');
    }
  },

  deleteAdBanner: async (bannerId) => {
    try {
      await api.delete(`/api/admin/ads/${bannerId}`);
      set((s) => ({
        adBanners: s.adBanners.filter((b) => b.id !== bannerId),
      }));
      get().showToast('Ad banner deleted');
    } catch (err) {
      get().showToast(getErrorMessage(err, 'Failed to delete ad'), 'error');
    }
  },

  updatePlatformSettings: async (updates) => {
    try {
      const { settings } = await api.patch<{ settings: PlatformSettings }>(
        '/api/admin/settings',
        updates
      );
      set({ platformSettings: settings });
      get().showToast('Platform settings saved');
      return true;
    } catch (err) {
      get().showToast(getErrorMessage(err, 'Failed to save settings'), 'error');
      return false;
    }
  },

  openJobDrawer: (jobId) => set({ drawerJobId: jobId }),
  closeJobDrawer: () => set({ drawerJobId: null }),
  openStatsModal: (key) => set({ statsModalKey: key }),
  closeStatsModal: () => set({ statsModalKey: null }),
  setCompareModalOpen: (compareModalOpen) => set({ compareModalOpen }),
  setCommandPaletteOpen: (commandPaletteOpen) => set({ commandPaletteOpen }),
  setPostJobModalOpen: (postJobModalOpen) => {
    if (postJobModalOpen && get().user?.role === 'recruiter') {
      const { user, profile } = get();
      // If recruiter is not verified by Admin yet, open the modal so they see
      // the "Pending Admin Approval" card (with "Back to Profile").
      if (user?.approvalStatus && user.approvalStatus !== 'approved') {
        set({ postJobModalOpen: true });
        return;
      }
      const checks = [
        Boolean(user?.name?.trim()),
        Boolean(profile.currentRole || profile.headline),
        Boolean(profile.summary || profile.bio),
        Boolean(profile.location),
        Boolean(profile.phone),
        profile.skills.length >= 3,
        profile.experience.length >= 1,
        profile.education.length >= 1,
        Boolean(profile.preferredRole || profile.preferredLocations.length),
        Boolean(profile.hasResume || profile.resumes?.length || profile.resumeName),
        Boolean(profile.links.linkedin || profile.links.github || profile.links.portfolio),
      ];
      const pct = Math.round((checks.filter(Boolean).length / checks.length) * 100);
      if (pct < 80) {
        get().showToast(
          `Please complete at least 80% of your profile to post a job (currently ${pct}%).`,
          'error'
        );
        return;
      }
    }
    set({ postJobModalOpen });
  },
  setMobileMenuOpen: (isMobileMenuOpen) =>
    set((s) => ({
      isMobileMenuOpen,
      isNotificationsOpen: isMobileMenuOpen ? false : s.isNotificationsOpen,
    })),
  toggleMobileMenu: () =>
    set((s) => {
      const next = !s.isMobileMenuOpen;
      return {
        isMobileMenuOpen: next,
        isNotificationsOpen: next ? false : s.isNotificationsOpen,
      };
    }),
  setNotificationsOpen: (isNotificationsOpen) =>
    set((s) => ({
      isNotificationsOpen,
      isMobileMenuOpen: isNotificationsOpen ? false : s.isMobileMenuOpen,
    })),
  toggleNotifications: () =>
    set((s) => {
      const next = !s.isNotificationsOpen;
      return {
        isNotificationsOpen: next,
        isMobileMenuOpen: next ? false : s.isMobileMenuOpen,
      };
    }),
  markNotificationRead: (id) => {
    const { seenNotificationIds, user } = get();
    if (seenNotificationIds.includes(id)) return;
    const next = [...seenNotificationIds, id].slice(-100);
    writeSeenNotifications(user?.id, next);
    set({ seenNotificationIds: next });
  },
  markAllNotificationsRead: (ids) => {
    const { seenNotificationIds, user } = get();
    const merged = Array.from(new Set([...seenNotificationIds, ...ids])).slice(-100);
    writeSeenNotifications(user?.id, merged);
    set({ seenNotificationIds: merged });
  },

  showToast: (message, type = 'success') =>
    set({ toast: { id: Date.now(), message, type } }),
  hideToast: () => set({ toast: null }),
}));

// Global 401 handler: clear expired/invalid sessions immediately
setUnauthorizedHandler(() => {
  const { isAuthenticated } = useMileHuntStore.getState();
  if (isAuthenticated) {
    useMileHuntStore.setState(USER_SCOPED_RESET);
    useMileHuntStore
      .getState()
      .showToast('Session expired. Please log in again.', 'error');
  }
});
