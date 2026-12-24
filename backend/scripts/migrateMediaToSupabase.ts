import 'dotenv/config';
import { prisma } from '../src/lib/prisma.js';
import { detectImageType, detectResumeType } from '../src/lib/fileValidation.js';
import {
  getAvatarBucket,
  getResumeBucket,
  isSupabaseStorageConfigured,
  uploadAvatarToSupabase,
  uploadResumeToSupabase,
} from '../src/lib/supabaseStorage.js';

const DRY_RUN = process.argv.includes('--dry-run');

async function migrateAvatars() {
  const rows = await prisma.userProfile.findMany({
    where: { photoData: { not: null } },
    select: {
      id: true,
      userId: true,
      photoUrl: true,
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
      console.log(`[dry-run] Would upload avatar for user ${row.userId} (${buffer.length} bytes, ${detected.mime}) to bucket "${getAvatarBucket()}"`);
      migrated += 1;
      continue;
    }

    const uploaded = await uploadAvatarToSupabase({
      userId: row.userId,
      buffer,
      ext: detected.ext,
      contentType: detected.mime,
    });

    await prisma.$transaction([
      prisma.user.update({
        where: { id: row.userId },
        data: { avatarUrl: uploaded.publicUrl },
      }),
      prisma.userProfile.update({
        where: { id: row.id },
        data: { photoData: null, photoUrl: '' },
      }),
    ]);

    console.log(`Migrated avatar for user ${row.userId} -> ${uploaded.objectPath}`);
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
        `Skipping resume ${row.id} (user ${row.userId}, "${row.displayName}"): bucket "${getResumeBucket()}" only allows application/pdf.`
      );
      skipped += 1;
      continue;
    }
    if (DRY_RUN) {
      console.log(`[dry-run] Would upload resume ${row.id} for user ${row.userId} (${buffer.length} bytes) to bucket "${getResumeBucket()}"`);
      migrated += 1;
      continue;
    }

    const uploaded = await uploadResumeToSupabase({
      userId: row.userId,
      buffer,
      ext: detected.ext,
      contentType: detected.mime,
    });

    await prisma.$transaction([
      prisma.userResume.update({
        where: { id: row.id },
        data: {
          storedName: uploaded.objectPath,
          fileData: null,
        },
      }),
      prisma.userProfile.updateMany({
        where: { userId: row.userId, resumeUrl: row.storedName },
        data: { resumeUrl: uploaded.objectPath },
      }),
    ]);

    console.log(`Migrated resume ${row.id} (user ${row.userId}) -> ${uploaded.objectPath}`);
    migrated += 1;
  }

  console.log(`Resumes summary: migrated=${migrated}, skipped=${skipped}`);
}

async function main() {
  if (!isSupabaseStorageConfigured()) {
    console.error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in environment.');
    process.exit(1);
  }
  console.log(
    `Starting media migration to Supabase Storage${DRY_RUN ? ' (DRY RUN)' : ''}...`
  );
  console.log(`Avatar bucket: ${getAvatarBucket()}`);
  console.log(`Resume bucket: ${getResumeBucket()}`);

  await migrateAvatars();
  await migrateResumes();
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
