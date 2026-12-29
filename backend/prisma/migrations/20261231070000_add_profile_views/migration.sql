-- Track recruiter views of seeker profiles (safe & idempotent)
CREATE TABLE IF NOT EXISTS "ProfileView" (
    "id" TEXT NOT NULL,
    "recruiterId" TEXT NOT NULL,
    "candidateId" TEXT NOT NULL,
    "viewedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProfileView_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "ProfileView_recruiterId_candidateId_key"
    ON "ProfileView"("recruiterId", "candidateId");

CREATE INDEX IF NOT EXISTS "ProfileView_candidateId_viewedAt_idx"
    ON "ProfileView"("candidateId", "viewedAt");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'ProfileView_recruiterId_fkey'
  ) THEN
    ALTER TABLE "ProfileView"
      ADD CONSTRAINT "ProfileView_recruiterId_fkey"
      FOREIGN KEY ("recruiterId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'ProfileView_candidateId_fkey'
  ) THEN
    ALTER TABLE "ProfileView"
      ADD CONSTRAINT "ProfileView_candidateId_fkey"
      FOREIGN KEY ("candidateId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;
