import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD;

  if (!adminEmail) {
    throw new Error('ADMIN_EMAIL must be set in .env to seed the admin account.');
  }
  if (!adminPassword || adminPassword.length < 8) {
    throw new Error(
      'ADMIN_PASSWORD must be set in .env (at least 8 characters) to seed the admin account.'
    );
  }

  const adminPasswordHash = await bcrypt.hash(adminPassword, 12);
  const joinedAt = new Date().toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  const existingUser = await prisma.user.findUnique({
    where: { email: adminEmail },
    select: { id: true, role: true },
  });
  if (existingUser && existingUser.role !== 'admin') {
    throw new Error(
      `Refusing to escalate existing non-admin account (${adminEmail}) to admin.`
    );
  }

  const adminUser = existingUser
    ? await prisma.user.update({
        where: { id: existingUser.id },
        data: {
          passwordHash: adminPasswordHash,
          status: 'Active',
          verified: true,
          emailVerified: true,
          tokenVersion: { increment: 1 },
        },
      })
    : await prisma.user.create({
        data: {
          name: 'MileHunt Admin',
          email: adminEmail,
          passwordHash: adminPasswordHash,
          role: 'admin',
          status: 'Active',
          verified: true,
          emailVerified: true,
          city: '',
          joinedAt,
        },
      });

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

  console.log(
    `Seeded MileHunt database (admin: ${adminUser.email}, default platform settings created).`
  );
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
