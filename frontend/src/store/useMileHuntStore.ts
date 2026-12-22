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
    if (parsed && parsed.id && parsed.email && parsed.role) {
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
    return JSON.parse(raw) as StoredUserRecord[];
  } catch {
    return [];
  }
}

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

  jobs: JOBS_DATA.map((j) => ({
    ...j,
    moderationStatus: j.moderationStatus ?? 'Live',
    featured: j.featured ?? false,
  })),
  savedJobIds: [...INITIAL_SAVED_JOB_IDS],
  applications: [...INITIAL_APPLICATIONS],
  shortlistedCandidateIds: [...INITIAL_SHORTLISTED_CANDIDATE_IDS],
  compareJobIds: [],

  adminUsers: initialAdmin.adminUsers,
  reports: initialAdmin.reports,
  adBanners: initialAdmin.adBanners,
  transactions: initialAdmin.transactions,
  platformSettings: initialAdmin.platformSettings,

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

    if (matched && matched.password !== password) {
      throw new Error('Incorrect password. Please try again.');
    }

    let authUser: AuthUser;
    if (matched) {
      authUser = {
        id: matched.id,
        name: matched.name,
        email: matched.email,
        role: matched.role,
      };
    } else if (normalizedEmail === 'admin@milehunt.in') {
      authUser = {
        id: 'demo-admin',
        name: 'MileHunt Admin',
        email: normalizedEmail,
        role: 'admin',
      };
    } else if (normalizedEmail === 'recruiter@milehunt.in') {
      authUser = {
        id: 'demo-recruiter',
        name: 'Vikram Mehta',
        email: normalizedEmail,
        role: 'recruiter',
      };
    } else if (normalizedEmail === 'seeker@milehunt.in') {
      authUser = {
        id: 'demo-seeker',
        name: 'Aarav Sharma',
        email: normalizedEmail,
        role: 'seeker',
      };
    } else {
      const inferredRole: AppMode = normalizedEmail.includes('recruiter')
        ? 'recruiter'
        : 'seeker';
      const rawName = normalizedEmail.split('@')[0].replace(/[._-]+/g, ' ');
      const formattedName = rawName
        .split(' ')
        .filter(Boolean)
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(' ');
      authUser = {
        id: `usr-${Date.now()}`,
        name: formattedName || 'MileHunt Member',
        email: normalizedEmail,
        role: inferredRole,
      };
    }

    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(authUser));
    set({
      user: authUser,
      isAuthenticated: true,
      mode: authUser.role === 'recruiter' ? 'recruiter' : 'seeker',
    });
    get().showToast(`Welcome back, ${authUser.name}!`);
    return authUser;
  },

  register: async ({ name, email, password, role }) => {
    await delay(650);
    const normalizedEmail = email.trim().toLowerCase();
    const existing = readRegisteredUsers();
    if (existing.some((u) => u.email.toLowerCase() === normalizedEmail)) {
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

    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(authUser));
    set({
      user: authUser,
      isAuthenticated: true,
      mode: authUser.role === 'recruiter' ? 'recruiter' : 'seeker',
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
    });
    get().showToast('You have been logged out.');
  },

  resetPassword: async (email) => {
    await delay(600);
    get().showToast(`Password reset link sent to ${email.trim()}`);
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

    set((s) => ({
      applications: [newApp, ...s.applications],
      appsBadgePopKey: s.appsBadgePopKey + 1,
    }));

    launchConfetti(coords?.x, coords?.y);
    showToast(`Applied to ${job.title} at ${job.company}!`);
  },

  withdrawApplication: (jobId) => {
    set((s) => ({
      applications: s.applications.filter((a) => a.jobId !== jobId),
    }));
    get().showToast('Application withdrawn');
  },

  toggleSaveJob: (jobId) => {
    const { jobs, savedJobIds, showToast } = get();
    const job = jobs.find((j) => j.id === jobId);
    if (!job) return;

    const exists = savedJobIds.includes(jobId);
    if (exists) {
      set({ savedJobIds: savedJobIds.filter((id) => id !== jobId) });
      showToast(`Removed ${job.title} from saved jobs`);
    } else {
      set({ savedJobIds: [...savedJobIds, jobId] });
      showToast(`Saved ${job.title} for later!`);
    }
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
    const { shortlistedCandidateIds, showToast } = get();
    const exists = shortlistedCandidateIds.includes(candidateId);
    if (exists) {
      set({
        shortlistedCandidateIds: shortlistedCandidateIds.filter(
          (id) => id !== candidateId
        ),
      });
      showToast(`Removed ${candidateName} from shortlist`);
    } else {
      set({
        shortlistedCandidateIds: [...shortlistedCandidateIds, candidateId],
      });
      showToast(`${candidateName} shortlisted!`);
    }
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

    set((s) => ({
      jobs: [newJob, ...s.jobs],
      postJobModalOpen: false,
    }));
    get().showToast(
      autoApprove
        ? `Published "${newJob.title}" live to the Seeker feed!`
        : `Submitted "${newJob.title}" for Admin approval.`
    );
  },

  moderateJob: (jobId, status) => {
    set((s) => ({
      jobs: s.jobs.map((j) =>
        j.id === jobId ? { ...j, moderationStatus: status } : j
      ),
    }));
    get().showToast(`Job status updated to ${status}`);
  },

  toggleFeatureJob: (jobId) => {
    const job = get().jobs.find((j) => j.id === jobId);
    if (!job) return;
    const nextFeatured = !job.featured;
    set((s) => ({
      jobs: s.jobs.map((j) =>
        j.id === jobId ? { ...j, featured: nextFeatured } : j
      ),
    }));
    get().showToast(
      nextFeatured ? 'Job pinned as Featured' : 'Removed Featured pin'
    );
  },

  deleteJob: (jobId) => {
    set((s) => ({
      jobs: s.jobs.filter((j) => j.id !== jobId),
      savedJobIds: s.savedJobIds.filter((id) => id !== jobId),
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
