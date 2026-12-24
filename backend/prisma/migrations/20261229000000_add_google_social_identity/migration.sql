ALTER TABLE "User"
  ADD COLUMN "googleId" TEXT;

UPDATE "User" AS user_row
SET "googleId" = (
  SELECT oauth_account."providerUserId"
  FROM "OAuthAccount" AS oauth_account
  WHERE oauth_account."userId" = user_row."id"
    AND oauth_account."provider" = 'google'
  ORDER BY oauth_account."createdAt", oauth_account."id"
  LIMIT 1
)
WHERE EXISTS (
  SELECT 1
  FROM "OAuthAccount" AS oauth_account
  WHERE oauth_account."userId" = user_row."id"
    AND oauth_account."provider" = 'google'
);

CREATE UNIQUE INDEX "User_googleId_key" ON "User"("googleId");
