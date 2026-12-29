import { prisma } from './prisma.js';

export async function recordRecruiterProfileView(params: {
  viewer: { id: string; role: string } | null | undefined;
  target: { id: string; role: string };
}): Promise<boolean> {
  const { viewer, target } = params;
  if (
    !viewer ||
    viewer.role !== 'recruiter' ||
    target.role !== 'seeker' ||
    viewer.id === target.id
  ) {
    return false;
  }

  try {
    await prisma.profileView.upsert({
      where: {
        recruiterId_candidateId: {
          recruiterId: viewer.id,
          candidateId: target.id,
        },
      },
      update: { viewedAt: new Date() },
      create: {
        recruiterId: viewer.id,
        candidateId: target.id,
      },
      select: { id: true },
    });
    return true;
  } catch (err) {
    console.warn('Could not record profile view:', err);
    return false;
  }
}
