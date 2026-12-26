-- Catch-up idempotent migration ensuring all remaining enums, tables, and columns exist
ALTER TYPE "UserRole" ADD VALUE IF NOT EXISTS 'employee';
ALTER TYPE "ReportTargetType" ADD VALUE IF NOT EXISTS 'Bug';

CREATE TABLE IF NOT EXISTS "SiteVisitor" (
    "id" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "SiteVisitor_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "Report" ADD COLUMN IF NOT EXISTS "reporterId" TEXT;
CREATE INDEX IF NOT EXISTS "Report_reporterId_idx" ON "Report"("reporterId");

ALTER TABLE "Application" ADD COLUMN IF NOT EXISTS "interviewSessionId" TEXT;

CREATE TABLE IF NOT EXISTS "InterviewEvent" (
    "id" SERIAL NOT NULL,
    "applicationId" TEXT NOT NULL,
    "sessionId" TEXT,
    "senderId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "payload" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "InterviewEvent_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "InterviewEvent_applicationId_sessionId_id_idx"
    ON "InterviewEvent"("applicationId", "sessionId", "id");

CREATE UNIQUE INDEX IF NOT EXISTS "User_googleId_key" ON "User"("googleId");
CREATE UNIQUE INDEX IF NOT EXISTS "User_linkedinId_key" ON "User"("linkedinId");

CREATE TABLE IF NOT EXISTS "EmailLog" (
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
CREATE INDEX IF NOT EXISTS "EmailLog_createdAt_idx" ON "EmailLog"("createdAt");

CREATE TABLE IF NOT EXISTS "Message" (
    "id" TEXT NOT NULL,
    "senderId" TEXT NOT NULL,
    "recipientId" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "readAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Message_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "Message_senderId_recipientId_createdAt_idx"
    ON "Message"("senderId", "recipientId", "createdAt");
CREATE INDEX IF NOT EXISTS "Message_recipientId_readAt_idx"
    ON "Message"("recipientId", "readAt");

DO $$ BEGIN
    CREATE TYPE "ConnectionStatus" AS ENUM ('pending', 'accepted', 'rejected');
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS "Connection" (
    "id" TEXT NOT NULL,
    "requesterId" TEXT NOT NULL,
    "recipientId" TEXT NOT NULL,
    "status" "ConnectionStatus" NOT NULL DEFAULT 'pending',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Connection_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "Connection_requesterId_recipientId_key"
    ON "Connection"("requesterId", "recipientId");
CREATE INDEX IF NOT EXISTS "Connection_requesterId_status_idx"
    ON "Connection"("requesterId", "status");
CREATE INDEX IF NOT EXISTS "Connection_recipientId_status_idx"
    ON "Connection"("recipientId", "status");
