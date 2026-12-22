import { hashPassword, verifyPassword } from './auth.js';
import { prisma } from './prisma.js';

export async function ensureAdminFromEnv(): Promise<void> {
  const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD;

  await prisma.platformSetting.upsert({
    where: { id: 1 },
    update: {},
    create: {
      id: 1,
      autoApproveJobs: true,
      maintenanceMode: false,
      announcementBanner: '',
    },
  });

  if (!adminEmail || !adminPassword) {
    return;
  }
  if (adminPassword.length < 8) {
    console.warn(
      'Admin bootstrap skipped: ADMIN_PASSWORD must be at least 8 characters.'
    );
    return;
  }

  const existing = await prisma.user.findUnique({
    where: { email: adminEmail },
    select: {
      id: true,
      role: true,
      status: true,
      verified: true,
      emailVerified: true,
      passwordHash: true,
    },
  });

  if (existing) {
    if (existing.role !== 'admin') {
      console.warn(
        `Admin bootstrap skipped: ${adminEmail} already exists as ${existing.role}.`
      );
      return;
    }

    const passwordMatches = await verifyPassword(
      adminPassword,
      existing.passwordHash
    );
    const needsSync =
      !passwordMatches ||
      existing.status !== 'Active' ||
      !existing.verified ||
      !existing.emailVerified;

    if (!needsSync) {
      return;
    }

    const nextPasswordHash = passwordMatches
      ? existing.passwordHash
      : await hashPassword(adminPassword);

    await prisma.user.update({
      where: { id: existing.id },
      data: {
        passwordHash: nextPasswordHash,
        status: 'Active',
        verified: true,
        emailVerified: true,
        ...(!passwordMatches ? { tokenVersion: { increment: 1 } } : {}),
      },
    });
    console.log(`Admin account synced from environment: ${adminEmail}`);
    return;
  }

  const passwordHash = await hashPassword(adminPassword);
  const joinedAt = new Date().toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  await prisma.user.create({
    data: {
      name: 'MileHunt Admin',
      email: adminEmail,
      passwordHash,
      role: 'admin',
      status: 'Active',
      verified: true,
      emailVerified: true,
      city: '',
      joinedAt,
    },
  });

  console.log(`Admin account created from environment: ${adminEmail}`);
}
