export type UserRole = 'seeker' | 'recruiter' | 'admin' | 'employee';
export type AdminPermission =
  | 'overview'
  | 'recruiter_approvals'
  | 'job_moderation'
  | 'users'
  | 'social_users'
  | 'reports'
  | 'sent_emails'
  | 'ads_manager'
  | 'plans_revenue'
  | 'audit_log'
  | 'settings'
  | 'employees';
export type RecruiterApprovalStatus =
  | 'pending_email'
  | 'pending_approval'
  | 'approved'
  | 'rejected'
  | 'suspended';
export type AppMode = 'seeker' | 'recruiter';
export type SortOption = 'newest' | 'salary-desc';
export type WorkMode = 'Remote' | 'Hybrid' | 'On-site';
export type JobModerationStatus = 'Pending' | 'Live' | 'Paused' | 'Rejected';

export type AppRoute =
  | 'home'
  | 'jobs'
  | 'saved'
  | 'applications'
  | 'recruiter'
  | 'admin'
  | 'login'
  | 'register'
  | 'forgot-password'
  | 'profile'
  | 'about'
  | 'contact'
  | 'privacy'
  | 'terms'
  | 'refund'
  | 'not-found';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  permissions?: AdminPermission[];
  isActive?: boolean;
  verified?: boolean;
  avatarUrl?: string | null;
  approvalStatus?: RecruiterApprovalStatus;
  companyName?: string;
  companyWebsite?: string;
  emailVerified?: boolean;
  rejectionReason?: string;
  requestedAt?: string | null;
  approvedAt?: string | null;
}

export interface ExperienceItem {
  id: string;
  role: string;
  company: string;
  duration: string;
  summary: string;
}

export interface EducationItem {
  id: string;
  degree: string;
  institution: string;
  year: string;
}

export interface RecruiterStats {
  resumeDownloads: number;
  profileBookmarked: number;
  profileShortlisted: number;
  profileViewed?: number;
}

export interface RecruiterActivityItem {
  id: string;
  type: 'view' | 'resume' | 'bookmark' | 'shortlist';
  title: string;
  subtitle: string;
  date: string;
  occurredAt?: string;
}

export interface ResumeItem {
  id: string;
  displayName: string;
  fileSize: string;
  createdAt: string;
  downloadUrl: string;
}

export interface UserProfile {
  name: string;
  verified?: boolean;
  headline: string;
  bio: string;
  location: string;
  phone: string;
  currentRole: string;
  currentCompany: string;
  companyName?: string;
  companyWebsite?: string;
  companyLegalName?: string;
  companyLogoUrl?: string;
  companyIndustry?: string;
  companySize?: string;
  companyType?: string;
  companyAddress?: string;
  companyState?: string;
  companyPinCode?: string;
  companyAbout?: string;
  summary: string;
  preferredLocations: string[];
  preferredRole: string;
  preferredSalary: string;
  preferredShift: string;
  jobType: string;
  employmentType: string;
  totalExperience: string;
  currentSalary: string;
  noticePeriod: string;
  recruiterStats?: RecruiterStats;
  recruiterActivity?: RecruiterActivityItem[];
  skills: string[];
  experience: ExperienceItem[];
  education: EducationItem[];
  resumeName: string;
  resumeSize: string;
  hasResume?: boolean;
  resumes?: ResumeItem[];
  photoUrl: string;
  avatarUrl?: string | null;
  openToWork?: boolean;
  links: {
    github: string;
    linkedin: string;
    portfolio: string;
  };
}

export interface Job {
  id: number;
  title: string;
  company: string;
  companyLogoUrl?: string | null;
  monogram: string;
  location: string;
  workMode: WorkMode;
  salary: string;
  salaryNegotiable?: boolean;
  minSalary: number;
  maxSalary: number;
  experience: string;
  match: number;
  category?: string;
  skills: string[];
  postedAgo: string;
  createdAt?: string;
  hiringGroup: string;
  description: string;
  moderationStatus?: JobModerationStatus;
  featured?: boolean;
  recruiterId?: string | null;
  applicantsCount?: number;
  hiredCount?: number;
  slug?: string | null;
  hrEmail?: string | null;
}

export interface JobPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ApplicationItem {
  id?: string;
  jobId: number;
  status: string;
  stepIndex: number;
  appliedDate: string;
  note: string;
  interviewAt?: string | null;
  interviewUrl?: string | null;
  interviewNote?: string | null;
  job?: Job;
}

