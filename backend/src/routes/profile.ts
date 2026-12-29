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
  MAX_RESUME_BYTES,
  MAX_UPLOAD_BYTES,
  PHOTOS_DIR,
  RESUMES_DIR,
  resolveSafeFilePath,
  SAFE_PHOTO_FILENAME_RE,
  sanitizeDownloadFilename,
  saveUploadedFile,
} from '../lib/fileValidation.js';
import {
  deleteAvatarFromCloudinary,
  isCloudinaryConfigured,
  uploadAvatarToCloudinary,
} from '../lib/cloudinary.js';
import {
  deleteAvatarFromR2ByUrl,
  deleteObjectFromR2,
  deleteObjectsFromR2,
  getObjectFromR2,
  getPrivateBucket,
  getPublicBucket,
  isR2Configured,
  uploadAvatarToR2,
  uploadResumeToR2,
} from '../lib/r2Storage.js';
import { prisma } from '../lib/prisma.js';
import {
  getProfileCompletionPercent,
  type ProfileCompletionData,
} from '../lib/profileCompletion.js';
import { parseIndiaLocation } from '../lib/indiaLocation.js';
import { recordRecruiterProfileView } from '../lib/profileViews.js';
import { serializeUser } from '../lib/serializers.js';
import { optionalAuth, requireAuth } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';

const MAX_RESUMES_PER_USER = 5;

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
  companyName: z.string().trim().max(140).optional(),
  companyLegalName: z.string().trim().max(160).optional(),
  companyLogoUrl: z.string().trim().max(1000).optional(),
  companyIndustry: z.string().trim().max(100).optional(),
  companySize: z.string().trim().max(60).optional(),
  companyType: z.string().trim().max(80).optional(),
  companyAddress: z.string().trim().max(300).optional(),
  companyState: z.string().trim().max(80).optional(),
  companyPinCode: z.string().trim().max(12).optional(),
  companyAbout: z.string().trim().max(1000).optional(),
  companyWebsite: optionalHttpUrl.optional(),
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

const resumeUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_RESUME_BYTES,
    files: 1,
  },
});

const SHORTLISTED_STATUSES = ['Shortlisted', 'Interview Scheduled', 'Hired'];

interface RecruiterActivityItem {
  id: string;
  type: 'view' | 'resume' | 'bookmark' | 'shortlist';
  title: string;
  subtitle: string;
  date: string;
  occurredAt?: string;
}

