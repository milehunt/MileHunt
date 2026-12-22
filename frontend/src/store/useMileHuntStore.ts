import { create } from 'zustand';
import {
  JOBS_DATA,
  INITIAL_SAVED_JOB_IDS,
  INITIAL_APPLICATIONS,
} from '../data/jobs';
import {
  INITIAL_SHORTLISTED_CANDIDATE_IDS,
  USER_SKILLS,
} from '../data/candidates';
import {
  INITIAL_AD_BANNERS,
  INITIAL_ADMIN_USERS,
  INITIAL_PLATFORM_SETTINGS,
  INITIAL_REPORTS,
  INITIAL_TRANSACTIONS,
} from '../data/admin';
import type {
  AdBanner,
  AdminUserRecord,
  AppMode,
  ApplicationItem,
  AuthUser,
  Job,
  JobModerationStatus,
  LivePlatformStats,
  PlatformSettings,
  ReportItem,
  ReportStatus,
  SortOption,
  StatsModalKey,
  ToastMessage,
  TransactionItem,
  UserProfile,
} from '../types';
import { launchConfetti } from '../utils/confetti';

const AUTH_STORAGE_KEY = 'milehunt_auth_user';
const REGISTERED_USERS_KEY = 'milehunt_registered_users';
const PROFILE_STORAGE_KEY = 'milehunt_user_profile';
const ADMIN_STORAGE_KEY = 'milehunt_admin_state';
const JOBS_STORAGE_KEY = 'milehunt_jobs';
const SAVED_JOBS_STORAGE_KEY = 'milehunt_saved_jobs_by_user';
const APPLICATIONS_STORAGE_KEY = 'milehunt_applications_by_user';
const SHORTLISTS_STORAGE_KEY = 'milehunt_shortlists_by_recruiter';

interface StoredAdminState {
  adminUsers: AdminUserRecord[];
  reports: ReportItem[];
  adBanners: AdBanner[];
  transactions: TransactionItem[];
  platformSettings: PlatformSettings;
}

