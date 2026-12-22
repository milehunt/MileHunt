import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { PrismaClient, WorkMode } from '@prisma/client';

const prisma = new PrismaClient();

const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || 'admin@milehunt.in')
  .trim()
  .toLowerCase();
const SEED_DEMO_PASSWORD = process.env.SEED_DEMO_PASSWORD || 'Demo@1234';

const JOBS_SEED = [
  {
    id: 1,
    title: 'Software Engineer (React & Node.js)',
    company: 'KiteStack Technologies',
    monogram: 'KS',
    location: 'Mumbai',
    workMode: WorkMode.Hybrid,
    salary: '₹8–14 LPA',
    minSalary: 8,
    maxSalary: 14,
    experience: '0–2 yrs',
    match: 96,
    skills: ['React', 'JavaScript', 'Node.js', 'Tailwind CSS'],
    postedAgo: '2h ago',
    hiringGroup: 'Mumbai Developers Direct',
    description:
      'Build fast, responsive web applications for high-growth Indian SaaS clients. Work directly with the founding engineering team on React frontends and Node.js APIs (3 days Lower Parel, 2 days remote).',
  },
  {
    id: 2,
    title: 'Full Stack Web Developer',
    company: 'PayPulse Commerce',
    monogram: 'PP',
    location: 'Remote (India)',
    workMode: WorkMode.Remote,
    salary: '₹6–12 LPA',
    minSalary: 6,
    maxSalary: 12,
    experience: '0–2 yrs',
    match: 94,
    skills: ['React', 'Express', 'SQL', 'UPI APIs'],
    postedAgo: '4h ago',
    hiringGroup: 'Remote India Hiring',
    description:
      'Work from anywhere in India on merchant checkout dashboards and UPI/Razorpay payment integrations. Ideal for developers who enjoy owning features end-to-end.',
  },
  {
    id: 3,
    title: 'Junior Java / Spring Boot Developer',
    company: 'FinEdge Core Systems',
    monogram: 'FE',
    location: 'Mumbai',
    workMode: WorkMode.Remote,
    salary: '₹5–9 LPA',
    minSalary: 5,
    maxSalary: 9,
    experience: '0–1 yr',
    match: 88,
    skills: ['Java', 'Spring Boot', 'REST APIs', 'SQL'],
    postedAgo: '6h ago',
    hiringGroup: 'Verified WhatsApp Tech Group',
    description:
      'Great entry-level opportunity for freshers and 2025/2026 graduates. Assist senior backend engineers in building microservices and maintaining REST APIs for banking partners.',
  },
  {
    id: 4,
    title: 'Frontend Developer (React)',
    company: 'NammaCloud Labs',
    monogram: 'NC',
    location: 'Bengaluru',
    workMode: WorkMode.Hybrid,
    salary: '₹7–13 LPA',
    minSalary: 7,
    maxSalary: 13,
    experience: '1–3 yrs',
    match: 95,
    skills: ['React', 'TypeScript', 'Tailwind CSS', 'Git'],
    postedAgo: '1d ago',
    hiringGroup: 'Bengaluru React Circle',
    description:
      'Join our Indiranagar product studio to craft accessible, component-driven interfaces in React and TypeScript. Collaborate closely with product designers to ship weekly releases.',
  },
  {
    id: 5,
    title: 'Data Analyst',
    company: 'BazaarMetrics Analytics',
    monogram: 'BM',
    location: 'Mumbai',
    workMode: WorkMode.Hybrid,
    salary: '₹5–10 LPA',
    minSalary: 5,
    maxSalary: 10,
    experience: '0–2 yrs',
    match: 91,
    skills: ['SQL', 'Power BI', 'Excel', 'Python'],
    postedAgo: '3h ago',
    hiringGroup: 'Verified Data & BI Group',
    description:
      'Turn daily retail and e-commerce order data into actionable dashboards for leadership. Write SQL queries, automate weekly Excel/Python reports, and build Power BI visuals.',
  },
  {
    id: 6,
    title: 'Associate Product Manager',
    company: 'SwiftCart Logistics',
    monogram: 'SC',
    location: 'Bengaluru',
    workMode: WorkMode.Hybrid,
    salary: '₹12–20 LPA',
    minSalary: 12,
    maxSalary: 20,
    experience: '1–3 yrs',
    match: 89,
    skills: ['Product Strategy', 'SQL', 'A/B Testing', 'Roadmaps'],
    postedAgo: '5h ago',
    hiringGroup: 'Product Leaders India',
    description:
      'Own the rider onboarding and delivery tracking experience for 50,000+ daily orders. Run A/B experiments, analyze funnel drop-offs in SQL, and ship roadmap milestones.',
  },
  {
    id: 7,
    title: 'Product Manager (Fintech)',
    company: 'RupeeFlow Payments',
    monogram: 'RF',
    location: 'Mumbai',
    workMode: WorkMode.OnSite,
    salary: '₹15–25 LPA',
    minSalary: 15,
    maxSalary: 25,
    experience: '3–5 yrs',
    match: 90,
    skills: ['Payments', 'SQL', 'User Research', 'Agile'],
    postedAgo: '1d ago',
    hiringGroup: 'Mumbai Fintech Founders',
    description:
      'Lead UPI credit and merchant settlement product lines in BKC, Mumbai. Conduct user research with SMB owners, define PRDs, and drive sprint execution.',
  },
  {
    id: 8,
    title: 'Product Manager (B2B SaaS)',
    company: 'WorkGrid Workflows',
    monogram: 'WG',
    location: 'Remote (India)',
    workMode: WorkMode.Remote,
    salary: '₹18–30 LPA',
    minSalary: 18,
    maxSalary: 30,
    experience: '3–6 yrs',
    match: 92,
    skills: ['SaaS', 'GTM', 'Analytics', 'SQL'],
    postedAgo: '2d ago',
    hiringGroup: 'Verified SaaS Hiring',
    description:
      'Shape the next-generation workflow automation suite for global mid-market teams. Collaborate with GTM, customer success, and engineering to prioritize high-impact features.',
  },
  {
    id: 9,
    title: 'Customer Support & Voice Process',
    company: 'QuickServe BPO Solutions',
    monogram: 'QS',
    location: 'Mumbai',
    workMode: WorkMode.OnSite,
    salary: '₹3.5–5.5 LPA',
    minSalary: 3.5,
    maxSalary: 5.5,
    experience: '0–1 yr',
    match: 85,
    category: 'Voice / BPO',
    skills: ['Voice Support', 'English & Hindi', 'CRM'],
    postedAgo: '3h ago',
    hiringGroup: 'Mumbai Voice / BPO Direct',
    description:
      'Handle inbound customer queries for a leading e-commerce brand in Andheri East, Mumbai. Good communication skills in English and Hindi required; 5-day working week.',
  },
];

