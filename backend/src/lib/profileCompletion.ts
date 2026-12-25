import { prisma } from './prisma.js';

export const MINIMUM_PROFILE_COMPLETION = 80;

export type ProfileCompletionData = {
  headline: string;
  bio: string;
  location: string;
  phone: string;
  currentRole: string;
  summary: string;
  preferredLocations: string[];
  preferredRole: string;
  skills: string[];
  experience: unknown;
  education: unknown;
  resumeName: string;
  resumeUrl?: string;
  githubUrl: string;
  linkedinUrl: string;
  portfolioUrl: string;
};

export function getProfileCompletionPercent(
  userName: string,
  profile: ProfileCompletionData | null,
  hasResume: boolean
): number {
  const checks = [
    Boolean(userName.trim()),
    Boolean(profile?.currentRole || profile?.headline),
    Boolean(profile?.summary || profile?.bio),
    Boolean(profile?.location),
    Boolean(profile?.phone),
    (profile?.skills.length ?? 0) >= 3,
    Array.isArray(profile?.experience) && profile.experience.length >= 1,
    Array.isArray(profile?.education) && profile.education.length >= 1,
    Boolean(profile?.preferredRole || profile?.preferredLocations.length),
    hasResume || Boolean(profile?.resumeName || profile?.resumeUrl),
    Boolean(profile?.linkedinUrl || profile?.githubUrl || profile?.portfolioUrl),
  ];
  return Math.round((checks.filter(Boolean).length / checks.length) * 100);
}

export async function loadUserProfileCompletion(userId: string): Promise<number> {
  const [user, profile, resumeCount] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: { name: true },
    }),
    prisma.userProfile.findUnique({
      where: { userId },
      select: {
        headline: true,
        bio: true,
        location: true,
        phone: true,
        currentRole: true,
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
    resumeCount > 0 || Boolean(profile?.resumeUrl)
  );
}
