-- AlterTable
ALTER TABLE "Job" ADD COLUMN "hr_email" TEXT;
ALTER TABLE "Job" ADD COLUMN "slug" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "Job_slug_key" ON "Job"("slug");