const CANDIDATES_SEED = [
  {
    id: 'c1',
    name: 'Aarav Kulkarni',
    role: 'Full Stack Developer · React & Node.js',
    city: 'Mumbai',
    exp: '2 yrs',
    ctc: '₹8–12 LPA',
    notice: 'Immediate Joiner',
    skills: ['React', 'Node.js', 'Tailwind CSS', 'PostgreSQL'],
  },
  {
    id: 'c2',
    name: 'Priya Nair',
    role: 'Frontend Engineer · React & TypeScript',
    city: 'Bengaluru',
    exp: '3 yrs',
    ctc: '₹12–16 LPA',
    notice: '15 Days',
    skills: ['React', 'TypeScript', 'Next.js', 'Vitest'],
  },
  {
    id: 'c3',
    name: 'Rohan Deshmukh',
    role: 'Data Analyst · SQL & Power BI',
    city: 'Pune',
    exp: '1 yr',
    ctc: '₹5–8 LPA',
    notice: 'Immediate Joiner',
    skills: ['SQL', 'Power BI', 'Python', 'Excel'],
  },
  {
    id: 'c4',
    name: 'Sneha Iyer',
    role: 'Product Manager · B2B SaaS',
    city: 'Hyderabad',
    exp: '4 yrs',
    ctc: '₹18–26 LPA',
    notice: '30 Days',
    skills: ['Product Strategy', 'SQL', 'A/B Testing', 'Roadmaps'],
  },
];

