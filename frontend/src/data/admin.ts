import type {
  AdBanner,
  AdminUserRecord,
  PlatformSettings,
  ReportItem,
  TransactionItem,
} from '../types';

export const INITIAL_ADMIN_USERS: AdminUserRecord[] = [
  {
    id: 'u1',
    name: 'Aarav Sharma',
    email: 'seeker@milehunt.in',
    role: 'seeker',
    status: 'Active',
    verified: true,
    joinedAt: '12 Dec 2026',
    city: 'Mumbai',
  },
  {
    id: 'u2',
    name: 'Vikram Mehta',
    email: 'recruiter@milehunt.in',
    role: 'recruiter',
    status: 'Active',
    verified: true,
    joinedAt: '14 Dec 2026',
    city: 'Bengaluru',
  },
  {
    id: 'u3',
    name: 'Priya Nair',
    email: 'priya.nair@example.in',
    role: 'seeker',
    status: 'Active',
    verified: true,
    joinedAt: '16 Dec 2026',
    city: 'Bengaluru',
  },
  {
    id: 'u4',
    name: 'Neha Kapoor',
    email: 'neha@kitehire.in',
    role: 'recruiter',
    status: 'Active',
    verified: false,
    joinedAt: '18 Dec 2026',
    city: 'Pune',
  },
  {
    id: 'u5',
    name: 'Rohan Deshmukh',
    email: 'rohan.d@example.in',
    role: 'seeker',
    status: 'Suspended',
    verified: false,
    joinedAt: '19 Dec 2026',
    city: 'Pune',
  },
  {
    id: 'u6',
    name: 'Ananya Verma',
    email: 'ananya@paypulse.in',
    role: 'recruiter',
    status: 'Active',
    verified: true,
    joinedAt: '20 Dec 2026',
    city: 'Hyderabad',
  },
];

export const INITIAL_REPORTS: ReportItem[] = [
  {
    id: 'rep-1',
    targetType: 'Job',
    targetTitle: 'Customer Support & Voice Process (QuickServe BPO)',
    reason: 'Salary range mismatch reported by 2 candidates',
    reportedBy: 'Priya Nair',
    createdAt: '2h ago',
    status: 'Open',
  },
  {
    id: 'rep-2',
    targetType: 'User',
    targetTitle: 'Neha Kapoor (neha@kitehire.in)',
    reason: 'Unverified recruiter posting multiple duplicate listings',
    reportedBy: 'Aarav Sharma',
    createdAt: '5h ago',
    status: 'Reviewing',
  },
  {
    id: 'rep-3',
    targetType: 'Job',
    targetTitle: 'Junior Java / Spring Boot Developer',
    reason: 'Suspicious external WhatsApp redirect link',
    reportedBy: 'Rohan Deshmukh',
    createdAt: '1d ago',
    status: 'Resolved',
  },
];

export const INITIAL_AD_BANNERS: AdBanner[] = [
  {
    id: 'ad-1',
    title: 'KiteStack Cloud Cohort 2026',
    subtitle: 'Hiring React & Node.js Engineers in Mumbai · Fast-track interviews',
    imageUrl: '',
    linkUrl: '/jobs',
    active: true,
  },
  {
    id: 'ad-2',
    title: 'Upgrade to Seeker Pass (₹199)',
    subtitle: 'Priority badge, WhatsApp job alerts & resume spotlight',
    imageUrl: '',
    linkUrl: '/about',
    active: true,
  },
];

export const INITIAL_TRANSACTIONS: TransactionItem[] = [
  {
    id: 'TXN-9041',
    userName: 'Vikram Mehta',
    planName: 'Recruiter Pass (₹499/mo)',
    amount: '₹499',
    date: '21 Dec 2026',
    status: 'Paid',
  },
  {
    id: 'TXN-9040',
    userName: 'Aarav Sharma',
    planName: 'Seeker Pass (₹199/mo)',
    amount: '₹199',
    date: '20 Dec 2026',
    status: 'Paid',
  },
  {
    id: 'TXN-9039',
    userName: 'Ananya Verma',
    planName: 'Recruiter Pass (₹499/mo)',
    amount: '₹499',
    date: '19 Dec 2026',
    status: 'Paid',
  },
  {
    id: 'TXN-9038',
    userName: 'Priya Nair',
    planName: 'Seeker Pass (₹199/mo)',
    amount: '₹199',
    date: '18 Dec 2026',
    status: 'Refunded',
  },
];

export const INITIAL_PLATFORM_SETTINGS: PlatformSettings = {
  autoApproveJobs: true,
  maintenanceMode: false,
  announcementBanner: '',
};
