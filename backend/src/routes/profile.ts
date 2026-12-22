import path from 'node:path';
import { Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import {
  deleteUploadedFile,
  detectImageType,
  detectResumeType,
  formatFileSize,
  generateRandomFilename,
  getPhotoMimeFromExt,
  MAX_UPLOAD_BYTES,
  PHOTOS_DIR,
  RESUMES_DIR,
  resolveSafeFilePath,
  SAFE_PHOTO_FILENAME_RE,
  sanitizeDownloadFilename,
  saveUploadedFile,
} from '../lib/fileValidation.js';
import { prisma } from '../lib/prisma.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';

const optionalHttpUrl = z
  .string()
  .trim()
  .max(300)
  .refine(
    (val) => {
      if (!val) return true;
      try {
        const parsed = new URL(val);
        return parsed.protocol === 'http:' || parsed.protocol === 'https:';
      } catch {
        return false;
      }
    },
    { message: 'Link must be a valid http(s) URL' }
  );

const experienceItemSchema = z.object({
  id: z.string().trim().min(1).max(80),
  role: z.string().trim().min(1).max(120),
  company: z.string().trim().min(1).max(120),
  duration: z.string().trim().min(1).max(80),
  summary: z.string().trim().max(1000).default(''),
});

const educationItemSchema = z.object({
  id: z.string().trim().min(1).max(80),
  degree: z.string().trim().min(1).max(120),
  institution: z.string().trim().min(1).max(160),
  year: z.string().trim().min(1).max(20),
});

const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  headline: z.string().trim().max(200).optional(),
  bio: z.string().trim().max(2000).optional(),
  location: z.string().trim().max(120).optional(),
  phone: z.string().trim().max(40).optional(),
  currentRole: z.string().trim().max(120).optional(),
  currentCompany: z.string().trim().max(120).optional(),
  summary: z.string().trim().max(600).optional(),
  preferredLocations: z
    .array(z.string().trim().min(1).max(60))
    .max(10)
    .optional(),
  preferredRole: z.string().trim().max(120).optional(),
  preferredSalary: z.string().trim().max(60).optional(),
  preferredShift: z.string().trim().max(40).optional(),
  jobType: z.string().trim().max(40).optional(),
  employmentType: z.string().trim().max(40).optional(),
  totalExperience: z.string().trim().max(40).optional(),
  currentSalary: z.string().trim().max(60).optional(),
  noticePeriod: z.string().trim().max(60).optional(),
  skills: z.array(z.string().trim().min(1).max(40)).max(50).optional(),
  experience: z.array(experienceItemSchema).max(30).optional(),
  education: z.array(educationItemSchema).max(20).optional(),
  openToWork: z.boolean().optional(),
  links: z
    .object({
      github: optionalHttpUrl.optional(),
      linkedin: optionalHttpUrl.optional(),
      portfolio: optionalHttpUrl.optional(),
    })
    .optional(),
});

const userIdParamSchema = z.object({
  userId: z.string().trim().min(1, 'User ID is required').max(120),
});

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_UPLOAD_BYTES,
    files: 1,
  },
});

const SHORTLISTED_STATUSES = ['Shortlisted', 'Interview Scheduled', 'Hired'];

interface RecruiterActivityItem {
  id: string;
  type: 'resume' | 'bookmark' | 'shortlist';
  title: string;
  subtitle: string;
  date: string;
}

interface RecruiterPerformance {
  recruiterStats: {
    resumeDownloads: number;
    profileBookmarked: number;
    profileShortlisted: number;
  };
  recruiterActivity: RecruiterActivityItem[];
}