export interface RecruiterApplicant {
  id: string;
  jobId: number;
  userId: string;
  status: string;
  stepIndex: number;
  appliedDate: string;
  note: string;
  interviewAt?: string | null;
  interviewUrl?: string | null;
  interviewNote?: string | null;
  applicant: {
    id: string;
    name: string;
    email: string;
    city: string;
    verified: boolean;
    headline: string;
    currentRole?: string;
    currentCompany?: string;
    summary?: string;
    location: string;
    totalExperience?: string;
    noticePeriod?: string;
    preferredRole?: string;
    preferredLocations?: string[];
    skills: string[];
    openToWork: boolean;
    resumeName: string;
    resumeSize: string;
    hasResume: boolean;
    resumeUrl: string;
  };
}

export interface AdminAuditLogItem {
  id: string;
  adminId: string;
  adminEmail: string;
  action: string;
  targetType: string;
  targetId: string;
  details: string;
  createdAt: string;
}

export interface Candidate {
  id: string;
  name: string;
  email: string;
  role: string;
  city: string;
  verified: boolean;
  priority: boolean;
  skills: string[];
}

export type PlanCode = 'free' | 'seeker_pass' | 'recruiter_pass';

export interface PlanDefinition {
  code: PlanCode;
  name: string;
  priceInr: number;
  amountPaise: number;
  interval: string;
  role: 'all' | 'seeker' | 'recruiter';
  description: string;
  benefits: string[];
}

export interface OAuthProvidersStatus {
  google: boolean;
  linkedin: boolean;
}

export interface AdminUserRecord {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  status: 'Active' | 'Suspended';
  verified: boolean;
  emailVerified?: boolean;
  approvalStatus?: RecruiterApprovalStatus;
  companyName?: string;
  companyWebsite?: string;
  rejectionReason?: string;
  requestedAt?: string | null;
  approvedAt?: string | null;
  joinedAt: string;
  city: string;
  profileCompletion?: number;
}

export interface AdminUserProfile extends AdminUserRecord {
  avatarUrl: string | null;
  resumes?: ResumeItem[];
  profile: Pick<
    UserProfile,
    | 'headline'
    | 'bio'
    | 'location'
    | 'phone'
    | 'currentRole'
    | 'currentCompany'
    | 'companyName'
    | 'companyWebsite'
    | 'companyLegalName'
    | 'companyLogoUrl'
    | 'companyIndustry'
    | 'companySize'
    | 'companyType'
    | 'companyAddress'
    | 'companyState'
    | 'companyPinCode'
    | 'companyAbout'
    | 'summary'
    | 'preferredLocations'
    | 'preferredRole'
    | 'preferredSalary'
    | 'preferredShift'
    | 'jobType'
    | 'employmentType'
    | 'totalExperience'
    | 'currentSalary'
    | 'noticePeriod'
    | 'skills'
    | 'openToWork'
  > & {
    linkedinUrl?: string;
  };
}

export type AdminUserProfileUpdate = Partial<
  Pick<
    AdminUserProfile['profile'],
    | 'headline'
    | 'bio'
    | 'location'
    | 'phone'
    | 'currentRole'
    | 'currentCompany'
    | 'companyName'
    | 'companyWebsite'
    | 'companyLegalName'
    | 'companyLogoUrl'
    | 'companyIndustry'
    | 'companySize'
    | 'companyType'
    | 'companyAddress'
    | 'companyState'
    | 'companyPinCode'
    | 'companyAbout'
    | 'linkedinUrl'
    | 'summary'
    | 'preferredLocations'
    | 'preferredRole'
    | 'preferredSalary'
    | 'preferredShift'
    | 'jobType'
    | 'employmentType'
    | 'totalExperience'
    | 'currentSalary'
    | 'noticePeriod'
    | 'skills'
    | 'openToWork'
  >
> & { name?: string };

export interface RecruiterApprovalItem {
  id: string;
  name: string;
  email: string;
  companyName: string;
  companyWebsite: string;
  emailVerified: boolean;
  verified: boolean;
  status: 'Active' | 'Suspended';
  approvalStatus: RecruiterApprovalStatus;
  rejectionReason: string;
  requestedAt: string | null;
  approvedAt: string | null;
  profileCompletion?: number;
  joinedAt: string;
  createdAt: string;
}

export interface EmailLogItem {
  id: string;
  to: string;
  subject: string;
  template: string;
  status: 'sent' | 'failed' | string;
  error: string;
  bodyHtml: string;
  bodyText: string;
  createdAt: string;
}

export type ReportStatus = 'Open' | 'Reviewing' | 'Resolved' | 'Dismissed';

export interface ReportItem {
  id: string;
  targetType: 'Job' | 'User' | 'Bug';
  targetTitle: string;
  reason: string;
  reportedBy: string;
  createdAt: string;
  status: ReportStatus;
}

