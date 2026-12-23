CREATE TABLE "InterviewEvent" (
    "id" SERIAL NOT NULL,
    "applicationId" TEXT NOT NULL,
    "senderId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "payload" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "InterviewEvent_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "InterviewEvent_applicationId_id_idx" ON "InterviewEvent"("applicationId", "id");

ALTER TABLE "InterviewEvent" ADD CONSTRAINT "InterviewEvent_applicationId_fkey"
FOREIGN KEY ("applicationId") REFERENCES "Application"("id") ON DELETE CASCADE ON UPDATE CASCADE;