function formatShortDate(date: Date): string {
  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

async function loadRecruiterPerformance(
  userId: string,
  resumeDownloads: number
): Promise<RecruiterPerformance> {
  const [bookmarksCount, bookmarks, shortlistedCount, shortlistedApps] =
    await Promise.all([
      prisma.recruiterShortlist.count({ where: { candidateId: userId } }),
      prisma.recruiterShortlist.findMany({
        where: { candidateId: userId },
        orderBy: { createdAt: 'desc' },
        take: 10,
        select: {
          id: true,
          createdAt: true,
          recruiter: { select: { name: true, city: true } },
        },
      }),
      prisma.application.count({
        where: {
          userId,
          status: { in: SHORTLISTED_STATUSES },
        },
      }),
      prisma.application.findMany({
        where: {
          userId,
          status: { in: SHORTLISTED_STATUSES },
        },
        orderBy: { updatedAt: 'desc' },
        take: 10,
        select: {
          id: true,
          status: true,
          updatedAt: true,
          job: { select: { title: true, company: true } },
        },
      }),
    ]);

  const recruiterActivity: RecruiterActivityItem[] = [
    ...shortlistedApps.map((app) => ({
      id: `sl-${app.id}`,
      type: 'shortlist' as const,
      title: `${app.status} for ${app.job.title}`,
      subtitle: app.job.company || 'MileHunt Employer',
      date: formatShortDate(app.updatedAt),
    })),
    ...bookmarks.map((b) => ({
      id: `bm-${b.id}`,
      type: 'bookmark' as const,
      title: `Bookmarked by ${b.recruiter.name}`,
      subtitle: b.recruiter.city || 'Recruiter',
      date: formatShortDate(b.createdAt),
    })),
  ].slice(0, 15);

  return {
    recruiterStats: {
      resumeDownloads,
      profileBookmarked: bookmarksCount,
      profileShortlisted: shortlistedCount,
    },
    recruiterActivity,
  };
}

function formatProfileResponse(
  userName: string,
  profile: {
    headline: string;
    bio: string;
    location: string;
    phone: string;
    currentRole: string;
    currentCompany: string;
    summary: string;
    preferredLocations: string[];
    preferredRole: string;
    preferredSalary: string;
    preferredShift: string;
    jobType: string;
    employmentType: string;
    totalExperience: string;
    currentSalary: string;
    noticePeriod: string;
    resumeDownloads: number;
    skills: string[];
    experience: unknown;
    education: unknown;
    resumeName: string;
    resumeSize: string;
    resumeUrl: string;
    photoUrl: string;
    githubUrl: string;
    linkedinUrl: string;
    portfolioUrl: string;
    openToWork: boolean;
  } | null,
  performance?: RecruiterPerformance
) {
  return {
    name: userName,
    headline: profile?.headline ?? '',
    bio: profile?.bio ?? '',
    location: profile?.location ?? '',
    phone: profile?.phone ?? '',
    currentRole: profile?.currentRole ?? '',
    currentCompany: profile?.currentCompany ?? '',
    summary: profile?.summary ?? '',
    preferredLocations: profile?.preferredLocations ?? [],
    preferredRole: profile?.preferredRole ?? '',
    preferredSalary: profile?.preferredSalary ?? '',
    preferredShift: profile?.preferredShift ?? '',
    jobType: profile?.jobType ?? '',
    employmentType: profile?.employmentType ?? '',
    totalExperience: profile?.totalExperience ?? '',
    currentSalary: profile?.currentSalary ?? '',
    noticePeriod: profile?.noticePeriod ?? '',
    recruiterStats: performance?.recruiterStats ?? {
      resumeDownloads: profile?.resumeDownloads ?? 0,
      profileBookmarked: 0,
      profileShortlisted: 0,
    },
    recruiterActivity: performance?.recruiterActivity ?? [],
    skills: profile?.skills ?? [],
    experience: Array.isArray(profile?.experience) ? profile.experience : [],
    education: Array.isArray(profile?.education) ? profile.education : [],
    resumeName: profile?.resumeName ?? '',
    resumeSize: profile?.resumeSize ?? '',
    hasResume: Boolean(profile?.resumeUrl),
    photoUrl: profile?.photoUrl
      ? `/api/profile/photo/${profile.photoUrl}`
      : '',
    openToWork: profile?.openToWork ?? true,
    links: {
      github: profile?.githubUrl ?? '',
      linkedin: profile?.linkedinUrl ?? '',
      portfolio: profile?.portfolioUrl ?? '',
    },
  };
}

export function createProfileRouter() {
  const router = Router();

  // Serve uploaded photos safely (only random UUID filenames matching strict regex)
  router.get('/photo/:filename', (req, res, next) => {
    const rawFilename = req.params.filename;
    const filename = typeof rawFilename === 'string' ? rawFilename : '';
    if (!SAFE_PHOTO_FILENAME_RE.test(filename)) {
      next(new AppError(404, 'FILE_NOT_FOUND', 'Photo not found'));
      return;
    }
    const target = resolveSafeFilePath(PHOTOS_DIR, filename);
    if (!target) {
      next(new AppError(404, 'FILE_NOT_FOUND', 'Photo not found'));
      return;
    }
    res.setHeader('Content-Type', getPhotoMimeFromExt(filename));
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.sendFile(target, (err) => {
      if (err && !res.headersSent) {
        next(new AppError(404, 'FILE_NOT_FOUND', 'Photo not found'));
      }
    });
  });

  // View own profile only
  router.get('/', requireAuth, async (req, res, next) => {
    try {
      const profile = await prisma.userProfile.findUnique({
        where: { userId: req.user!.id },
      });
      const performance = await loadRecruiterPerformance(
        req.user!.id,
        profile?.resumeDownloads ?? 0
      );
      res.json({
        profile: formatProfileResponse(req.user!.name, profile, performance),
      });
    } catch (err) {
      next(err);
    }
  });

  // Update own profile only (userId strictly from session)
  const handleUpdateProfile = async (
    req: Parameters<Parameters<typeof router.put>[1]>[0],
    res: Parameters<Parameters<typeof router.put>[1]>[1],
    next: Parameters<Parameters<typeof router.put>[1]>[2]
  ) => {
    try {
      const data = updateProfileSchema.parse(req.body);
      let userName = req.user!.name;

      if (data.name !== undefined) {
        const updatedUser = await prisma.user.update({
          where: { id: req.user!.id },
          data: { name: data.name },
          select: { name: true },
        });
        userName = updatedUser.name;
      }

      const existing = await prisma.userProfile.findUnique({
        where: { userId: req.user!.id },
      });

      const nextData = {
        headline: data.headline ?? existing?.headline ?? '',
        bio: data.bio ?? existing?.bio ?? '',
        location: data.location ?? existing?.location ?? '',
        phone: data.phone ?? existing?.phone ?? '',
        currentRole: data.currentRole ?? existing?.currentRole ?? '',
        currentCompany: data.currentCompany ?? existing?.currentCompany ?? '',
        summary: data.summary ?? existing?.summary ?? '',
        preferredLocations:
          data.preferredLocations ?? existing?.preferredLocations ?? [],
        preferredRole: data.preferredRole ?? existing?.preferredRole ?? '',
        preferredSalary:
          data.preferredSalary ?? existing?.preferredSalary ?? '',
        preferredShift: data.preferredShift ?? existing?.preferredShift ?? '',
        jobType: data.jobType ?? existing?.jobType ?? '',
        employmentType: data.employmentType ?? existing?.employmentType ?? '',
        totalExperience:
          data.totalExperience ?? existing?.totalExperience ?? '',
        currentSalary: data.currentSalary ?? existing?.currentSalary ?? '',
        noticePeriod: data.noticePeriod ?? existing?.noticePeriod ?? '',
        skills: data.skills ?? existing?.skills ?? [],
        experience: (data.experience ?? existing?.experience ?? []) as object,
        education: (data.education ?? existing?.education ?? []) as object,
        openToWork: data.openToWork ?? existing?.openToWork ?? true,
        githubUrl: data.links?.github ?? existing?.githubUrl ?? '',
        linkedinUrl: data.links?.linkedin ?? existing?.linkedinUrl ?? '',
        portfolioUrl: data.links?.portfolio ?? existing?.portfolioUrl ?? '',
      };

      const profile = await prisma.userProfile.upsert({
        where: { userId: req.user!.id },
        update: nextData,
        create: {
          userId: req.user!.id,
          ...nextData,
        },
      });

      const performance = await loadRecruiterPerformance(
        req.user!.id,
        profile.resumeDownloads ?? 0
      );
      res.json({
        profile: formatProfileResponse(userName, profile, performance),
      });
    } catch (err) {
      next(err);
    }
  };

  router.put('/', requireAuth, handleUpdateProfile);
  router.patch('/', requireAuth, handleUpdateProfile);

  // Upload profile photo (max 2 MB, real magic-byte check, random UUID filename)
  router.post(
    '/photo',
    requireAuth,
    upload.single('photo'),
    async (req, res, next) => {
      try {
        if (!req.file) {
          throw new AppError(400, 'FILE_REQUIRED', 'Photo file is required');
        }
        const detected = detectImageType(req.file.buffer);
        if (!detected) {
          throw new AppError(
            400,
            'INVALID_FILE_TYPE',
            'Only valid JPEG, PNG, or WebP images are allowed'
          );
        }

        const existing = await prisma.userProfile.findUnique({
          where: { userId: req.user!.id },
          select: { photoUrl: true },
        });

        const filename = generateRandomFilename(detected.ext);
        await saveUploadedFile(PHOTOS_DIR, filename, req.file.buffer);

        try {
          await prisma.userProfile.upsert({
            where: { userId: req.user!.id },
            update: { photoUrl: filename },
            create: { userId: req.user!.id, photoUrl: filename },
          });
        } catch (dbErr) {
          await deleteUploadedFile(PHOTOS_DIR, filename);
          throw dbErr;
        }

        if (existing?.photoUrl) {
          await deleteUploadedFile(PHOTOS_DIR, existing.photoUrl);
        }

        res.status(201).json({
          photoUrl: `/api/profile/photo/${filename}`,
        });
      } catch (err) {
        next(err);
      }
    }
  );

  // Upload resume (seeker only, max 2 MB, real magic-byte check, private storage)
  router.post(
    '/resume',
    requireAuth,
    requireRole('seeker'),
    upload.single('resume'),
    async (req, res, next) => {
      try {
        if (!req.file) {
          throw new AppError(400, 'FILE_REQUIRED', 'Resume file is required');
        }
        const detected = detectResumeType(req.file.buffer);
        if (!detected) {
          throw new AppError(
            400,
            'INVALID_FILE_TYPE',
            'Only valid PDF, DOC, or DOCX resumes are allowed'
          );
        }

        const existing = await prisma.userProfile.findUnique({
          where: { userId: req.user!.id },
          select: { resumeUrl: true },
        });

        const storedFilename = generateRandomFilename(detected.ext);
        const displayFilename = sanitizeDownloadFilename(
          req.file.originalname,
          detected.ext
        );
        const resumeSize = formatFileSize(req.file.size);

        await saveUploadedFile(RESUMES_DIR, storedFilename, req.file.buffer);

        try {
          await prisma.userProfile.upsert({
            where: { userId: req.user!.id },
            update: {
              resumeUrl: storedFilename,
              resumeName: displayFilename,
              resumeSize,
            },
            create: {
              userId: req.user!.id,
              resumeUrl: storedFilename,
              resumeName: displayFilename,
              resumeSize,
            },
          });
        } catch (dbErr) {
          await deleteUploadedFile(RESUMES_DIR, storedFilename);
          throw dbErr;
        }

        if (existing?.resumeUrl) {
          await deleteUploadedFile(RESUMES_DIR, existing.resumeUrl);
        }

        res.status(201).json({
          resumeName: displayFilename,
          resumeSize,
          hasResume: true,
        });
      } catch (err) {
        next(err);
      }
    }
  );

  // Remove own resume (seeker only)
  router.delete(
    '/resume',
    requireAuth,
    requireRole('seeker'),
    async (req, res, next) => {
      try {
        const existing = await prisma.userProfile.findUnique({
          where: { userId: req.user!.id },
          select: { resumeUrl: true },
        });

        if (existing?.resumeUrl) {
          await prisma.userProfile.upsert({
            where: { userId: req.user!.id },
            update: {
              resumeUrl: '',
              resumeName: '',
              resumeSize: '',
            },
            create: {
              userId: req.user!.id,
              resumeUrl: '',
              resumeName: '',
              resumeSize: '',
            },
          });
          await deleteUploadedFile(RESUMES_DIR, existing.resumeUrl);
        }

        res.json({
          removed: true,
          resumeName: '',
          resumeSize: '',
          hasResume: false,
        });
      } catch (err) {
        next(err);
      }
    }
  );

  // Download resume: owner OR recruiter who received an application from that seeker
  router.get('/resumes/:userId', requireAuth, async (req, res, next) => {
    try {
      const { userId: targetUserId } = userIdParamSchema.parse(req.params);
      const isOwner = req.user!.id === targetUserId;

      let allowed = isOwner;
      if (!allowed && req.user!.role === 'recruiter') {
        const application = await prisma.application.findFirst({
          where: {
            userId: targetUserId,
            job: { recruiterId: req.user!.id },
          },
          select: { id: true },
        });
        allowed = Boolean(application);
      }

      if (!allowed) {
        throw new AppError(
          403,
          'FORBIDDEN',
          'You do not have permission to access this resume'
        );
      }

      const profile = await prisma.userProfile.findUnique({
        where: { userId: targetUserId },
        select: { resumeUrl: true, resumeName: true },
      });

      if (!profile?.resumeUrl) {
        throw new AppError(404, 'FILE_NOT_FOUND', 'Resume not found');
      }

      const targetPath = resolveSafeFilePath(RESUMES_DIR, profile.resumeUrl);
      if (!targetPath) {
        throw new AppError(404, 'FILE_NOT_FOUND', 'Resume not found');
      }

      if (!isOwner && req.user!.role === 'recruiter') {
        void prisma.userProfile
          .update({
            where: { userId: targetUserId },
            data: { resumeDownloads: { increment: 1 } },
            select: { id: true },
          })
          .catch(() => undefined);
      }

      const ext = path.extname(profile.resumeUrl) || '.pdf';
      const safeName = sanitizeDownloadFilename(profile.resumeName, ext);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="${safeName}"`
      );
      res.sendFile(targetPath, (err) => {
        if (err && !res.headersSent) {
          next(new AppError(404, 'FILE_NOT_FOUND', 'Resume not found'));
        }
      });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
