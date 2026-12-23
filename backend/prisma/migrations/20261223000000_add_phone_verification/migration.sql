-- AlterTable
ALTER TABLE "User" ADD COLUMN "phone_number" TEXT;
ALTER TABLE "User" ADD COLUMN "is_phone_verified" BOOLEAN NOT NULL DEFAULT false;
