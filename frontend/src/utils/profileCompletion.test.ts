import { describe, expect, it } from 'vitest';
import type { UserProfile } from '../types';
import { calculateProfileCompletion } from './profileCompletion';

function makeEmptyProfile(overrides: Partial<UserProfile> = {}): UserProfile {
  return {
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
    skills: [],
    experience: [],
    education: [],
    resumeName: '',
    resumeSize: '',
    photoUrl: '',
    links: { github: '', linkedin: '', portfolio: '' },
    ...overrides,
  };
}

describe('calculateProfileCompletion', () => {
  it('returns 100% for a recruiter who fills every recruiter field even without optional logo', () => {
    const profile = makeEmptyProfile({
      name: 'trueHRS',
      currentRole: 'HR Manager',
      phone: '+91 98765 43210',
      companyLegalName: 'Acme Technologies Pvt. Ltd.',
      currentCompany: 'Acme Tech',
      companyIndustry: 'IT',
      companySize: '11–50 employees',
      companyType: 'Private Limited',
      companyAddress: '123 MG Road',
      location: 'Mumbai',
      companyState: 'Maharashtra',
      companyPinCode: '400001',
      companyWebsite: 'https://acme.example.com',
      companyAbout: 'Building great products.',
      links: {
        github: '',
        linkedin: 'https://linkedin.com/company/acme-tech',
        portfolio: 'https://acme.example.com',
      },
    });

    expect(
      calculateProfileCompletion({ name: 'trueHRS', role: 'recruiter' }, profile)
    ).toBe(100);
  });

  it('drops below 100% when a recruiter leaves a non-optional field empty', () => {
    const profile = makeEmptyProfile({
      name: 'trueHRS',
      currentRole: 'HR Manager',
      phone: '+91 98765 43210',
      companyLegalName: 'Acme Technologies Pvt. Ltd.',
      currentCompany: 'Acme Tech',
      companyIndustry: 'IT',
      companySize: '11–50 employees',
      companyType: 'Private Limited',
      companyAddress: '123 MG Road',
      location: 'Mumbai',
      companyState: 'Maharashtra',
      companyPinCode: '400001',
      companyWebsite: 'https://acme.example.com',
      companyAbout: '',
      links: {
        github: '',
        linkedin: 'https://linkedin.com/company/acme-tech',
        portfolio: 'https://acme.example.com',
      },
    });

    expect(
      calculateProfileCompletion({ name: 'trueHRS', role: 'recruiter' }, profile)
    ).toBe(93);
  });

  it('keeps seeker profile completion based on seeker fields', () => {
    const profile = makeEmptyProfile({
      name: 'Riya Singh',
      currentRole: 'Developer',
      summary: 'Node engineer',
      location: 'Nagpur',
      phone: '9876543210',
      skills: ['TypeScript', 'Node.js', 'PostgreSQL'],
      experience: [{ id: '1', role: 'Dev', company: 'Acme', duration: '2024', summary: '' }],
      education: [{ id: '1', degree: 'B.Tech', institution: 'VNIT', year: '2024' }],
      preferredRole: 'SDE',
      resumeName: 'riya.pdf',
      links: { github: 'https://github.com/riya', linkedin: '', portfolio: '' },
    });

    expect(
      calculateProfileCompletion({ name: 'Riya Singh', role: 'seeker' }, profile)
    ).toBe(100);
  });
});
