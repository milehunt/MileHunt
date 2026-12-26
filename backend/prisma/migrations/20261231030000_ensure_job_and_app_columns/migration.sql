-- Ensure Job, CompanyLogo, Application, and UserResume columns/tables exist (safe & idempotent)
ALTER TABLE "Job" ADD COLUMN IF NOT EXISTS "companyLogoUrl" TEXT;
ALTER TABLE "Job" ADD COLUMN IF NOT EXISTS "salaryNegotiable" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Job" ADD COLUMN IF NOT EXISTS "hr_email" TEXT;
ALTER TABLE "Job" ADD COLUMN IF NOT EXISTS "slug" TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS "Job_slug_key" ON "Job"("slug");

CREATE TABLE IF NOT EXISTS "CompanyLogo" (
    "id" UUID NOT NULL,
    "mimeType" TEXT NOT NULL,
    "data" BYTEA NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CompanyLogo_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "Application" ADD COLUMN IF NOT EXISTS "interviewAt" TIMESTAMP(3);
ALTER TABLE "Application" ADD COLUMN IF NOT EXISTS "interviewUrl" TEXT;
ALTER TABLE "Application" ADD COLUMN IF NOT EXISTS "interviewNote" TEXT;

ALTER TABLE "UserResume" ADD COLUMN IF NOT EXISTS "fileData" BYTEA;
