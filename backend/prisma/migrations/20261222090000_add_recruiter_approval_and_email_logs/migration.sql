-- CreateEnum
CREATE TYPE "RecruiterApprovalStatus" AS ENUM ('pending_email', 'pending_approval', 'approved', 'rejected', 'suspended');

-- AlterTable
ALTER TABLE "User"
ADD COLUMN "approvalStatus" "RecruiterApprovalStatus" NOT NULL DEFAULT 'approved',
ADD COLUMN "companyName" TEXT NOT NULL DEFAULT '',
ADD COLUMN "companyWebsite" TEXT NOT NULL DEFAULT '',
ADD COLUMN "rejectionReason" TEXT NOT NULL DEFAULT '',
ADD COLUMN "requestedAt" TIMESTAMP(3),
ADD COLUMN "approvedAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "EmailLog" (
    "id" TEXT NOT NULL,
    "to" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "template" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'sent',
    "error" TEXT NOT NULL DEFAULT '',
    "bodyHtml" TEXT NOT NULL DEFAULT '',
    "bodyText" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EmailLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "EmailLog_createdAt_idx" ON "EmailLog"("createdAt");