interface RecruiterPerformance {
  recruiterStats: {
    resumeDownloads: number;
    profileBookmarked: number;
    profileShortlisted: number;
    profileViewed: number;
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
  const [
    viewsCount,
    views,
    bookmarksCount,
    bookmarks,
    shortlistedCount,
    shortlistedApps,
  ] = await Promise.all([
    prisma.profileView.count({ where: { candidateId: userId } }),
    prisma.profileView.findMany({
      where: { candidateId: userId },
      orderBy: { viewedAt: 'desc' },
      take: 10,
      select: {
        id: true,
        viewedAt: true,
        recruiter: { select: { name: true, companyName: true, city: true } },
      },
    }),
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
    ...views.map((v) => ({
      id: `pv-${v.id}`,
      type: 'view' as const,
      title: `Viewed by ${v.recruiter.name}`,
      subtitle: v.recruiter.companyName || v.recruiter.city || 'Recruiter',
      date: formatShortDate(v.viewedAt),
      occurredAt: v.viewedAt.toISOString(),
    })),
    ...shortlistedApps.map((app) => ({
      id: `sl-${app.id}`,
      type: 'shortlist' as const,
      title: `${app.status} for ${app.job.title}`,
      subtitle: app.job.company || 'MileHunt Employer',
      date: formatShortDate(app.updatedAt),
      occurredAt: app.updatedAt.toISOString(),
    })),
    ...bookmarks.map((b) => ({
      id: `bm-${b.id}`,
      type: 'bookmark' as const,
      title: `Bookmarked by ${b.recruiter.name}`,
      subtitle: b.recruiter.city || 'Recruiter',
      date: formatShortDate(b.createdAt),
      occurredAt: b.createdAt.toISOString(),
    })),
  ]
    .sort((a, b) => (b.occurredAt ?? '').localeCompare(a.occurredAt ?? ''))
    .slice(0, 15);

  return {
    recruiterStats: {
      resumeDownloads,
      profileBookmarked: bookmarksCount,
      profileShortlisted: shortlistedCount,
      profileViewed: viewsCount,
    },
    recruiterActivity,
  };
}

interface ResumeRow {
  id: string;
  storedName: string;
  displayName: string;
  fileSize: string;
  createdAt: Date;
}

function formatResumeList(
  userId: string,
  rows: ResumeRow[],
  legacy?: { resumeUrl: string; resumeName: string; resumeSize: string } | null
) {
  if (rows.length > 0) {
    return rows.map((r) => ({
      id: r.id,
      displayName: r.displayName,
      fileSize: r.fileSize,
      createdAt: r.createdAt.toISOString(),
      downloadUrl: `/api/profile/resumes/${userId}/${r.id}`,
    }));
  }
  if (legacy?.resumeUrl) {
    return [
      {
        id: 'primary',
        displayName: legacy.resumeName || 'Resume',
        fileSize: legacy.resumeSize || '',
        createdAt: '',
        downloadUrl: `/api/profile/resumes/${userId}`,
      },
    ];
  }
  return [];
}

function formatProfileResponse(
  userId: string,
  userName: string,
  profile: {
    headline: string;
    bio: string;
    location: string;
    phone: string;
    currentRole: string;
    currentCompany: string;
    companyLegalName?: string;
    companyLogoUrl?: string;
    companyIndustry?: string;
    companySize?: string;
    companyType?: string;
    companyAddress?: string;
    companyState?: string;
    companyPinCode?: string;
    companyAbout?: string;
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
  performance?: RecruiterPerformance,
  resumeRows: ResumeRow[] = [],
  avatarUrl: string | null = null,
  companyMeta?: { companyName?: string; companyWebsite?: string }
) {
  const resumes = formatResumeList(userId, resumeRows, profile);
  const latest = resumes[0];
  return {
    name: userName,
    headline: profile?.headline ?? '',
    bio: profile?.bio ?? '',
    location: profile?.location ?? '',
    phone: profile?.phone ?? '',
    currentRole: profile?.currentRole ?? '',
    currentCompany: profile?.currentCompany || companyMeta?.companyName || '',
    companyName: companyMeta?.companyName || profile?.currentCompany || '',
    companyWebsite: companyMeta?.companyWebsite || profile?.portfolioUrl || '',
    companyLegalName: profile?.companyLegalName ?? '',
    companyLogoUrl: profile?.companyLogoUrl ?? '',
    companyIndustry: profile?.companyIndustry ?? '',
    companySize: profile?.companySize ?? '',
    companyType: profile?.companyType ?? '',
    companyAddress: profile?.companyAddress ?? '',
    companyState: profile?.companyState ?? '',
    companyPinCode: profile?.companyPinCode ?? '',
    companyAbout: profile?.companyAbout ?? '',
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
      profileViewed: 0,
    },
    recruiterActivity: performance?.recruiterActivity ?? [],
    skills: profile?.skills ?? [],
    experience: Array.isArray(profile?.experience) ? profile.experience : [],
    education: Array.isArray(profile?.education) ? profile.education : [],
    resumeName: latest?.displayName ?? profile?.resumeName ?? '',
    resumeSize: latest?.fileSize ?? profile?.resumeSize ?? '',
    hasResume: resumes.length > 0 || Boolean(profile?.resumeUrl),
    resumes,
    avatarUrl: avatarUrl || (profile?.photoUrl ? `/api/profile/photo/${profile.photoUrl}` : ''),
    photoUrl: avatarUrl || (profile?.photoUrl ? `/api/profile/photo/${profile.photoUrl}` : ''),
    openToWork: profile?.openToWork ?? true,
    links: {
      github: profile?.githubUrl ?? '',
      linkedin: profile?.linkedinUrl ?? '',
      portfolio: profile?.portfolioUrl ?? '',
    },
  };
}

async function verifyUserWhenProfileIsComplete(
  userId: string,
  wasVerified: boolean,
  completionPercent: number
): Promise<boolean> {
  if (wasVerified || completionPercent < 95) return wasVerified;
  await prisma.user.update({
    where: { id: userId },
    data: { verified: true },
    select: { id: true },
  });
  return true;
}

export function createProfileRouter() {
  const router = Router();

  // Public, read-only profile used by candidate links in HR notification emails.
  router.get('/members/:memberId', optionalAuth, async (req, res, next) => {
    try {
      const memberId = String(req.params.memberId ?? '').trim();
      if (!memberId) throw new AppError(400, 'INVALID_MEMBER', 'Invalid member ID');
      const member = await prisma.user.findUnique({
        where: { id: memberId },
        select: {
          id: true,
          name: true,
          role: true,
          city: true,
          verified: true,
          status: true,
          emailVerified: true,
          companyName: true,
          lastSeenAt: true,
          avatarUrl: true,
          joinedAt: true,
          profile: {
            select: {
              headline: true,
              bio: true,
              location: true,
              currentRole: true,
              currentCompany: true,
              summary: true,
              totalExperience: true,
              currentSalary: true,
              noticePeriod: true,
              preferredLocations: true,
              preferredRole: true,
              preferredSalary: true,
              preferredShift: true,
              jobType: true,
              employmentType: true,
              skills: true,
              experience: true,
              education: true,
              photoUrl: true,
              openToWork: true,
              githubUrl: true,
              linkedinUrl: true,
              portfolioUrl: true,
              resumeUrl: true,
              resumeName: true,
              resumeSize: true,
            },
          },
          resumes: {
            orderBy: { createdAt: 'desc' },
            select: { id: true, displayName: true, fileSize: true, createdAt: true },
          },
        },
      });
      if (!member || member.status !== 'Active' || member.emailVerified === false) {
        throw new AppError(404, 'NOT_FOUND', 'Candidate profile not found');
      }

      await recordRecruiterProfileView({ viewer: req.user, target: member });

      const connections = await prisma.connection.findMany({
        where: {
          status: 'accepted',
          OR: [{ requesterId: member.id }, { recipientId: member.id }],
        },
        orderBy: { updatedAt: 'desc' },
        select: { requesterId: true, recipientId: true },
      });
      const connectionIds = Array.from(new Set(connections.map((connection) =>
        connection.requesterId === member.id ? connection.recipientId : connection.requesterId
      )));
      const peers = connectionIds.length
        ? await prisma.user.findMany({
            where: { id: { in: connectionIds }, status: 'Active', emailVerified: true },
            select: {
              id: true, name: true, role: true, city: true, verified: true,
              lastSeenAt: true,
              avatarUrl: true,
              profile: { select: { headline: true, photoUrl: true } },
            },
          })
        : [];
      const profile = member.profile;
      const resumes = member.resumes.length
        ? member.resumes.map((resume) => ({
            id: resume.id,
            displayName: resume.displayName,
            fileSize: resume.fileSize,
            createdAt: resume.createdAt.toISOString(),
            downloadUrl: `/api/profile/public-resumes/${member.id}/${resume.id}`,
          }))
        : profile?.resumeUrl
          ? [{
              id: 'primary',
              displayName: profile.resumeName || 'Resume',
              fileSize: profile.resumeSize || '',
              createdAt: '',
              downloadUrl: `/api/profile/public-resumes/${member.id}`,
            }]
          : [];

      res.json({
        profile: {
          id: member.id,
          name: member.name,
          role: member.role,
          city: profile?.location || member.city || '',
          verified: member.verified,
          isSelf: false,
          isOnline: Boolean(member.lastSeenAt && Date.now() - member.lastSeenAt.getTime() < 300000),
          joinedAt: member.joinedAt || '',
          companyName: member.companyName || profile?.currentCompany || '',
          headline: profile?.headline || '',
          currentRole: profile?.currentRole || '',
          currentCompany: profile?.currentCompany || '',
          summary: profile?.summary || '',
          bio: profile?.bio || '',
          totalExperience: profile?.totalExperience || '',
          currentSalary: profile?.currentSalary || '',
          noticePeriod: profile?.noticePeriod || '',
          preferredLocations: profile?.preferredLocations || [],
          preferredRole: profile?.preferredRole || '',
          preferredSalary: profile?.preferredSalary || '',
          preferredShift: profile?.preferredShift || '',
          jobType: profile?.jobType || '',
          employmentType: profile?.employmentType || '',
          skills: profile?.skills || [],
          experience: Array.isArray(profile?.experience) ? profile.experience : [],
          education: Array.isArray(profile?.education) ? profile.education : [],
          photoUrl: member.avatarUrl || (profile?.photoUrl ? `/api/profile/photo/${profile.photoUrl}` : ''),
          avatarUrl: member.avatarUrl || (profile?.photoUrl ? `/api/profile/photo/${profile.photoUrl}` : ''),
          openToWork: Boolean(profile?.openToWork),
          links: {
            github: profile?.githubUrl || '',
            linkedin: profile?.linkedinUrl || '',
            portfolio: profile?.portfolioUrl || '',
          },
          resumes,
          connectionStatus: 'none',
          connectionId: null,
          connectionsCount: connectionIds.length,
          connections: peers.map((peer) => ({
            id: peer.id,
            name: peer.name,
            role: peer.role,
            city: peer.city,
            headline: peer.profile?.headline || '',
            photoUrl: peer.avatarUrl || (peer.profile?.photoUrl ? `/api/profile/photo/${peer.profile.photoUrl}` : ''),
            avatarUrl: peer.avatarUrl || (peer.profile?.photoUrl ? `/api/profile/photo/${peer.profile.photoUrl}` : ''),
            verified: peer.verified,
            isOnline: Boolean(peer.lastSeenAt && Date.now() - peer.lastSeenAt.getTime() < 300000),
          })),
        },
      });
    } catch (err) {
      next(err);
    }
  });

  // Serve uploaded photos safely (only random UUID filenames matching strict regex)
  router.get('/photo/:filename', async (req, res, next) => {
    try {
      const rawFilename = req.params.filename;
      const filename = typeof rawFilename === 'string' ? rawFilename : '';
      if (!SAFE_PHOTO_FILENAME_RE.test(filename)) {
        throw new AppError(404, 'FILE_NOT_FOUND', 'Photo not found');
      }

      const profilePhoto = await prisma.userProfile.findFirst({
        where: { photoUrl: filename },
        select: { photoData: true },
      });
      if (profilePhoto?.photoData?.length) {
        res.setHeader('Content-Type', getPhotoMimeFromExt(filename));
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        res.send(Buffer.from(profilePhoto.photoData));
        return;
      }

      const target = resolveSafeFilePath(PHOTOS_DIR, filename);
      if (!target) {
        throw new AppError(404, 'FILE_NOT_FOUND', 'Photo not found');
      }
      res.setHeader('Content-Type', getPhotoMimeFromExt(filename));
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.sendFile(target, (err) => {
        if (err && !res.headersSent) {
          next(new AppError(404, 'FILE_NOT_FOUND', 'Photo not found'));
        }
      });
    } catch (err) {
      next(err);
    }
  });

  // Serve avatars stored in R2 when R2_PUBLIC_URL is not configured
  router.get('/avatar-file/:userId/:filename', async (req, res, next) => {
    try {
      const userId = String(req.params.userId ?? '').trim();
      const filename = String(req.params.filename ?? '').trim();
      if (!userId || !/^[a-zA-Z0-9_-]+$/.test(userId) || !SAFE_PHOTO_FILENAME_RE.test(filename)) {
        throw new AppError(404, 'FILE_NOT_FOUND', 'Photo not found');
      }
      const remote = await getObjectFromR2(getPublicBucket(), `avatars/${userId}/${filename}`);
      if (!remote) {
        throw new AppError(404, 'FILE_NOT_FOUND', 'Photo not found');
      }
      res.setHeader('Content-Type', remote.contentType || getPhotoMimeFromExt(filename));
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      res.send(remote.buffer);
    } catch (err) {
      next(err);
    }
  });

  // View own profile only
  router.get('/', requireAuth, async (req, res, next) => {
    try {
      const [profile, resumeRows, userMeta] = await Promise.all([
        prisma.userProfile.findUnique({
          where: { userId: req.user!.id },
        }),
        prisma.userResume.findMany({
          where: { userId: req.user!.id },
          orderBy: { createdAt: 'desc' },
        }),
        prisma.user.findUnique({
          where: { id: req.user!.id },
          select: { companyName: true, companyWebsite: true, city: true, state: true },
        }),
      ]);
      const performance = await loadRecruiterPerformance(
        req.user!.id,
        profile?.resumeDownloads ?? 0
      );
      const completionPercent = getProfileCompletionPercent(
        req.user!.name,
        profile,
        resumeRows.length > 0,
        { role: req.user!.role, ...(userMeta ?? {}) }
      );
      const verified = await verifyUserWhenProfileIsComplete(
        req.user!.id,
        req.user!.verified,
        completionPercent
      );
      res.json({
        profile: {
          ...formatProfileResponse(
            req.user!.id,
            req.user!.name,
            profile,
            performance,
            resumeRows,
            req.user!.avatarUrl,
            userMeta ?? undefined
          ),
          verified,
        },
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
        currentCompany:
          data.currentCompany ??
          data.companyName ??
          existing?.currentCompany ??
          '',
        companyLegalName:
          data.companyLegalName ?? existing?.companyLegalName ?? '',
        companyLogoUrl: data.companyLogoUrl ?? existing?.companyLogoUrl ?? '',
        companyIndustry:
          data.companyIndustry ?? existing?.companyIndustry ?? '',
        companySize: data.companySize ?? existing?.companySize ?? '',
        companyType: data.companyType ?? existing?.companyType ?? '',
        companyAddress: data.companyAddress ?? existing?.companyAddress ?? '',
        companyState: data.companyState ?? existing?.companyState ?? '',
        companyPinCode: data.companyPinCode ?? existing?.companyPinCode ?? '',
        companyAbout: data.companyAbout ?? existing?.companyAbout ?? '',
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

      if (
        data.location !== undefined ||
        data.companyName !== undefined ||
        data.currentCompany !== undefined ||
        data.companyWebsite !== undefined ||
        data.companyState !== undefined
      ) {
        const parsedLoc =
          data.location !== undefined ? parseIndiaLocation(data.location) : null;
        await prisma.user.update({
          where: { id: req.user!.id },
          data: {
            ...(parsedLoc ? { city: parsedLoc.city } : {}),
            ...(data.companyState !== undefined
              ? { state: data.companyState }
              : parsedLoc
                ? { state: parsedLoc.state }
                : {}),
            ...(data.companyName !== undefined || data.currentCompany !== undefined
              ? { companyName: data.currentCompany ?? data.companyName ?? '' }
              : {}),
            ...(data.companyWebsite !== undefined
              ? { companyWebsite: data.companyWebsite }
              : {}),
          },
        });
      }

      const [performance, resumeRows, userMeta] = await Promise.all([
        loadRecruiterPerformance(req.user!.id, profile.resumeDownloads ?? 0),
        prisma.userResume.findMany({
          where: { userId: req.user!.id },
          orderBy: { createdAt: 'desc' },
        }),
        prisma.user.findUnique({
          where: { id: req.user!.id },
          select: { companyName: true, companyWebsite: true, city: true, state: true },
        }),
      ]);
      const verified = await verifyUserWhenProfileIsComplete(
        req.user!.id,
        req.user!.verified,
        getProfileCompletionPercent(userName, profile, resumeRows.length > 0, {
          role: req.user!.role,
          ...(userMeta ?? {}),
        })
      );
      res.json({
        profile: {
          ...formatProfileResponse(
            req.user!.id,
            userName,
            profile,
            performance,
            resumeRows,
            req.user!.avatarUrl,
            userMeta ?? undefined
          ),
          verified,
        },
      });
    } catch (err) {
      next(err);
    }
  };

  router.put('/', requireAuth, handleUpdateProfile);
  router.patch('/', requireAuth, handleUpdateProfile);

  router.post(
    '/avatar',
    requireAuth,
    upload.single('avatar'),
    async (req, res, next) => {
      try {
        if (!req.file) throw new AppError(400, 'FILE_REQUIRED', 'Photo file is required');
        const detected = detectImageType(req.file.buffer);
        if (!detected) {
          throw new AppError(400, 'INVALID_FILE_TYPE', 'Only valid JPEG, PNG, or WebP images are allowed');
        }
        const oldUser = await prisma.user.findUnique({
          where: { id: req.user!.id },
          select: { avatarUrl: true },
        });
        req.file.mimetype = detected.mime;
        let avatarUrl: string;
        if (isR2Configured()) {
          const uploaded = await uploadAvatarToR2({
            userId: req.user!.id,
            buffer: req.file.buffer,
            ext: detected.ext,
            contentType: detected.mime,
          });
          try {
            await prisma.user.update({
              where: { id: req.user!.id },
              data: { avatarUrl: uploaded.url },
            });
          } catch (err) {
            await deleteAvatarFromR2ByUrl(uploaded.url);
            throw err;
          }
          await prisma.userProfile.updateMany({
            where: { userId: req.user!.id },
            data: { photoUrl: '', photoData: null },
          });
          if (oldUser?.avatarUrl && oldUser.avatarUrl !== uploaded.url) {
            await Promise.all([
              deleteAvatarFromR2ByUrl(oldUser.avatarUrl),
              deleteAvatarFromCloudinary(oldUser.avatarUrl),
            ]);
          }
          avatarUrl = uploaded.url;
        } else if (isCloudinaryConfigured()) {
          const uploaded = await uploadAvatarToCloudinary(req.file);
          try {
            await prisma.user.update({
              where: { id: req.user!.id },
              data: { avatarUrl: uploaded.secureUrl },
            });
          } catch (err) {
            await deleteAvatarFromCloudinary(uploaded.secureUrl);
            throw err;
          }
          await prisma.userProfile.updateMany({
            where: { userId: req.user!.id },
            data: { photoUrl: '', photoData: null },
          });
          if (oldUser?.avatarUrl && oldUser.avatarUrl !== uploaded.secureUrl) {
            await Promise.all([
              deleteAvatarFromR2ByUrl(oldUser.avatarUrl),
              deleteAvatarFromCloudinary(oldUser.avatarUrl),
            ]);
          }
          avatarUrl = uploaded.secureUrl;
        } else {
          // Legacy database fallback when neither Cloudflare R2 nor Cloudinary is configured.
          const filename = generateRandomFilename(detected.ext);
          avatarUrl = `/api/profile/photo/${filename}`;
          await prisma.userProfile.upsert({
            where: { userId: req.user!.id },
            update: {
              photoUrl: filename,
              photoData: new Uint8Array(req.file.buffer),
            },
            create: {
              userId: req.user!.id,
              photoUrl: filename,
              photoData: new Uint8Array(req.file.buffer),
            },
          });
          await Promise.all([
            deleteAvatarFromR2ByUrl(oldUser?.avatarUrl),
            deleteAvatarFromCloudinary(oldUser?.avatarUrl),
          ]);
        }
        const updatedUser = await prisma.user.update({
          where: { id: req.user!.id },
          data: { avatarUrl },
        });
        const user = serializeUser(updatedUser);
        res.status(201).json({ user, avatarUrl: user.avatarUrl });
      } catch (err) {
        next(err);
      }
    }
  );

  router.delete('/avatar', requireAuth, async (req, res, next) => {
    try {
      const existing = await prisma.user.findUnique({
        where: { id: req.user!.id },
        select: { avatarUrl: true },
      });
      const updatedUser = await prisma.user.update({
        where: { id: req.user!.id },
        data: { avatarUrl: null },
      });
      await prisma.userProfile.updateMany({
        where: { userId: req.user!.id },
        data: { photoUrl: '', photoData: null },
      });
      await Promise.all([
        deleteAvatarFromR2ByUrl(existing?.avatarUrl),
        deleteAvatarFromCloudinary(existing?.avatarUrl),
      ]);
      res.json({ user: serializeUser(updatedUser), avatarUrl: null });
    } catch (err) {
      next(err);
    }
  });

  // Upload resume / CV (multiple allowed up to 5 per user, max 5 MB each, private Cloudflare R2 storage)
  router.post(
    '/resume',
    requireAuth,
    resumeUpload.single('resume'),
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

        const useR2 = isR2Configured();
        if (useR2 && detected.mime !== 'application/pdf') {
          throw new AppError(
            400,
            'INVALID_FILE_TYPE',
            'Only valid PDF resumes are allowed'
          );
        }

        const existingCount = await prisma.userResume.count({
          where: { userId: req.user!.id },
        });
        if (existingCount >= MAX_RESUMES_PER_USER) {
          throw new AppError(
            400,
            'RESUME_LIMIT_REACHED',
            `You can upload up to ${MAX_RESUMES_PER_USER} resumes. Delete one to add another.`
          );
        }

        const displayFilename = sanitizeDownloadFilename(
          req.file.originalname,
          detected.ext
        );
        const resumeSize = formatFileSize(req.file.size);

        let storedFilename: string;
        if (useR2) {
          const uploaded = await uploadResumeToR2({
            userId: req.user!.id,
            buffer: req.file.buffer,
            ext: detected.ext,
            contentType: detected.mime,
          });
          storedFilename = uploaded.key;
        } else {
          storedFilename = generateRandomFilename(detected.ext);
          await saveUploadedFile(RESUMES_DIR, storedFilename, req.file.buffer);
        }

        let createdResume: ResumeRow;
        let savedProfile: ProfileCompletionData | null = null;
        try {
          createdResume = await prisma.userResume.create({
            data: {
              userId: req.user!.id,
              storedName: storedFilename,
              displayName: displayFilename,
              fileSize: resumeSize,
              fileData: useR2 ? null : new Uint8Array(req.file.buffer),
            },
          });
          savedProfile = await prisma.userProfile.upsert({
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
          if (useR2) {
            await deleteObjectFromR2(getPrivateBucket(), storedFilename);
          } else {
            await deleteUploadedFile(RESUMES_DIR, storedFilename);
          }
          throw dbErr;
        }

        const resumeRows = await prisma.userResume.findMany({
          where: { userId: req.user!.id },
          orderBy: { createdAt: 'desc' },
        });
        const resumes = formatResumeList(req.user!.id, resumeRows);
        const latest = resumes[0];
        const userMeta =
          req.user!.role === 'recruiter'
            ? await prisma.user.findUnique({
                where: { id: req.user!.id },
                select: {
                  companyName: true,
                  companyWebsite: true,
                  city: true,
                  state: true,
                },
              })
            : null;
        const verified = await verifyUserWhenProfileIsComplete(
          req.user!.id,
          req.user!.verified,
          getProfileCompletionPercent(
            req.user!.name,
            savedProfile,
            resumeRows.length > 0,
            { role: req.user!.role, ...(userMeta ?? {}) }
          )
        );

        res.status(201).json({
          resume: {
            id: createdResume.id,
            displayName: createdResume.displayName,
            fileSize: createdResume.fileSize,
            createdAt: createdResume.createdAt.toISOString(),
            downloadUrl: `/api/profile/resumes/${req.user!.id}/${createdResume.id}`,
          },
          resumes,
          resumeName: latest?.displayName ?? displayFilename,
          resumeSize: latest?.fileSize ?? resumeSize,
          hasResume: true,
          verified,
        });
      } catch (err) {
        next(err);
      }
    }
  );

  // Delete a specific resume owned by the current user
  router.delete(
    '/resumes/:resumeId',
    requireAuth,
    async (req, res, next) => {
      try {
        const resumeId = String(req.params.resumeId ?? '').trim();
        if (!resumeId) {
          throw new AppError(400, 'INVALID_ID', 'Resume ID is required');
        }

        if (resumeId === 'primary') {
          const existingProfile = await prisma.userProfile.findUnique({
            where: { userId: req.user!.id },
            select: { resumeUrl: true },
          });
          if (existingProfile?.resumeUrl) {
            await prisma.userProfile.upsert({
              where: { userId: req.user!.id },
              update: { resumeUrl: '', resumeName: '', resumeSize: '' },
              create: {
                userId: req.user!.id,
                resumeUrl: '',
                resumeName: '',
                resumeSize: '',
              },
            });
            await Promise.all([
              deleteObjectFromR2(getPrivateBucket(), existingProfile.resumeUrl),
              deleteUploadedFile(RESUMES_DIR, existingProfile.resumeUrl),
            ]);
          }
          res.json({
            removed: true,
            resumes: [],
            resumeName: '',
            resumeSize: '',
            hasResume: false,
          });
          return;
        }

        const existing = await prisma.userResume.findFirst({
          where: { id: resumeId, userId: req.user!.id },
        });
        if (!existing) {
          throw new AppError(404, 'FILE_NOT_FOUND', 'Resume not found');
        }

        await prisma.userResume.delete({ where: { id: existing.id } });
        await Promise.all([
          deleteObjectFromR2(getPrivateBucket(), existing.storedName),
          deleteUploadedFile(RESUMES_DIR, existing.storedName),
        ]);

        const remaining = await prisma.userResume.findMany({
          where: { userId: req.user!.id },
          orderBy: { createdAt: 'desc' },
        });
        const nextPrimary = remaining[0];
        await prisma.userProfile.upsert({
          where: { userId: req.user!.id },
          update: {
            resumeUrl: nextPrimary?.storedName ?? '',
            resumeName: nextPrimary?.displayName ?? '',
            resumeSize: nextPrimary?.fileSize ?? '',
          },
          create: {
            userId: req.user!.id,
            resumeUrl: nextPrimary?.storedName ?? '',
            resumeName: nextPrimary?.displayName ?? '',
            resumeSize: nextPrimary?.fileSize ?? '',
          },
        });

        const resumes = formatResumeList(req.user!.id, remaining);
        res.json({
          removed: true,
          resumes,
          resumeName: nextPrimary?.displayName ?? '',
          resumeSize: nextPrimary?.fileSize ?? '',
          hasResume: resumes.length > 0,
        });
      } catch (err) {
        next(err);
      }
    }
  );

  // Remove all own resumes (and legacy profile resume)
  router.delete('/resume', requireAuth, async (req, res, next) => {
    try {
      const [existingRows, existingProfile] = await Promise.all([
        prisma.userResume.findMany({ where: { userId: req.user!.id } }),
        prisma.userProfile.findUnique({
          where: { userId: req.user!.id },
          select: { resumeUrl: true },
        }),
      ]);

      if (existingRows.length > 0) {
        await prisma.userResume.deleteMany({ where: { userId: req.user!.id } });
      }
      await prisma.userProfile.upsert({
        where: { userId: req.user!.id },
        update: { resumeUrl: '', resumeName: '', resumeSize: '' },
        create: {
          userId: req.user!.id,
          resumeUrl: '',
          resumeName: '',
          resumeSize: '',
        },
      });

      const filesToDelete = new Set<string>(
        existingRows.map((r) => r.storedName)
      );
      if (existingProfile?.resumeUrl) {
        filesToDelete.add(existingProfile.resumeUrl);
      }
      const fileNames = Array.from(filesToDelete);
      await Promise.all([
        deleteObjectsFromR2(getPrivateBucket(), fileNames),
        ...fileNames.map((name) => deleteUploadedFile(RESUMES_DIR, name)),
      ]);

      res.json({
        removed: true,
        resumes: [],
        resumeName: '',
        resumeSize: '',
        hasResume: false,
      });
    } catch (err) {
      next(err);
    }
  });

  const handleResumeDownload = async (
    req: Parameters<Parameters<typeof router.get>[1]>[0],
    res: Parameters<Parameters<typeof router.get>[1]>[1],
    next: Parameters<Parameters<typeof router.get>[1]>[2],
    resumeId?: string,
    publicView = false
  ) => {
    try {
      const { userId: targetUserId } = userIdParamSchema.parse(req.params);
      const viewer = req.user;
      const isOwner = viewer?.id === targetUserId;
      if (publicView) {
        const target = await prisma.user.findUnique({
          where: { id: targetUserId },
          select: { status: true, emailVerified: true },
        });
        if (!target || target.status !== 'Active' || target.emailVerified === false) {
          throw new AppError(404, 'NOT_FOUND', 'Resume not found');
        }
      }

      let storedFilename = '';
      let displayFilename = '';

      let dbFileData: Buffer | null = null;
      if (resumeId && resumeId !== 'primary') {
        const row = await prisma.userResume.findFirst({
          where: { id: resumeId, userId: targetUserId },
          select: { storedName: true, displayName: true, fileData: true },
        });
        if (!row) {
          throw new AppError(404, 'FILE_NOT_FOUND', 'Resume not found');
        }
        storedFilename = row.storedName;
        displayFilename = row.displayName;
        dbFileData = row.fileData ? Buffer.from(row.fileData) : null;
      } else {
        const profile = await prisma.userProfile.findUnique({
          where: { userId: targetUserId },
          select: { resumeUrl: true, resumeName: true },
        });
        if (!profile?.resumeUrl) {
          throw new AppError(404, 'FILE_NOT_FOUND', 'Resume not found');
        }
        storedFilename = profile.resumeUrl;
        displayFilename = profile.resumeName;
      }

      if (!isOwner && viewer?.role === 'recruiter') {
        void prisma.userProfile
          .update({
            where: { userId: targetUserId },
            data: { resumeDownloads: { increment: 1 } },
            select: { id: true },
          })
          .catch(() => undefined);
      }

      const ext = path.extname(storedFilename) || '.pdf';
      const safeName = sanitizeDownloadFilename(displayFilename, ext);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="${safeName}"`
      );
      if (isR2Configured()) {
        const remote = await getObjectFromR2(
          getPrivateBucket(),
          storedFilename
        );
        if (remote) {
          res.setHeader('Content-Type', remote.contentType);
          res.send(remote.buffer);
          return;
        }
      }
      if (dbFileData && dbFileData.length > 0) {
        const mime =
          ext.toLowerCase() === '.pdf'
            ? 'application/pdf'
            : ext.toLowerCase() === '.docx'
              ? 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
              : ext.toLowerCase() === '.doc'
                ? 'application/msword'
                : 'application/octet-stream';
        res.setHeader('Content-Type', mime);
        res.send(dbFileData);
        return;
      }

      const targetPath = resolveSafeFilePath(RESUMES_DIR, storedFilename);
      if (!targetPath) {
        throw new AppError(404, 'FILE_NOT_FOUND', 'Resume not found');
      }
      res.sendFile(targetPath, (err) => {
        if (err && !res.headersSent) {
          next(new AppError(404, 'FILE_NOT_FOUND', 'Resume not found'));
        }
      });
    } catch (err) {
      next(err);
    }
  };

  router.get('/public-resumes/:userId/:resumeId', (req, res, next) => {
    void handleResumeDownload(
      req,
      res,
      next,
      String(req.params.resumeId ?? '').trim(),
      true
    );
  });

  router.get('/public-resumes/:userId', (req, res, next) => {
    void handleResumeDownload(req, res, next, undefined, true);
  });

  // Download a resume shown on an authenticated member profile
  router.get('/resumes/:userId/:resumeId', requireAuth, (req, res, next) => {
    void handleResumeDownload(
      req,
      res,
      next,
      String(req.params.resumeId ?? '').trim()
    );
  });

  // Download the primary/legacy resume shown on an authenticated member profile
  router.get('/resumes/:userId', requireAuth, (req, res, next) => {
    void handleResumeDownload(req, res, next);
  });

  return router;
}
