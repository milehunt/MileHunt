export interface JobRecommendationProfile {
  headline?: string | null;
  currentRole?: string | null;
  preferredRole?: string | null;
  bio?: string | null;
  summary?: string | null;
  skills?: string[] | null;
  totalExperience?: string | null;
  location?: string | null;
  city?: string | null;
  preferredLocations?: string[] | null;
  jobType?: string | null;
  employmentType?: string | null;
}

export interface JobMatchCandidate {
  title: string;
  category?: string | null;
  description: string;
  skills: string[];
  experience: string;
  location: string;
  workMode: string;
}

export interface JobMatchResult {
  score: number;
  matchedSkills: string[];
  roleScore: number;
  skillsScore: number;
  isRelevant: boolean;
}

export const RECOMMENDATION_WEIGHTS = {
  role: 40,
  skills: 30,
  experience: 15,
  location: 10,
  workMode: 5,
} as const;

const ROLE_GROUPS = [
  [
    'frontend',
    'front end',
    'react',
    'javascript',
    'js',
    'typescript',
    'html',
    'css',
    'web developer',
    'ui',
    'user interface',
    'vue',
    'angular',
  ],
  [
    'mechanical',
    'cad',
    'autocad',
    'solidworks',
    'manufacturing',
    'maintenance',
    'production',
    'machining',
    'hvac',
  ],
  [
    'backend',
    'back end',
    'node',
    'nodejs',
    'api',
    'server side',
    'java',
    'express',
  ],
  [
    'data analyst',
    'data analytics',
    'data science',
    'analytics',
    'sql',
    'power bi',
    'tableau',
    'pandas',
  ],
] as const;

const ROLE_STOP_WORDS = new Set([
  'a',
  'an',
  'and',
  'developer',
  'engineer',
  'for',
  'in',
  'junior',
  'lead',
  'manager',
  'of',
  'senior',
  'specialist',
  'the',
]);

