ALTER TABLE "Report"
  ADD COLUMN "reporterId" TEXT;

UPDATE "Report" AS report_row
SET "reporterId" = matching_user."id"
FROM "User" AS matching_user
WHERE report_row."reportedBy" = matching_user."name"
  AND (
    SELECT COUNT(*)
    FROM "User" AS same_name_user
    WHERE same_name_user."name" = report_row."reportedBy"
  ) = 1;

CREATE INDEX "Report_reporterId_idx" ON "Report"("reporterId");

ALTER TABLE "Report"
  ADD CONSTRAINT "Report_reporterId_fkey"
  FOREIGN KEY ("reporterId") REFERENCES "User"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;
