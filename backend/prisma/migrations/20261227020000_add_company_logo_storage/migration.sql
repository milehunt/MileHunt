CREATE TABLE "CompanyLogo" (
    "id" UUID NOT NULL,
    "mimeType" TEXT NOT NULL,
    "data" BYTEA NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CompanyLogo_pkey" PRIMARY KEY ("id")
);
