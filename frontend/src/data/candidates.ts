import type { Candidate } from '../types';

export const USER_SKILLS: string[] = [
  'React',
  'JavaScript',
  'Node.js',
  'Tailwind CSS',
  'SQL',
  'Git',
  'TypeScript',
];

export const CANDIDATES_DATA: Candidate[] = [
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

export const INITIAL_SHORTLISTED_CANDIDATE_IDS: string[] = ['c1'];
