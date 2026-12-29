import { prisma } from './prisma.js';

export const MINIMUM_PROFILE_COMPLETION = 80;

export type ProfileCompletionData = {
  headline?: string;
  bio?: string;
  location?: string;
  phone?: string;
  currentRole?: string;
  currentCompany?: string;
  companyLegalName?: string;
  companyLogoUrl?: string;
  companyIndustry?: string;
  companySize?: string;
  companyType?: string;
  companyAddress?: string;
  companyState?: string;
  companyPinCode?: string;
  companyAbout?: string;
  summary?: string;
  preferredLocations?: string[];
  preferredRole?: string;
  skills?: string[];
  experience?: unknown;
  education?: unknown;
  resumeName?: string;
  resumeUrl?: string;
  githubUrl?: string;
  linkedinUrl?: string;
  portfolioUrl?: string;
};

export type ProfileCompletionOptions = {
  role?: string;
  companyName?: string;
  companyWebsite?: string;
  city?: string;
  state?: string;
};

export type ProfileCompletionCheck = {
  label: string;
  done: boolean;
};

export function getProfileCompletionChecks(
  userName: string,
  profile: ProfileCompletionData | null,
  hasResume: boolean,
  options?: ProfileCompletionOptions
): ProfileCompletionCheck[] {
  if (options?.role === 'recruiter') {
    const companyDisplayName =
      profile?.currentCompany?.trim() || options.companyName?.trim() || '';
    const companyCity = profile?.location?.trim() || options.city?.trim() || '';
    const companyState =
      profile?.companyState?.trim() || options.state?.trim() || '';
    const companyWebsite =
      options.companyWebsite?.trim() || profile?.portfolioUrl?.trim() || '';

    return [
      { label: 'Full name', done: Boolean(userName.trim()) },
      { label: 'Designation', done: Boolean(profile?.currentRole?.trim()) },
      { label: 'Mobile number', done: Boolean(profile?.phone?.trim()) },
      {
        label: 'Legal company name',
        done: Boolean(profile?.companyLegalName?.trim()),
      },
      { label: 'Brand / display name', done: Boolean(companyDisplayName) },
      {
        label: 'Industry / sector',
        done: Boolean(profile?.companyIndustry?.trim()),
      },
      { label: 'Company size', done: Boolean(profile?.companySize?.trim()) },
      { label: 'Company type', done: Boolean(profile?.companyType?.trim()) },
      { label: 'Office address', done: Boolean(profile?.companyAddress?.trim()) },
      { label: 'City', done: Boolean(companyCity) },
      { label: 'State', done: Boolean(companyState) },
      { label: 'PIN code', done: Boolean(profile?.companyPinCode?.trim()) },
      { label: 'Official website URL', done: Boolean(companyWebsite) },
      {
        label: 'LinkedIn page URL',
        done: Boolean(profile?.linkedinUrl?.trim()),
      },
      {
        label: 'About the company',
        done: Boolean(profile?.companyAbout?.trim()),
      },
    ];
  }

  return [
    { label: 'Full name', done: Boolean(userName.trim()) },
    {
      label: 'Current role / headline',
      done: Boolean(profile?.currentRole?.trim() || profile?.headline?.trim()),
    },
    {
      label: 'Profile summary / bio',
      done: Boolean(profile?.summary?.trim() || profile?.bio?.trim()),
    },
    { label: 'Location', done: Boolean(profile?.location?.trim()) },
    { label: 'Phone number', done: Boolean(profile?.phone?.trim()) },
    { label: 'At least 3 skills', done: (profile?.skills?.length ?? 0) >= 3 },
    {
      label: 'Work experience',
      done: Array.isArray(profile?.experience) && profile.experience.length >= 1,
    },
    {
      label: 'Education',
      done: Array.isArray(profile?.education) && profile.education.length >= 1,
    },
    {
      label: 'Career preferences',
      done: Boolean(
        profile?.preferredRole?.trim() ||
          (profile?.preferredLocations?.length ?? 0) > 0
      ),
    },
    {
      label: 'Resume / CV',
      done:
        hasResume ||
        Boolean(profile?.resumeName?.trim() || profile?.resumeUrl?.trim()),
    },
    {
      label: 'Social / portfolio link',
      done: Boolean(
        profile?.linkedinUrl?.trim() ||
          profile?.githubUrl?.trim() ||
          profile?.portfolioUrl?.trim()
      ),
    },
  ];
}

export function getProfileCompletionPercent(
  userName: string,
  profile: ProfileCompletionData | null,
  hasResume: boolean,
  options?: ProfileCompletionOptions
): number {
  const checks = getProfileCompletionChecks(userName, profile, hasResume, options);
  return Math.round((checks.filter((c) => c.done).length / checks.length) * 100);
}

export async function loadUserProfileCompletion(userId: string): Promise<number> {
  const [user, profile, resumeCount] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: {
        name: true,
        role: true,
        companyName: true,
        companyWebsite: true,
        city: true,
        state: true,
      },
    }),
    prisma.userProfile.findUnique({
      where: { userId },
      select: {
        headline: true,
        bio: true,
        location: true,
        phone: true,
        currentRole: true,
        currentCompany: true,
        companyLegalName: true,
        companyLogoUrl: true,
        companyIndustry: true,
        companySize: true,
        companyType: true,
        companyAddress: true,
        companyState: true,
        companyPinCode: true,
        companyAbout: true,
        summary: true,
        preferredLocations: true,
        preferredRole: true,
        skills: true,
        experience: true,
        education: true,
        resumeName: true,
        resumeUrl: true,
        githubUrl: true,
        linkedinUrl: true,
        portfolioUrl: true,
      },
    }),
    prisma.userResume.count({ where: { userId } }),
  ]);

  if (!user) return 0;
  return getProfileCompletionPercent(
    user.name,
    profile,
    resumeCount > 0 || Boolean(profile?.resumeUrl),
    {
      role: user.role,
      companyName: user.companyName,
      companyWebsite: user.companyWebsite,
      city: user.city,
      state: user.state,
    }
  );
}
