import { describe, expect, it } from 'vitest';
import {
  hasRecommendationProfile,
  RECOMMENDATION_WEIGHTS,
  scoreJobMatch,
} from '../lib/jobMatcher.js';

describe('job recommendation matcher', () => {
  it('applies the full role, skills, experience, location, and work-mode weights', () => {
    const result = scoreJobMatch(
      {
        headline: 'Frontend Developer',
        skills: ['React', 'JavaScript', 'CSS'],
        totalExperience: '2 years',
        preferredLocations: ['Mumbai'],
        jobType: 'Remote',
      },
      {
        title: 'Senior Frontend Developer',
        category: 'Engineering',
        description: 'Build React web experiences.',
        skills: ['react', ' JavaScript ', 'css'],
        experience: '1–3 yrs',
        location: 'Mumbai, Maharashtra',
        workMode: 'Remote',
      }
    );

    expect(RECOMMENDATION_WEIGHTS).toEqual({
      role: 40,
      skills: 30,
      experience: 15,
      location: 10,
      workMode: 5,
    });
    expect(result).toMatchObject({
      score: 100,
      roleScore: 40,
      skillsScore: 30,
      matchedSkills: ['React', 'JavaScript', 'CSS'],
      isRelevant: true,
    });
  });

  it('connects mechanical skills and production/maintenance role synonyms', () => {
    const result = scoreJobMatch(
      {
        headline: 'Mechanical Engineer',
        skills: ['AutoCAD', 'SolidWorks'],
        totalExperience: '5 years',
      },
      {
        title: 'Production Engineer',
        category: 'Manufacturing',
        description: 'Maintain industrial machinery and production lines.',
        skills: ['solidworks', 'AUTOCAD'],
        experience: '3–6 years',
        location: 'Pune',
        workMode: 'OnSite',
      }
    );

    expect(result.roleScore).toBe(35);
    expect(result.matchedSkills).toEqual(['SolidWorks', 'AutoCAD']);
    expect(result.isRelevant).toBe(true);
  });

  it('keeps partially overlapping experience relevant and recognizes empty profiles', () => {
    const partial = scoreJobMatch(
      {
        headline: 'Frontend Developer',
        skills: ['React', 'TypeScript'],
        totalExperience: '4 years',
      },
      {
        title: 'React UI Developer',
        description: 'Build web interfaces.',
        skills: ['React'],
        experience: '1–3 years',
        location: 'Remote',
        workMode: 'Remote',
      }
    );

    expect(partial.score).toBeGreaterThan(0);
    expect(partial.isRelevant).toBe(true);
    expect(
      hasRecommendationProfile({
        headline: '',
        currentRole: '',
        preferredRole: '',
        bio: '',
        summary: '',
        skills: [],
      })
    ).toBe(false);
  });
});
