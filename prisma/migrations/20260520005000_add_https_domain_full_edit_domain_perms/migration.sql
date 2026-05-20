-- AlterTable: Add enable_https to domains
ALTER TABLE "domains" ADD COLUMN "enable_https" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable: Add can_full_edit and allowed_domains to users
ALTER TABLE "users" ADD COLUMN "can_full_edit" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "users" ADD COLUMN "allowed_domains" TEXT;
ALTER TABLE short_urls ADD COLUMN IF NOT EXISTS domain_https BOOLEAN NOT NULL DEFAULT true;
