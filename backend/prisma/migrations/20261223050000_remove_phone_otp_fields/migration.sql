-- Preserve verification for accounts that had already completed phone OTP.
UPDATE "User"
SET "verified" = TRUE
WHERE "is_phone_verified" = TRUE;

ALTER TABLE "User"
DROP COLUMN "phone_number",
DROP COLUMN "is_phone_verified";
