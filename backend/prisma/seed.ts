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

  const adminUser = await prisma.user.upsert({
    where: { email: adminEmail },
    update: {
      passwordHash: adminPasswordHash,
      role: 'admin',
      status: 'Active',
      verified: true,
      emailVerified: true,
    },
    create: {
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