export interface AdBanner {
  id: string;
  title: string;
  subtitle: string;
  imageUrl: string;
  linkUrl: string;
  active: boolean;
}

export interface TransactionItem {
  id: string;
  userName: string;
  planName: string;
  amount: string;
  date: string;
  status: 'Paid' | 'Pending' | 'Refunded';
}

export interface PlatformSettings {
  autoApproveJobs: boolean;
  maintenanceMode: boolean;
  announcementBanner: string;
}

export type StatsModalKey =
  | 'profile-registered'
  | 'live-profiles'
  | 'hired'
  | 'post-feed'
  | 'visitors';

export interface StatsPopupEntry {
  userId?: string;
  primary: string;
  secondary: string;
  badge: string;
}

export interface StatsPopupData {
  title: string;
  subtitle: string;
  items: StatsPopupEntry[];
}

export interface LivePlatformCounts {
  profilesRegistered: number;
  liveProfiles: number;
  candidatesHired: number;
  livePosts: number;
  totalVisitors: number;
}

export interface LivePlatformStats {
  counts: LivePlatformCounts;
  popups: Record<StatsModalKey, StatsPopupData>;
  ticker: string[];
}

export interface ToastMessage {
  id: number;
  message: string;
  type: 'success' | 'error';
}

export type ConnectionRelationStatus =
  | 'none'
  | 'pending_sent'
  | 'pending_received'
  | 'accepted'
  | 'rejected';

export interface ChatPerson {
  id: string;
  name: string;
  role: UserRole;
  city: string;
  headline: string;
  photoUrl: string;
  avatarUrl?: string | null;
  verified: boolean;
  isSelf: boolean;
  isLiveProfile: boolean;
  isOnline: boolean;
  unreadCount: number;
  lastMessage: string | null;
  lastMessageFromMe: boolean;
  lastMessageAt: string | null;
  connectionStatus?: ConnectionRelationStatus;
  connectionId?: string | null;
  connectionsCount?: number;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  recipientId: string;
  body: string;
  readAt: string | null;
  createdAt: string;
  sender?: {
    id: string;
    name: string;
    role: UserRole;
    avatarUrl: string | null;
  };
}

export interface ConnectionPostAlert {
  id: string;
  jobId: number;
  authorId: string;
  authorName: string;
  authorRole: UserRole;
  title: string;
  company: string;
  location: string;
  workMode: WorkMode;
  salary: string;
  postedAgo: string;
  createdAt: string;
}

export interface ChatPeopleResponse {
  liveCount: number;
  totalUnread: number;
  pendingIncomingCount?: number;
  people: ChatPerson[];
  connectionAlerts?: ConnectionPostAlert[];
}

export interface ChatConversationResponse {
  peer: {
    id: string;
    name: string;
    role: UserRole;
    city: string;
    headline: string;
    photoUrl: string;
    avatarUrl?: string | null;
    verified: boolean;
    isOnline: boolean;
    connectionStatus?: ConnectionRelationStatus;
    connectionId?: string | null;
    connectionsCount?: number;
  };
  messages: ChatMessage[];
}

export interface MemberPublicConnection {
  id: string;
  name: string;
  role: UserRole;
  city: string;
  headline: string;
  photoUrl: string;
  avatarUrl?: string | null;
  verified: boolean;
  isOnline: boolean;
}

export interface MemberPublicProfile {
  id: string;
  name: string;
  role: UserRole;
  city: string;
  verified: boolean;
  isSelf: boolean;
  isOnline: boolean;
  joinedAt: string;
  companyName: string;
  companyWebsite?: string;
  companyLegalName?: string;
  companyLogoUrl?: string;
  companyIndustry?: string;
  companySize?: string;
  companyType?: string;
  companyAddress?: string;
  companyState?: string;
  companyPinCode?: string;
  companyAbout?: string;
  headline: string;
  currentRole: string;
  currentCompany: string;
  summary: string;
  bio: string;
  totalExperience: string;
  currentSalary: string;
  noticePeriod: string;
  preferredLocations: string[];
  preferredRole: string;
  preferredSalary: string;
  preferredShift: string;
  jobType: string;
  employmentType: string;
  resumes: ResumeItem[];
  skills: string[];
  experience: Array<{
    id?: string;
    role?: string;
    company?: string;
    duration?: string;
    summary?: string;
  }>;
  education: Array<{
    id?: string;
    degree?: string;
    institution?: string;
    year?: string;
  }>;
  photoUrl: string;
  avatarUrl?: string | null;
  openToWork: boolean;
  links: {
    github: string;
    linkedin: string;
    portfolio: string;
  };
  connectionStatus: ConnectionRelationStatus;
  connectionId: string | null;
  connectionsCount: number;
  connections: MemberPublicConnection[];
}
