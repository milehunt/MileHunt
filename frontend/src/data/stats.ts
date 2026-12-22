import type { StatsModalKey, StatsPopupData } from '../types';

export const LIVE_TICKER_ITEMS: string[] = [
  'Aarav applied to KiteStack Technologies · 1m ago',
  'Priya shortlisted at PayPulse Commerce · 3m ago',
  'New Remote role posted in Mumbai Tech Group · 5m ago',
  'Rohan received interview invite from BazaarMetrics · 8m ago',
  'WorkGrid Workflows opened 2 new B2B SaaS roles · 11m ago',
];

export const STATS_POPUP_DATA: Record<StatsModalKey, StatsPopupData> = {
  'profile-registered': {
    title: 'Recently Registered Profiles',
    subtitle: 'Latest job seekers who joined MileHunt verified groups',
    items: [
      { primary: 'Aarav Kulkarni', secondary: 'Full Stack Developer · Mumbai', badge: 'Today' },
      { primary: 'Priya Nair', secondary: 'React & TypeScript · Bengaluru', badge: 'Today' },
      { primary: 'Rohan Deshmukh', secondary: 'Data Analyst · Pune', badge: '1d ago' },
      { primary: 'Neha Joshi', secondary: 'BI Analyst (Fresher) · Mumbai', badge: '1d ago' },
    ],
  },
  'live-profiles': {
    title: 'Active Profiles Right Now',
    subtitle: 'Candidates currently online and open to immediate interviews',
    items: [
      { primary: 'Vikram Mehta', secondary: 'Java / Spring Boot · Remote', badge: 'Online' },
      { primary: 'Ananya Verma', secondary: 'UI/UX Designer · Bengaluru', badge: 'Online' },
      { primary: 'Siddharth Rao', secondary: 'QA Automation · Remote', badge: 'Online' },
      { primary: 'Karthik Reddy', secondary: 'Backend Node.js · Hyderabad', badge: 'Online' },
    ],
  },
  hired: {
    title: 'Recent Hires via MileHunt',
    subtitle: 'Candidates placed through verified hiring groups',
    items: [
      { primary: 'Meera Krishnan → PayPulse', secondary: 'Full Stack Developer · ₹11 LPA', badge: 'Hired' },
      { primary: 'Aditya Joshi → BazaarMetrics', secondary: 'Data Analyst · ₹8 LPA', badge: 'Hired' },
      { primary: 'Tanvi Shah → SwiftCart', secondary: 'Associate PM · ₹16 LPA', badge: 'Hired' },
      { primary: 'Karan Malhotra → KiteStack', secondary: 'Frontend Engineer · ₹10 LPA', badge: 'Hired' },
    ],
  },
  'post-feed': {
    title: 'Latest Live Hiring Posts',
    subtitle: 'Verified openings added to the feed today',
    items: [
      { primary: 'Software Engineer (React & Node.js)', secondary: 'KiteStack Technologies · Mumbai', badge: '2h ago' },
      { primary: 'Customer Support & Voice Process', secondary: 'QuickServe BPO · Mumbai', badge: '3h ago' },
      { primary: 'Full Stack Web Developer', secondary: 'PayPulse Commerce · Remote', badge: '4h ago' },
      { primary: 'Associate Product Manager', secondary: 'SwiftCart Logistics · Bengaluru', badge: '5h ago' },
    ],
  },
};
