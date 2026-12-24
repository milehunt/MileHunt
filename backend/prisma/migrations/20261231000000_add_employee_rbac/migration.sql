ALTER TYPE "UserRole" ADD VALUE 'employee';

ALTER TABLE "User"
ADD COLUMN "permissions" JSONB NOT NULL DEFAULT '[]'::jsonb,
ADD COLUMN "isActive" BOOLEAN NOT NULL DEFAULT true;
