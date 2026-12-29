import type { AuthUser, UserProfile } from '../types';

export function calculateProfileCompletion(
  user:
    | Pick<AuthUser, 'name' | 'role' | 'companyName' | 'companyWebsite'>
    | null
    | undefined,
  profile: UserProfile
): number {
  if (user?.role === 'recruiter') {
    const checks = [
      Boolean((profile.name || user.name || '').trim()),
      Boolean((profile.currentRole || '').trim()),
      Boolean((profile.phone || '').trim()),
      Boolean((profile.companyLegalName || '').trim()),
      Boolean(
        (
          profile.currentCompany ||
          profile.companyName ||
          user.companyName ||
          ''
        ).trim()
      ),
      Boolean((profile.companyIndustry || '').trim()),
      Boolean((profile.companySize || '').trim()),
      Boolean((profile.companyType || '').trim()),
      Boolean((profile.companyAddress || '').trim()),
      Boolean((profile.location || '').trim()),
      Boolean((profile.companyState || '').trim()),
      Boolean((profile.companyPinCode || '').trim()),
      Boolean(
        (
          profile.companyWebsite ||
          profile.links?.portfolio ||
          user.companyWebsite ||
          ''
        ).trim()
      ),
      Boolean((profile.links?.linkedin || '').trim()),
      Boolean((profile.companyAbout || '').trim()),
    ];
    return Math.round((checks.filter(Boolean).length / checks.length) * 100);
  }

  const checks = [
    Boolean((profile.name || user?.name || '').trim()),
    Boolean((profile.currentRole || profile.headline || '').trim()),
    Boolean((profile.summary || profile.bio || '').trim()),
    Boolean((profile.location || '').trim()),
    Boolean((profile.phone || '').trim()),
    profile.skills.length >= 3,
    profile.experience.length >= 1,
    profile.education.length >= 1,
    Boolean(
      (profile.preferredRole || '').trim() ||
        profile.preferredLocations.length > 0
    ),
    Boolean(
      profile.hasResume ||
        profile.resumes?.length ||
        (profile.resumeName || '').trim()
    ),
    Boolean(
      (profile.links?.linkedin || '').trim() ||
        (profile.links?.github || '').trim() ||
        (profile.links?.portfolio || '').trim()
    ),
  ];
  return Math.round((checks.filter(Boolean).length / checks.length) * 100);
}
