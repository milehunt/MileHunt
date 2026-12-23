ALTER TABLE "Application" ADD COLUMN "interviewSessionId" TEXT;
ALTER TABLE "InterviewEvent" ADD COLUMN "sessionId" TEXT;
DROP INDEX "InterviewEvent_applicationId_id_idx";
CREATE INDEX "InterviewEvent_applicationId_sessionId_id_idx"
ON "InterviewEvent"("applicationId", "sessionId", "id");