function readStoredAdminState(): StoredAdminState {
  const defaults: StoredAdminState = {
    adminUsers: INITIAL_ADMIN_USERS,
    reports: INITIAL_REPORTS,
    adBanners: INITIAL_AD_BANNERS,
    transactions: INITIAL_TRANSACTIONS,
    platformSettings: INITIAL_PLATFORM_SETTINGS,
  };
  try {
    const raw = localStorage.getItem(ADMIN_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<StoredAdminState>;
    return {
      adminUsers: parsed.adminUsers ?? defaults.adminUsers,
      reports: parsed.reports ?? defaults.reports,
      adBanners: parsed.adBanners ?? defaults.adBanners,
      transactions: parsed.transactions ?? defaults.transactions,
      platformSettings: {
        ...defaults.platformSettings,
        ...(parsed.platformSettings ?? {}),
      },
    };
  } catch {
    return defaults;
  }
}

function saveAdminState(state: StoredAdminState) {
  localStorage.setItem(ADMIN_STORAGE_KEY, JSON.stringify(state));
}

const DEFAULT_PROFILE: UserProfile = {
  name: 'Aarav Sharma',
  headline: 'Full Stack Developer · React, Node.js & TypeScript',
  bio: 'Product-minded full stack developer with 2+ years building responsive B2B SaaS dashboards and UPI checkout experiences for Indian startups.',
  location: 'Mumbai, Maharashtra',
  phone: '+91 98765 43210',
  skills: [...USER_SKILLS],
  experience: [
    {
      id: 'exp-1',
      role: 'Software Engineer',
      company: 'KiteStack Technologies',
      duration: '2024 – Present',
      summary:
        'Built React + TypeScript client portals and Node.js REST APIs serving 40,000+ monthly active users.',
    },
  ],
  education: [
    {
      id: 'edu-1',
      degree: 'B.Tech in Computer Engineering',
      institution: 'VJTI Mumbai',
      year: '2024',
    },
  ],
  resumeName: 'Aarav_Sharma_Resume_2026.pdf',
  resumeSize: '420 KB',
  photoUrl: '',
  links: {
    github: 'https://github.com/aaravsharma',
    linkedin: 'https://linkedin.com/in/aaravsharma',
    portfolio: 'https://aaravsharma.dev',
  },
};

function readStoredProfile(): UserProfile {
  try {
    const raw = localStorage.getItem(PROFILE_STORAGE_KEY);
    if (!raw) return DEFAULT_PROFILE;
    const parsed = JSON.parse(raw) as Partial<UserProfile>;
    return {
      ...DEFAULT_PROFILE,
      ...parsed,
      links: {
        ...DEFAULT_PROFILE.links,
        ...(parsed.links ?? {}),
      },
    };
  } catch {
    return DEFAULT_PROFILE;
  }
}

interface StoredUserRecord extends AuthUser {
  password: string;
}

function readStoredAuthUser(): AuthUser | null {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AuthUser;
    if (
      parsed &&
      typeof parsed === 'object' &&
      typeof parsed.id === 'string' &&
      typeof parsed.email === 'string' &&
      typeof parsed.role === 'string'
    ) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

function readRegisteredUsers(): StoredUserRecord[] {
  try {
    const raw = localStorage.getItem(REGISTERED_USERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (u): u is StoredUserRecord =>
        Boolean(
          u &&
            typeof u === 'object' &&
            typeof u.id === 'string' &&
            typeof u.email === 'string' &&
            typeof u.password === 'string' &&
            typeof u.role === 'string'
        )
    );
  } catch {
    return [];
  }
}

function getDefaultJobs(): Job[] {
  return JOBS_DATA.map((j) => ({
    ...j,
    moderationStatus: j.moderationStatus ?? 'Live',
    featured: j.featured ?? false,
  }));
}

function readStoredJobs(): Job[] {
  const defaults = getDefaultJobs();
  try {
    const raw = localStorage.getItem(JOBS_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return defaults;
    const valid = parsed.filter(
      (j): j is Job =>
        Boolean(
          j &&
            typeof j === 'object' &&
            typeof j.id === 'number' &&
            typeof j.title === 'string' &&
            typeof j.company === 'string'
        )
    );
    if (valid.length === 0 && parsed.length > 0) {
      return defaults;
    }
    return valid.map((j) => ({
      ...j,
      moderationStatus: j.moderationStatus ?? 'Live',
      featured: j.featured ?? false,
    }));
  } catch {
    return defaults;
  }
}

function saveJobs(jobs: Job[]) {
  try {
    localStorage.setItem(JOBS_STORAGE_KEY, JSON.stringify(jobs));
  } catch {
    // Ignore storage quota errors
  }
}

function readUserMap<T>(storageKey: string): Record<string, T> {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {};
    }
    return parsed as Record<string, T>;
  } catch {
    return {};
  }
}

function writeUserMap<T>(storageKey: string, map: Record<string, T>) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}

function readSavedJobsForUser(user: AuthUser | null): number[] {
  if (!user) return [];
  const map = readUserMap<unknown>(SAVED_JOBS_STORAGE_KEY);
  if (Object.prototype.hasOwnProperty.call(map, user.id)) {
    const entry = map[user.id];
    if (Array.isArray(entry)) {
      return entry.filter((id): id is number => typeof id === 'number');
    }
  }
  return user.id === 'demo-seeker' ? [...INITIAL_SAVED_JOB_IDS] : [];
}

function saveSavedJobsForUser(userId: string, savedJobIds: number[]) {
  const map = readUserMap<number[]>(SAVED_JOBS_STORAGE_KEY);
  map[userId] = savedJobIds;
  writeUserMap(SAVED_JOBS_STORAGE_KEY, map);
}

function readApplicationsForUser(user: AuthUser | null): ApplicationItem[] {
  if (!user) return [];
  const map = readUserMap<unknown>(APPLICATIONS_STORAGE_KEY);
  if (Object.prototype.hasOwnProperty.call(map, user.id)) {
    const entry = map[user.id];
    if (Array.isArray(entry)) {
      return entry.filter(
        (a): a is ApplicationItem =>
          Boolean(
            a &&
              typeof a === 'object' &&
              typeof (a as ApplicationItem).jobId === 'number' &&
              typeof (a as ApplicationItem).status === 'string'
          )
      );
    }
  }
  return user.id === 'demo-seeker' ? [...INITIAL_APPLICATIONS] : [];
}

function saveApplicationsForUser(
  userId: string,
  applications: ApplicationItem[]
) {
  const map = readUserMap<ApplicationItem[]>(APPLICATIONS_STORAGE_KEY);
  map[userId] = applications;
  writeUserMap(APPLICATIONS_STORAGE_KEY, map);
}

