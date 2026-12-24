import 'dotenv/config';
import { prisma } from '../src/lib/prisma.js';
import { detectImageType, detectResumeType } from '../src/lib/fileValidation.js';
import {
  getPrivateBucket,
  getPublicBucket,
  isR2Configured,
  uploadAvatarToR2,
  uploadCompanyLogoToR2,
  uploadResumeToR2,
} from '../src/lib/r2Storage.js';

const DRY_RUN = process.argv.includes('--dry-run');

async function migrateAvatars() {
  const rows = await prisma.userProfile.findMany({
    where: { photoData: { not: null } },
    select: {
      id: true,
      userId: true,
      photoData: true,
    },
  });

  console.log(`Found ${rows.length} profile avatar(s) stored in PostgreSQL.`);
  let migrated = 0;
  let skipped = 0;

  for (const row of rows) {
    if (!row.photoData || row.photoData.length === 0) {
      skipped += 1;
      continue;
    }
    const buffer = Buffer.from(row.photoData);
    const detected = detectImageType(buffer);
    if (!detected) {
      console.warn(`Skipping avatar for user ${row.userId}: unrecognized image format.`);
      skipped += 1;
      continue;
    }
    if (DRY_RUN) {
      console.log(`[dry-run] Would upload avatar for user ${row.userId} (${buffer.length} bytes, ${detected.mime})`);
      migrated += 1;
      continue;
    }

    const uploaded = await uploadAvatarToR2({
      userId: row.userId,
      buffer,
      ext: detected.ext,
      contentType: detected.mime,
    });

    await prisma.$transaction([
      prisma.user.update({
        where: { id: row.userId },
        data: { avatarUrl: uploaded.url },
      }),
      prisma.userProfile.update({
        where: { id: row.id },
        data: { photoData: null, photoUrl: '' },
      }),
    ]);

    console.log(`Migrated avatar for user ${row.userId} -> ${uploaded.key}`);
    migrated += 1;
  }

  console.log(`Avatars summary: migrated=${migrated}, skipped=${skipped}`);
}

async function migrateResumes() {
  const rows = await prisma.userResume.findMany({
    where: { fileData: { not: null } },
    select: {
      id: true,
      userId: true,
      storedName: true,
      displayName: true,
      fileData: true,
    },
  });

  console.log(`Found ${rows.length} resume(s) stored in PostgreSQL.`);
  let migrated = 0;
  let skipped = 0;

  for (const row of rows) {
    if (!row.fileData || row.fileData.length === 0) {
      skipped += 1;
      continue;
    }
    const buffer = Buffer.from(row.fileData);
    const detected = detectResumeType(buffer);
    if (!detected || detected.mime !== 'application/pdf') {
      console.warn(
        `Skipping resume ${row.id} (user ${row.userId}, "${row.displayName}"): only PDF resumes are migrated.`
      );
      skipped += 1;
      continue;
    }
    if (DRY_RUN) {
      console.log(`[dry-run] Would upload resume ${row.id} for user ${row.userId} (${buffer.length} bytes)`);
      migrated += 1;
      continue;
    }

    const uploaded = await uploadResumeToR2({
      userId: row.userId,
      buffer,
      ext: detected.ext,
      contentType: detected.mime,
    });

    await prisma.$transaction([
      prisma.userResume.update({
        where: { id: row.id },
        data: {
          storedName: uploaded.key,
          fileData: null,
        },
      }),
      prisma.userProfile.updateMany({
        where: { userId: row.userId, resumeUrl: row.storedName },
        data: { resumeUrl: uploaded.key },
      }),
    ]);

    console.log(`Migrated resume ${row.id} (user ${row.userId}) -> ${uploaded.key}`);
    migrated += 1;
  }

  console.log(`Resumes summary: migrated=${migrated}, skipped=${skipped}`);
}

async function migrateCompanyLogos() {
  const rows = await prisma.companyLogo.findMany({
    select: {
      id: true,
      mimeType: true,
      data: true,
    },
  });

  console.log(`Found ${rows.length} company logo(s) stored in PostgreSQL.`);
  let migrated = 0;
  let skipped = 0;

  for (const row of rows) {
    const buffer = Buffer.from(row.data);
    const detected = detectImageType(buffer);
    if (!detected) {
      console.warn(`Skipping company logo ${row.id}: unrecognized image format.`);
      skipped += 1;
      continue;
    }
    const oldUrl = `/api/jobs/company-logo/${row.id}`;
    if (DRY_RUN) {
      console.log(`[dry-run] Would upload company logo ${row.id} (${buffer.length} bytes, ${detected.mime})`);
      migrated += 1;
      continue;
    }

    const uploaded = await uploadCompanyLogoToR2({
      buffer,
      ext: detected.ext,
      contentType: detected.mime,
    });

    await prisma.job.updateMany({
      where: { companyLogoUrl: oldUrl },
      data: { companyLogoUrl: uploaded.url },
    });

    await prisma.companyLogo.delete({ where: { id: row.id } });
    console.log(`Migrated company logo ${row.id} -> ${uploaded.key}`);
    migrated += 1;
  }

  console.log(`Company logos summary: migrated=${migrated}, skipped=${skipped}`);
}

async function main() {
  if (!isR2Configured()) {
    console.error('Missing R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, or R2_BUCKET/R2_PRIVATE_BUCKET.');
    process.exit(1);
  }
  console.log(`Starting media migration to Cloudflare R2${DRY_RUN ? ' (DRY RUN)' : ''}...`);
  console.log(`Public bucket (avatars & company logos): ${getPublicBucket()}`);
  console.log(`Private bucket (resumes): ${getPrivateBucket()}`);

  await migrateAvatars();
  await migrateResumes();
  await migrateCompanyLogos();
  console.log('Done.');
}

main()
  .catch((err) => {
    console.error('Migration failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
