import { describe, expect, it } from 'vitest';
import {
  buildProfileReminderEmail,
  calculateProfileCompletion,
} from '../lib/profileReminder.js';

describe('Profile completion reminder helpers', () => {
  it('calculates completion percentage and lists missing items accurately', () => {
    const sparse = calculateProfileCompletion({ name: 'Arth' });
    expect(sparse.percent).toBe(9);
    expect(sparse.missing).toContain('Resume / CV');
    expect(sparse.missing).toContain('At least 3 skills');

    const full = calculateProfileCompletion({
      name: 'Arth Jadav',
      currentRole: 'Developer',
      summary: 'Full stack engineer',
      location: 'Mumbai',
      phone: '9876543210',
      skills: ['React', 'Node', 'PostgreSQL'],
      experience: [{ role: 'Dev' }],
      education: [{ degree: 'B.Tech' }],
      preferredRole: 'Software Engineer',
      resumesCount: 1,
      linkedinUrl: 'https://linkedin.com/in/arth',
    });
    expect(full.percent).toBe(100);
    expect(full.missing).toHaveLength(0);
  });

  it('calculates recruiter completion from recruiter form fields (excluding optional logo)', () => {
    const sparse = calculateProfileCompletion({
      name: 'trueHRS',
      role: 'recruiter',
    });
    expect(sparse.percent).toBe(7);
    expect(sparse.missing).toContain('Legal company name');
    expect(sparse.missing).toContain('About the company');
    expect(sparse.missing).not.toContain('Resume / CV');

    const full = calculateProfileCompletion({
      name: 'trueHRS',
      role: 'recruiter',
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
      linkedinUrl: 'https://linkedin.com/company/acme-tech',
      companyAbout: 'Building great products.',
    });
    expect(full.percent).toBe(100);
    expect(full.missing).toHaveLength(0);
  });

  it('builds a light-themed HTML and text reminder email with escaped content', () => {
    const email = buildProfileReminderEmail({
      name: 'Arth <Dev>',
      percent: 45,
      missing: ['Resume / CV', 'Phone number'],
      profileUrl: 'https://milehunt.in/profile',
    });
    expect(email.subject).toContain('45%');
    expect(email.html).toContain('#F97316');
    expect(email.html).toContain('Arth &lt;Dev&gt;');
    expect(email.html).not.toContain('<Dev>');
    expect(email.html).toContain('https://milehunt.in/profile');
    expect(email.text).toContain('Resume / CV');
  });
});