function readShortlistForRecruiter(user: AuthUser | null): string[] {
  if (!user) return [];
  const map = readUserMap<unknown>(SHORTLISTS_STORAGE_KEY);
  if (Object.prototype.hasOwnProperty.call(map, user.id)) {
    const entry = map[user.id];
    if (Array.isArray(entry)) {
      return entry.filter((id): id is string => typeof id === 'string');
    }
  }
  return user.id === 'demo-recruiter'
    ? [...INITIAL_SHORTLISTED_CANDIDATE_IDS]
    : [];
}

function saveShortlistForRecruiter(
  userId: string,
  shortlistedCandidateIds: string[]
) {
  const map = readUserMap<string[]>(SHORTLISTS_STORAGE_KEY);
  map[userId] = shortlistedCandidateIds;
  writeUserMap(SHORTLISTS_STORAGE_KEY, map);
}

const DEMO_PASSWORD = 'Demo@1234';
const DEMO_ACCOUNTS: Record<string, AuthUser> = {
  'admin@milehunt.in': {
    id: 'demo-admin',
    name: 'MileHunt Admin',
    email: 'admin@milehunt.in',
    role: 'admin',
  },
  'recruiter@milehunt.in': {
    id: 'demo-recruiter',
    name: 'Vikram Mehta',
    email: 'recruiter@milehunt.in',
    role: 'recruiter',
  },
  'seeker@milehunt.in': {
    id: 'demo-seeker',
    name: 'Aarav Sharma',
    email: 'seeker@milehunt.in',
    role: 'seeker',
  },
};

function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

interface PostJobPayload {
  title: string;
  company: string;
  location: string;
  minSalary: number;
  maxSalary: number;
  workMode: Job['workMode'];
  skills: string;
  description: string;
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
}

interface MileHuntState {
  mode: AppMode;
  user: AuthUser | null;
  isAuthenticated: boolean;
  profile: UserProfile;

  keyword: string;
  location: string;
  activeFilter: string;
  sortBy: SortOption;
  savedOnly: boolean;
  openToWork: boolean;

  jobs: Job[];
  savedJobIds: number[];
  applications: ApplicationItem[];
  shortlistedCandidateIds: string[];
  compareJobIds: number[];

  adminUsers: AdminUserRecord[];
  reports: ReportItem[];
  adBanners: AdBanner[];
  transactions: TransactionItem[];
  platformSettings: PlatformSettings;

  liveStats: LivePlatformStats | null;
  liveStatsLoading: boolean;
  liveStatsError: string | null;

  drawerJobId: number | null;
  statsModalKey: StatsModalKey | null;
  plansModalOpen: boolean;
  compareModalOpen: boolean;
  commandPaletteOpen: boolean;
  postJobModalOpen: boolean;

  appsBadgePopKey: number;
  toast: ToastMessage | null;

  setMode: (mode: AppMode) => void;
  login: (payload: LoginPayload) => Promise<AuthUser>;
  register: (payload: RegisterPayload) => Promise<AuthUser>;
  socialAuth: (
    provider: 'google' | 'linkedin',
    role?: AppMode
  ) => Promise<AuthUser>;
  logout: () => void;
  resetPassword: (email: string) => Promise<void>;
  updateProfile: (updates: Partial<UserProfile>) => void;

  setKeyword: (keyword: string) => void;
  setLocation: (location: string) => void;
  setActiveFilter: (filter: string) => void;
  setSortBy: (sort: SortOption) => void;
  toggleSavedOnly: () => void;
  resetFeedFilters: () => void;
  toggleOpenToWork: () => void;

  applyToJob: (jobId: number, coords?: { x: number; y: number }) => void;
  withdrawApplication: (jobId: number) => void;
  toggleSaveJob: (jobId: number) => void;

  toggleCompareJob: (jobId: number) => void;
  clearCompare: () => void;

  toggleShortlistCandidate: (candidateId: string, candidateName: string) => void;
  postNewJob: (payload: PostJobPayload) => void;

  moderateJob: (jobId: number, status: JobModerationStatus) => void;
  toggleFeatureJob: (jobId: number) => void;
  deleteJob: (jobId: number) => void;
  toggleVerifyUser: (userId: string) => void;
  toggleSuspendUser: (userId: string) => void;
  deleteAdminUser: (userId: string) => void;
  updateReportStatus: (reportId: string, status: ReportStatus) => void;
  saveAdBanner: (banner: Omit<AdBanner, 'id'> & { id?: string }) => void;
  toggleAdBanner: (bannerId: string) => void;
  deleteAdBanner: (bannerId: string) => void;
  updatePlatformSettings: (updates: Partial<PlatformSettings>) => void;

