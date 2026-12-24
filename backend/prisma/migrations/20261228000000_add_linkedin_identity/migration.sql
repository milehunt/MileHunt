ALTER TABLE "User"
  ALTER COLUMN "passwordHash" DROP NOT NULL,
  ADD COLUMN "linkedinId" TEXT,
  ADD COLUMN "authProvider" TEXT NOT NULL DEFAULT 'local';

CREATE UNIQUE INDEX "User_linkedinId_key" ON "User"("linkedinId");