async function main() {
  const adminPassword = process.env.ADMIN_PASSWORD;
  if (!adminPassword || adminPassword.length < 8) {
    throw new Error(
      'ADMIN_PASSWORD must be set in .env (at least 8 characters) to seed the admin account.'
    );
  }

  const adminPasswordHash = await bcrypt.hash(adminPassword, 12);
  const passwordHash = await bcrypt.hash(SEED_DEMO_PASSWORD, 12);

  // 1. Users (Admin from .env + Demo accounts + Admin user records from frontend/src/data/admin.ts)
  const adminUser = await prisma.user.upsert({
    where: { email: ADMIN_EMAIL },
    update: {
      passwordHash: adminPasswordHash,
      role: 'admin',
      status: 'Active',
      verified: true,
    },
    create: {
      id: 'demo-admin',
      name: 'MileHunt Admin',
      email: ADMIN_EMAIL,
      passwordHash: adminPasswordHash,
      role: 'admin',
      status: 'Active',
      verified: true,
      city: 'Mumbai',
      joinedAt: '10 Dec 2026',
    },
  });

  const demoRecruiter = await prisma.user.upsert({
    where: { email: 'recruiter@milehunt.in' },
    update: {},
    create: {
      id: 'u2',
      name: 'Vikram Mehta',
      email: 'recruiter@milehunt.in',
      passwordHash,
      role: 'recruiter',
      status: 'Active',
      verified: true,
      city: 'Bengaluru',
      joinedAt: '14 Dec 2026',
    },
  });

  const demoSeeker = await prisma.user.upsert({
    where: { email: 'seeker@milehunt.in' },
    update: {},
    create: {
      id: 'u1',
      name: 'Aarav Sharma',
      email: 'seeker@milehunt.in',
      passwordHash,
      role: 'seeker',
      status: 'Active',
      verified: true,
      city: 'Mumbai',
      joinedAt: '12 Dec 2026',
    },
  });

  const extraUsers = [
    {
      id: 'u3',
      name: 'Priya Nair',
      email: 'priya.nair@example.in',
      role: 'seeker' as const,
      status: 'Active' as const,
      verified: true,
      joinedAt: '16 Dec 2026',
      city: 'Bengaluru',
    },
    {
      id: 'u4',
      name: 'Neha Kapoor',
      email: 'neha@kitehire.in',
      role: 'recruiter' as const,
      status: 'Active' as const,
      verified: false,
      joinedAt: '18 Dec 2026',
      city: 'Pune',
    },
    {
      id: 'u5',
      name: 'Rohan Deshmukh',
      email: 'rohan.d@example.in',
      role: 'seeker' as const,
      status: 'Suspended' as const,
      verified: false,
      joinedAt: '19 Dec 2026',
      city: 'Pune',
    },
    {
      id: 'u6',
      name: 'Ananya Verma',
      email: 'ananya@paypulse.in',
      role: 'recruiter' as const,
      status: 'Active' as const,
      verified: true,
      joinedAt: '20 Dec 2026',
      city: 'Hyderabad',
    },
  ];

  for (const u of extraUsers) {
    await prisma.user.upsert({
      where: { email: u.email },
      update: {},
      create: {
        ...u,
        passwordHash,
      },
    });
  }

  // 2. Demo Seeker Profile
  await prisma.userProfile.upsert({
    where: { userId: demoSeeker.id },
    update: {},
    create: {
      userId: demoSeeker.id,
      headline: 'Full Stack Developer · React, Node.js & TypeScript',
      bio: 'Product-minded full stack developer with 2+ years building responsive B2B SaaS dashboards and UPI checkout experiences for Indian startups.',
      location: 'Mumbai, Maharashtra',
      phone: '+91 98765 43210',
      skills: [
        'React',
        'JavaScript',
        'Node.js',
        'Tailwind CSS',
        'SQL',
        'Git',
        'TypeScript',
      ],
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
      githubUrl: 'https://github.com/aaravsharma',
      linkedinUrl: 'https://linkedin.com/in/aaravsharma',
      portfolioUrl: 'https://aaravsharma.dev',
      openToWork: true,
    },
  });

  // 3. Jobs
  for (const job of JOBS_SEED) {
    await prisma.job.upsert({
      where: { id: job.id },
      update: {},
      create: {
        ...job,
        recruiterId: demoRecruiter.id,
        moderationStatus: 'Live',
        featured: false,
      },
    });
  }

  // Ensure Postgres sequence for Job.id is synced past seeded IDs
  await prisma.$executeRawUnsafe(
    `SELECT setval(pg_get_serial_sequence('"Job"', 'id'), COALESCE((SELECT MAX(id) FROM "Job"), 1), true);`
  );

  // 4. Initial Saved Jobs for demo seeker
  for (const jobId of [1, 4]) {
    await prisma.savedJob.upsert({
      where: {
        userId_jobId: {
          userId: demoSeeker.id,
          jobId,
        },
      },
      update: {},
      create: {
        userId: demoSeeker.id,
        jobId,
      },
    });
  }

  // 5. Initial Applications for demo seeker
  const initialApps = [
    {
      jobId: 6,
      status: 'Interview Scheduled',
      stepIndex: 3,
      appliedDate: '20 Dec 2026',
      note: 'Interview link shared on WhatsApp',
    },
    {
      jobId: 5,
      status: 'Shortlisted',
      stepIndex: 2,
      appliedDate: '19 Dec 2026',
      note: 'Shortlisted by Verified Data & BI Group',
    },
    {
      jobId: 4,
      status: 'Under Review',
      stepIndex: 1,
      appliedDate: '18 Dec 2026',
      note: 'Resume viewed by engineering team',
    },
  ];

  for (const app of initialApps) {
    await prisma.application.upsert({
      where: {
        userId_jobId: {
          userId: demoSeeker.id,
          jobId: app.jobId,
        },
      },
      update: {},
      create: {
        userId: demoSeeker.id,
        ...app,
      },
    });
  }

  // 6. Candidates & Initial Recruiter Shortlist
  for (const c of CANDIDATES_SEED) {
    await prisma.candidate.upsert({
      where: { id: c.id },
      update: {},
      create: c,
    });
  }

  await prisma.recruiterShortlist.upsert({
    where: {
      recruiterId_candidateId: {
        recruiterId: demoRecruiter.id,
        candidateId: 'c1',
      },
    },
    update: {},
    create: {
      recruiterId: demoRecruiter.id,
      candidateId: 'c1',
    },
  });

  // 7. Reports
  const reportsSeed = [
    {
      id: 'rep-1',
      targetType: 'Job' as const,
      targetTitle: 'Customer Support & Voice Process (QuickServe BPO)',
      reason: 'Salary range mismatch reported by 2 candidates',
      reportedBy: 'Priya Nair',
      createdAt: '2h ago',
      status: 'Open' as const,
    },
    {
      id: 'rep-2',
      targetType: 'User' as const,
      targetTitle: 'Neha Kapoor (neha@kitehire.in)',
      reason: 'Unverified recruiter posting multiple duplicate listings',
      reportedBy: 'Aarav Sharma',
      createdAt: '5h ago',
      status: 'Reviewing' as const,
    },
    {
      id: 'rep-3',
      targetType: 'Job' as const,
      targetTitle: 'Junior Java / Spring Boot Developer',
      reason: 'Suspicious external WhatsApp redirect link',
      reportedBy: 'Rohan Deshmukh',
      createdAt: '1d ago',
      status: 'Resolved' as const,
    },
  ];

  for (const rep of reportsSeed) {
    await prisma.report.upsert({
      where: { id: rep.id },
      update: {},
      create: rep,
    });
  }

  // 8. Ad Banners
  const adsSeed = [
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

  for (const ad of adsSeed) {
    await prisma.adBanner.upsert({
      where: { id: ad.id },
      update: {},
      create: ad,
    });
  }

  // 9. Transactions
  const txnsSeed = [
    {
      id: 'TXN-9041',
      userName: 'Vikram Mehta',
      planName: 'Recruiter Pass (₹499/mo)',
      amount: '₹499',
      date: '21 Dec 2026',
      status: 'Paid' as const,
    },
    {
      id: 'TXN-9040',
      userName: 'Aarav Sharma',
      planName: 'Seeker Pass (₹199/mo)',
      amount: '₹199',
      date: '20 Dec 2026',
      status: 'Paid' as const,
    },
    {
      id: 'TXN-9039',
      userName: 'Ananya Verma',
      planName: 'Recruiter Pass (₹499/mo)',
      amount: '₹499',
      date: '19 Dec 2026',
      status: 'Paid' as const,
    },
    {
      id: 'TXN-9038',
      userName: 'Priya Nair',
      planName: 'Seeker Pass (₹199/mo)',
      amount: '₹199',
      date: '18 Dec 2026',
      status: 'Refunded' as const,
    },
  ];

  for (const txn of txnsSeed) {
    await prisma.transaction.upsert({
      where: { id: txn.id },
      update: {},
      create: txn,
    });
  }

  // 10. Platform Settings
  await prisma.platformSetting.upsert({
    where: { id: 1 },
    update: {},
    create: {
      id: 1,
      autoApproveJobs: true,
      maintenanceMode: false,
      announcementBanner: '',
    },
  });

  console.log(
    `Seeded MileHunt database (admin: ${adminUser.email}, recruiter: ${demoRecruiter.email}, seeker: ${demoSeeker.email})`
  );
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