  fetchLiveStats: () => Promise<void>;
  getLiveStats: () => LivePlatformStats;

  openJobDrawer: (jobId: number) => void;
  closeJobDrawer: () => void;
  openStatsModal: (key: StatsModalKey) => void;
  closeStatsModal: () => void;
  setPlansModalOpen: (open: boolean) => void;
  setCompareModalOpen: (open: boolean) => void;
  setCommandPaletteOpen: (open: boolean) => void;
  setPostJobModalOpen: (open: boolean) => void;

  showToast: (message: string, type?: 'success' | 'error') => void;
  hideToast: () => void;
}

const initialUser = readStoredAuthUser();
const initialProfile = readStoredProfile();
const initialAdmin = readStoredAdminState();
const initialJobs = readStoredJobs();
const initialSavedJobIds = readSavedJobsForUser(initialUser);
const initialApplications = readApplicationsForUser(initialUser);
const initialShortlist = readShortlistForRecruiter(initialUser);

export const useMileHuntStore = create<MileHuntState>((set, get) => ({
  mode: initialUser?.role === 'recruiter' ? 'recruiter' : 'seeker',
  user: initialUser,
  isAuthenticated: Boolean(initialUser),
  profile: initialProfile,

  keyword: '',
  location: '',
  activeFilter: 'All',
  sortBy: 'newest',
  savedOnly: false,
  openToWork: true,

  jobs: initialJobs,
  savedJobIds: initialSavedJobIds,
  applications: initialApplications,
  shortlistedCandidateIds: initialShortlist,
  compareJobIds: [],

  adminUsers: initialAdmin.adminUsers,
  reports: initialAdmin.reports,
  adBanners: initialAdmin.adBanners,
  transactions: initialAdmin.transactions,
  platformSettings: initialAdmin.platformSettings,

  liveStats: null,
  liveStatsLoading: false,
  liveStatsError: null,

  drawerJobId: null,
  statsModalKey: null,
  plansModalOpen: false,
  compareModalOpen: false,
  commandPaletteOpen: false,
  postJobModalOpen: false,

  appsBadgePopKey: 0,
  toast: null,

  setMode: (mode) => set({ mode }),

  login: async ({ email, password }) => {
    await delay(550);
    const normalizedEmail = email.trim().toLowerCase();
    const registered = readRegisteredUsers();
    const matched = registered.find(
      (u) => u.email.toLowerCase() === normalizedEmail
    );

    let authUser: AuthUser;
    if (matched) {
      if (matched.password !== password) {
        throw new Error('Incorrect password. Please try again.');
      }
      authUser = {
        id: matched.id,
        name: matched.name,
        email: matched.email,
        role: matched.role,
      };
    } else if (Object.prototype.hasOwnProperty.call(DEMO_ACCOUNTS, normalizedEmail)) {
      if (password !== DEMO_PASSWORD) {
        throw new Error(
          'Incorrect password. Demo accounts use password "Demo@1234".'
        );
      }
      authUser = DEMO_ACCOUNTS[normalizedEmail];
    } else {
      throw new Error(
        'No account found with this email. Please register first or use a demo account.'
      );
    }

    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(authUser));
    set({
      user: authUser,
      isAuthenticated: true,
      mode: authUser.role === 'recruiter' ? 'recruiter' : 'seeker',
      savedJobIds: readSavedJobsForUser(authUser),
      applications: readApplicationsForUser(authUser),
      shortlistedCandidateIds: readShortlistForRecruiter(authUser),
    });
    get().showToast(`Welcome back, ${authUser.name}!`);
    return authUser;
  },

  register: async ({ name, email, password, role }) => {
    await delay(650);
    const normalizedEmail = email.trim().toLowerCase();
    const existing = readRegisteredUsers();
    if (
      Object.prototype.hasOwnProperty.call(DEMO_ACCOUNTS, normalizedEmail) ||
      existing.some((u) => u.email.toLowerCase() === normalizedEmail)
    ) {
      throw new Error('An account with this email already exists.');
    }

    const newRecord: StoredUserRecord = {
      id: `usr-${Date.now()}`,
      name: name.trim(),
      email: normalizedEmail,
      role,
      password,
    };

    localStorage.setItem(
      REGISTERED_USERS_KEY,
      JSON.stringify([...existing, newRecord])
    );

    const authUser: AuthUser = {
      id: newRecord.id,
      name: newRecord.name,
      email: newRecord.email,
      role: newRecord.role,
    };

    const newAdminRecord: AdminUserRecord = {
      id: newRecord.id,
      name: newRecord.name,
      email: newRecord.email,
      role,
      status: 'Active',
      verified: false,
      joinedAt: new Date().toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      }),
      city: 'India',
    };
    const currentAdminUsers = get().adminUsers;
    const nextAdminUsers = currentAdminUsers.some(
      (u) => u.email.toLowerCase() === normalizedEmail
    )
      ? currentAdminUsers
      : [newAdminRecord, ...currentAdminUsers];

    saveAdminState({
      adminUsers: nextAdminUsers,
      reports: get().reports,
      adBanners: get().adBanners,
      transactions: get().transactions,
      platformSettings: get().platformSettings,
    });

    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(authUser));
    set({
      user: authUser,
      isAuthenticated: true,
      mode: authUser.role === 'recruiter' ? 'recruiter' : 'seeker',
      adminUsers: nextAdminUsers,
      savedJobIds: readSavedJobsForUser(authUser),
      applications: readApplicationsForUser(authUser),
      shortlistedCandidateIds: readShortlistForRecruiter(authUser),
    });
    get().showToast(`Account created! Welcome to MileHunt, ${authUser.name}.`);
    return authUser;
  },

  socialAuth: async (provider, role = 'seeker') => {
    await delay(500);
    const providerLabel = provider === 'google' ? 'Google' : 'LinkedIn';
    const authUser: AuthUser = {
      id: `social-${provider}-${Date.now()}`,
      name: role === 'recruiter' ? 'Neha Kapoor' : 'Aarav Sharma',
      email:
        role === 'recruiter'
          ? `recruiter.${provider}@milehunt.in`
          : `aarav.${provider}@milehunt.in`,
      role,
    };
    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(authUser));
    set({
      user: authUser,
      isAuthenticated: true,
      mode: authUser.role === 'recruiter' ? 'recruiter' : 'seeker',
      savedJobIds: readSavedJobsForUser(authUser),
      applications: readApplicationsForUser(authUser),
      shortlistedCandidateIds: readShortlistForRecruiter(authUser),
    });
    get().showToast(`Signed in with ${providerLabel} (Demo)`);
    return authUser;
  },

  logout: () => {
    localStorage.removeItem(AUTH_STORAGE_KEY);
    set({
      user: null,
      isAuthenticated: false,
      mode: 'seeker',
      savedJobIds: [],
      applications: [],
      shortlistedCandidateIds: [],
    });
    get().showToast('You have been logged out.');
  },

  resetPassword: async (email) => {
    await delay(600);
    get().showToast(`Demo: reset preview for ${email.trim()} (no email sent)`);
  },

  updateProfile: (updates) => {
    const current = get().profile;
    const nextProfile: UserProfile = {
      ...current,
      ...updates,
      links: {
        ...current.links,
        ...(updates.links ?? {}),
      },
    };
    localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(nextProfile));

    const currentUser = get().user;
    if (currentUser && updates.name && updates.name.trim()) {
      const updatedUser: AuthUser = {
        ...currentUser,
        name: updates.name.trim(),
      };
      localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(updatedUser));
      set({ profile: nextProfile, user: updatedUser });
    } else {
      set({ profile: nextProfile });
    }

    get().showToast('Profile updated successfully!');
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

  toggleOpenToWork: () => {
    const next = !get().openToWork;
    set({ openToWork: next });
    get().showToast(next ? 'Status set to Open to Work' : 'Job alerts paused');
  },

  applyToJob: (jobId, coords) => {
    const { jobs, applications, showToast } = get();
    const job = jobs.find((j) => j.id === jobId);
    if (!job) return;

    if (applications.some((a) => a.jobId === jobId)) {
      showToast(`Already applied to ${job.title} at ${job.company}`);
      return;
    }

    const newApp: ApplicationItem = {
      jobId: job.id,
      status: 'Applied',
      stepIndex: 0,
      appliedDate: 'Just now',
      note: `Application sent to ${job.hiringGroup}`,
    };

    const nextApps = [newApp, ...applications];
    if (get().user) {
      saveApplicationsForUser(get().user!.id, nextApps);
    }

    set((s) => ({
      applications: nextApps,
      appsBadgePopKey: s.appsBadgePopKey + 1,
    }));

    launchConfetti(coords?.x, coords?.y);
    showToast(`Applied to ${job.title} at ${job.company}!`);
  },

  withdrawApplication: (jobId) => {
    const nextApps = get().applications.filter((a) => a.jobId !== jobId);
    if (get().user) {
      saveApplicationsForUser(get().user!.id, nextApps);
    }
    set({ applications: nextApps });
    get().showToast('Application withdrawn');
  },

  toggleSaveJob: (jobId) => {
    const { jobs, savedJobIds, showToast, user } = get();
    const job = jobs.find((j) => j.id === jobId);
    if (!job) return;

    const exists = savedJobIds.includes(jobId);
    const nextSaved = exists
      ? savedJobIds.filter((id) => id !== jobId)
      : [...savedJobIds, jobId];

    if (user) {
      saveSavedJobsForUser(user.id, nextSaved);
    }
    set({ savedJobIds: nextSaved });
    showToast(
      exists
        ? `Removed ${job.title} from saved jobs`
        : `Saved ${job.title} for later!`
    );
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

  toggleShortlistCandidate: (candidateId, candidateName) => {
    const { shortlistedCandidateIds, showToast, user } = get();
    const exists = shortlistedCandidateIds.includes(candidateId);
    const nextShortlist = exists
      ? shortlistedCandidateIds.filter((id) => id !== candidateId)
      : [...shortlistedCandidateIds, candidateId];

    if (user) {
      saveShortlistForRecruiter(user.id, nextShortlist);
    }
    set({ shortlistedCandidateIds: nextShortlist });
    showToast(
      exists
        ? `Removed ${candidateName} from shortlist`
        : `${candidateName} shortlisted!`
    );
  },

  postNewJob: (payload) => {
    const company = payload.company.trim();
    const minS = Number(payload.minSalary) || 8;
    const maxS = Math.max(minS + 2, Number(payload.maxSalary) || 14);
    const skills = payload.skills
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const autoApprove = get().platformSettings.autoApproveJobs;
    const newJob: Job = {
      id: Date.now(),
      title: payload.title.trim(),
      company,
      monogram: company.slice(0, 2).toUpperCase(),
      location: payload.location.trim(),
      workMode: payload.workMode,
      salary: `₹${minS}–${maxS} LPA`,
      minSalary: minS,
      maxSalary: maxS,
      experience: '1–3 yrs',
      match: 95,
      skills: skills.length ? skills : ['React', 'JavaScript'],
      postedAgo: 'Just now',
      hiringGroup: 'Recruiter Direct Post',
      description: payload.description.trim(),
      moderationStatus: autoApprove ? 'Live' : 'Pending',
      featured: false,
    };

    const nextJobs = [newJob, ...get().jobs];
    saveJobs(nextJobs);
    set({
      jobs: nextJobs,
      postJobModalOpen: false,
    });
    get().showToast(
      autoApprove
        ? `Published "${newJob.title}" live to the Seeker feed!`
        : `Submitted "${newJob.title}" for Admin approval.`
    );
  },

  moderateJob: (jobId, status) => {
    const nextJobs = get().jobs.map((j) =>
      j.id === jobId ? { ...j, moderationStatus: status } : j
    );
    saveJobs(nextJobs);
    set({ jobs: nextJobs });
    get().showToast(`Job status updated to ${status}`);
  },

  toggleFeatureJob: (jobId) => {
    const job = get().jobs.find((j) => j.id === jobId);
    if (!job) return;
    const nextFeatured = !job.featured;
    const nextJobs = get().jobs.map((j) =>
      j.id === jobId ? { ...j, featured: nextFeatured } : j
    );
    saveJobs(nextJobs);
    set({ jobs: nextJobs });
    get().showToast(
      nextFeatured ? 'Job pinned as Featured' : 'Removed Featured pin'
    );
  },

  deleteJob: (jobId) => {
    const nextJobs = get().jobs.filter((j) => j.id !== jobId);
    const nextSaved = get().savedJobIds.filter((id) => id !== jobId);
    saveJobs(nextJobs);
    if (get().user) {
      saveSavedJobsForUser(get().user!.id, nextSaved);
    }
    set((s) => ({
      jobs: nextJobs,
      savedJobIds: nextSaved,
      compareJobIds: s.compareJobIds.filter((id) => id !== jobId),
    }));
    get().showToast('Job deleted from platform');
  },

  toggleVerifyUser: (userId) => {
    const nextUsers = get().adminUsers.map((u) =>
      u.id === userId ? { ...u, verified: !u.verified } : u
    );
    set({ adminUsers: nextUsers });
    saveAdminState({
      adminUsers: nextUsers,
      reports: get().reports,
      adBanners: get().adBanners,
      transactions: get().transactions,
      platformSettings: get().platformSettings,
    });
    const target = nextUsers.find((u) => u.id === userId);
    get().showToast(
      target?.verified ? `${target.name} verified` : `${target?.name} unverified`
    );
  },

  toggleSuspendUser: (userId) => {
    const nextUsers: AdminUserRecord[] = get().adminUsers.map((u) =>
      u.id === userId
        ? { ...u, status: u.status === 'Active' ? 'Suspended' : 'Active' }
        : u
    );
    set({ adminUsers: nextUsers });
    saveAdminState({
      adminUsers: nextUsers,
      reports: get().reports,
      adBanners: get().adBanners,
      transactions: get().transactions,
      platformSettings: get().platformSettings,
    });
    const target = nextUsers.find((u) => u.id === userId);
    get().showToast(`${target?.name} is now ${target?.status}`);
  },

  deleteAdminUser: (userId) => {
    const nextUsers = get().adminUsers.filter((u) => u.id !== userId);
    set({ adminUsers: nextUsers });
    saveAdminState({
      adminUsers: nextUsers,
      reports: get().reports,
      adBanners: get().adBanners,
      transactions: get().transactions,
      platformSettings: get().platformSettings,
    });
    get().showToast('User removed');
  },

  updateReportStatus: (reportId, status) => {
    const nextReports = get().reports.map((r) =>
      r.id === reportId ? { ...r, status } : r
    );
    set({ reports: nextReports });
    saveAdminState({
      adminUsers: get().adminUsers,
      reports: nextReports,
      adBanners: get().adBanners,
      transactions: get().transactions,
      platformSettings: get().platformSettings,
    });
    get().showToast(`Report marked as ${status}`);
  },

  saveAdBanner: (banner) => {
    const current = get().adBanners;
    const nextBanners: AdBanner[] = banner.id
      ? current.map((b) =>
          b.id === banner.id ? { ...b, ...banner, id: banner.id } : b
        )
      : [
          ...current,
          {
            id: `ad-${Date.now()}`,
            title: banner.title,
            subtitle: banner.subtitle,
            imageUrl: banner.imageUrl,
            linkUrl: banner.linkUrl,
            active: banner.active,
          },
        ];
    set({ adBanners: nextBanners });
    saveAdminState({
      adminUsers: get().adminUsers,
      reports: get().reports,
      adBanners: nextBanners,
      transactions: get().transactions,
      platformSettings: get().platformSettings,
    });
    get().showToast(banner.id ? 'Ad banner updated' : 'New ad banner created');
  },

  toggleAdBanner: (bannerId) => {
    const nextBanners = get().adBanners.map((b) =>
      b.id === bannerId ? { ...b, active: !b.active } : b
    );
    set({ adBanners: nextBanners });
    saveAdminState({
      adminUsers: get().adminUsers,
      reports: get().reports,
      adBanners: nextBanners,
      transactions: get().transactions,
      platformSettings: get().platformSettings,
    });
    get().showToast('Ad banner status updated');
  },

  deleteAdBanner: (bannerId) => {
    const nextBanners = get().adBanners.filter((b) => b.id !== bannerId);
    set({ adBanners: nextBanners });
    saveAdminState({
      adminUsers: get().adminUsers,
      reports: get().reports,
      adBanners: nextBanners,
      transactions: get().transactions,
      platformSettings: get().platformSettings,
    });
    get().showToast('Ad banner deleted');
  },

  updatePlatformSettings: (updates) => {
    const nextSettings = {
      ...get().platformSettings,
      ...updates,
    };
    set({ platformSettings: nextSettings });
    saveAdminState({
      adminUsers: get().adminUsers,
      reports: get().reports,
      adBanners: get().adBanners,
      transactions: get().transactions,
      platformSettings: nextSettings,
    });
    get().showToast('Platform settings saved');
  },

  fetchLiveStats: async () => {
    const apiBase = (
      import.meta.env.VITE_API_URL as string | undefined
    )?.replace(/\/+$/, '');
    if (!apiBase) return;

    set({ liveStatsLoading: true, liveStatsError: null });
    try {
      const res = await fetch(`${apiBase}/api/stats`, {
        credentials: 'include',
      });
      if (!res.ok) {
        throw new Error(`Failed to load live stats (${res.status})`);
      }
      const data = (await res.json()) as LivePlatformStats;
      set({ liveStats: data, liveStatsLoading: false, liveStatsError: null });
    } catch (err) {
      set({
        liveStatsLoading: false,
        liveStatsError:
          err instanceof Error ? err.message : 'Unable to reach stats API',
      });
    }
  },

  getLiveStats: () => {
    const { liveStats, adminUsers, jobs, applications } = get();
    if (liveStats) return liveStats;

    const activeUsers = adminUsers.filter((u) => u.status === 'Active');
    const liveJobs = jobs.filter(
      (j) => (j.moderationStatus ?? 'Live') === 'Live'
    );

    const allAppsMap = readUserMap<unknown>(APPLICATIONS_STORAGE_KEY);
    const seenHires: ApplicationItem[] = [];
    let foundStoredApps = false;
    for (const entry of Object.values(allAppsMap)) {
      if (Array.isArray(entry)) {
        foundStoredApps = true;
        for (const item of entry) {
          if (
            item &&
            typeof item === 'object' &&
            typeof (item as ApplicationItem).jobId === 'number' &&
            typeof (item as ApplicationItem).status === 'string' &&
            (item as ApplicationItem).status.toLowerCase() === 'hired'
          ) {
            seenHires.push(item as ApplicationItem);
          }
        }
      }
    }
    if (!foundStoredApps) {
      for (const app of applications) {
        if (app.status.toLowerCase() === 'hired') {
          seenHires.push(app);
        }
      }
    }

    const hiredItems = seenHires
      .map((app) => {
        const job = jobs.find((j) => j.id === app.jobId);
        if (!job) return null;
        return {
          primary: `${job.title} · ${job.company}`,
          secondary: `${job.location} · ${job.salary}`,
          badge: 'Hired',
        };
      })
      .filter((item): item is NonNullable<typeof item> => Boolean(item));

    const ticker: string[] = [
      ...liveJobs
        .slice(0, 4)
        .map(
          (j) => `${j.title} at ${j.company} (${j.location}) · ${j.postedAgo}`
        ),
      ...hiredItems
        .slice(0, 2)
        .map((h) => `Candidate hired: ${h.primary}`),
    ];

    return {
      counts: {
        profilesRegistered: adminUsers.length,
        liveProfiles: activeUsers.length,
        candidatesHired: hiredItems.length,
        livePosts: liveJobs.length,
      },
      popups: {
        'profile-registered': {
          title: 'Recently Registered Profiles',
          subtitle: 'Actual accounts stored in MileHunt',
          items: adminUsers.slice(0, 6).map((u) => ({
            primary: u.name,
            secondary: `${u.role === 'recruiter' ? 'Recruiter' : 'Job Seeker'} · ${u.city || 'India'}`,
            badge: u.joinedAt,
          })),
        },
        'live-profiles': {
          title: 'Active Profiles',
          subtitle: 'Active member accounts on MileHunt',
          items: activeUsers.slice(0, 6).map((u) => ({
            primary: u.name,
            secondary: `${u.role === 'recruiter' ? 'Recruiter' : 'Job Seeker'} · ${u.city || 'India'}`,
            badge: u.verified ? 'Verified' : 'Active',
          })),
        },
        hired: {
          title: 'Recent Hires via MileHunt',
          subtitle: 'Applications with status Hired',
          items: hiredItems.slice(0, 6),
        },
        'post-feed': {
          title: 'Latest Live Hiring Posts',
          subtitle: 'Live job listings currently open on MileHunt',
          items: liveJobs.slice(0, 6).map((j) => ({
            primary: j.title,
            secondary: `${j.company} · ${j.location}`,
            badge: j.postedAgo,
          })),
        },
      },
      ticker,
    };
  },

  openJobDrawer: (jobId) => set({ drawerJobId: jobId }),
  closeJobDrawer: () => set({ drawerJobId: null }),
  openStatsModal: (key) => set({ statsModalKey: key }),
  closeStatsModal: () => set({ statsModalKey: null }),
  setPlansModalOpen: (plansModalOpen) => set({ plansModalOpen }),
  setCompareModalOpen: (compareModalOpen) => set({ compareModalOpen }),
  setCommandPaletteOpen: (commandPaletteOpen) => set({ commandPaletteOpen }),
  setPostJobModalOpen: (postJobModalOpen) => set({ postJobModalOpen }),

  showToast: (message, type = 'success') =>
    set({ toast: { id: Date.now(), message, type } }),
  hideToast: () => set({ toast: null }),
}));