function normalize(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function hasPhrase(text: string, phrase: string): boolean {
  const normalizedText = normalize(text);
  const normalizedPhrase = normalize(phrase);
  return Boolean(
    normalizedPhrase && ` ${normalizedText} `.includes(` ${normalizedPhrase} `)
  );
}

function parseExperienceRange(
  value: string
): { min: number; max: number } | null {
  const normalized = normalize(value);
  if (/\b(fresher|entry level|intern)\b/.test(normalized)) {
    return { min: 0, max: 1 };
  }
  const numbers = value.match(/\d+(?:\.\d+)?/g)?.map(Number) ?? [];
  if (numbers.length === 0) return null;
  if (numbers.length >= 2) {
    return { min: Math.min(numbers[0], numbers[1]), max: Math.max(numbers[0], numbers[1]) };
  }
  const amount = numbers[0];
  if (/\+|plus|more than|over/i.test(value)) {
    return { min: amount, max: Number.POSITIVE_INFINITY };
  }
  if (/up to|less than|under/i.test(normalized)) {
    return { min: 0, max: amount };
  }
  return { min: amount, max: amount };
}

function scoreExperience(profileYears: string, jobExperience: string): number {
  if (!profileYears.trim()) return 0;
  const userRange = parseExperienceRange(profileYears);
  const jobRange = parseExperienceRange(jobExperience);
  if (!userRange || !jobRange) return 0;

  const gap = Math.max(
    0,
    jobRange.min - userRange.max,
    userRange.min - jobRange.max
  );
  if (gap === 0) return RECOMMENDATION_WEIGHTS.experience;
  if (gap <= 1) return 8;
  if (gap <= 2) return 4;
  return 0;
}

function scoreLocation(
  profile: JobRecommendationProfile,
  jobLocation: string
): number {
  const preferences = [
    ...(profile.preferredLocations ?? []),
    profile.location ?? '',
    profile.city ?? '',
  ]
    .map(normalize)
    .filter(Boolean);
  const normalizedJobLocation = normalize(jobLocation);
  if (
    preferences.some(
      (preference) =>
        preference === normalizedJobLocation ||
        ` ${normalizedJobLocation} `.includes(` ${preference} `) ||
        ` ${preference} `.includes(` ${normalizedJobLocation} `)
    )
  ) {
    return RECOMMENDATION_WEIGHTS.location;
  }
  return 0;
}

function scoreWorkMode(
  profile: JobRecommendationProfile,
  jobWorkMode: string
): number {
  const preferences = normalize(
    `${profile.jobType ?? ''} ${profile.employmentType ?? ''} ${(profile.preferredLocations ?? []).join(' ')}`
  );
  const jobMode = normalize(jobWorkMode);
  const modeAliases: Record<string, string[]> = {
    remote: ['remote', 'work from home', 'wfh'],
    hybrid: ['hybrid'],
    'on site': ['on site', 'onsite', 'office based'],
  };
  const jobAliases = modeAliases[jobMode] ?? [jobMode];
  const preferenceAliases = Object.values(modeAliases).flat();
  const hasModePreference = preferenceAliases.some((alias) =>
    hasPhrase(preferences, alias)
  );
  return hasModePreference && jobAliases.some((alias) => hasPhrase(preferences, alias))
    ? RECOMMENDATION_WEIGHTS.workMode
    : 0;
}

function scoreRole(
  profile: JobRecommendationProfile,
  job: JobMatchCandidate
): number {
  const rolePhrases = [
    profile.headline,
    profile.currentRole,
    profile.preferredRole,
  ]
    .filter((value): value is string => Boolean(value?.trim()))
    .map(normalize)
    .filter((value) => value.split(' ').length >= 2);
  const titleAndCategory = `${job.title} ${job.category ?? ''}`;
  if (rolePhrases.some((phrase) => ` ${normalize(titleAndCategory)} `.includes(` ${phrase} `))) {
    return RECOMMENDATION_WEIGHTS.role;
  }

  const profileSignals = normalize(
    [
      profile.headline,
      profile.currentRole,
      profile.preferredRole,
      profile.bio,
      profile.summary,
      ...(profile.skills ?? []),
    ]
      .filter(Boolean)
      .join(' ')
  );
  const matchedGroups = ROLE_GROUPS.filter((group) =>
    group.some((term) => hasPhrase(profileSignals, term))
  );
  if (
    matchedGroups.some((group) =>
      group.some((term) => hasPhrase(titleAndCategory, term))
    )
  ) {
    return 35;
  }
  if (
    matchedGroups.some((group) =>
      group.some((term) => hasPhrase(job.description, term))
    )
  ) {
    return 24;
  }

  const profileTerms = new Set(
    profileSignals
      .split(' ')
      .filter((word) => word.length > 2 && !ROLE_STOP_WORDS.has(word))
  );
  const jobTerms = new Set(
    normalize(titleAndCategory)
      .split(' ')
      .filter((word) => word.length > 2 && !ROLE_STOP_WORDS.has(word))
  );
  const overlap = [...profileTerms].filter((word) => jobTerms.has(word)).length;
  return overlap >= 2 ? 18 : overlap === 1 ? 12 : 0;
}

export function hasRecommendationProfile(
  profile: JobRecommendationProfile
): boolean {
  return Boolean(
    profile.headline?.trim() ||
      profile.currentRole?.trim() ||
      profile.preferredRole?.trim() ||
      profile.bio?.trim() ||
      profile.summary?.trim() ||
      profile.skills?.some((skill) => skill.trim())
  );
}

export function scoreJobMatch(
  profile: JobRecommendationProfile,
  job: JobMatchCandidate
): JobMatchResult {
  const userSkills = new Map<string, string>();
  for (const skill of profile.skills ?? []) {
    const key = normalize(skill);
    if (key && !userSkills.has(key)) userSkills.set(key, skill.trim());
  }

  const matchedSkills = [
    ...new Set(
      job.skills
        .map((skill) => normalize(skill))
        .filter((skill) => userSkills.has(skill))
    ),
  ].map((skill) => userSkills.get(skill)!);
  const skillsScore =
    userSkills.size === 0
      ? 0
      : Math.round(
          RECOMMENDATION_WEIGHTS.skills *
            (matchedSkills.length / Math.min(userSkills.size, 3))
        );
  const roleScore = scoreRole(profile, job);
  const score =
    roleScore +
    skillsScore +
    scoreExperience(profile.totalExperience ?? '', job.experience) +
    scoreLocation(profile, job.location) +
    scoreWorkMode(profile, job.workMode);

  return {
    score: Math.min(100, score),
    matchedSkills,
    roleScore,
    skillsScore,
    isRelevant:
      score >= 20 &&
      (roleScore >= 24 || (matchedSkills.length > 0 && skillsScore >= 10)),
  };
}
