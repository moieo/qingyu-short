-- Add domain_id column
ALTER TABLE "short_urls" ADD COLUMN "domain_id" TEXT;

-- Backfill domain_id from domain names
UPDATE "short_urls"
SET "domain_id" = (SELECT "id" FROM "domains" WHERE "domains"."domain" = "short_urls"."domain")
WHERE "domain" IS NOT NULL;

-- Drop old unique constraint
ALTER TABLE "short_urls" DROP CONSTRAINT IF EXISTS "short_urls_domain_short_code_key";

-- Add new unique constraint
CREATE UNIQUE INDEX "short_urls_domain_id_short_code_key" ON "short_urls"("domain_id", "short_code");
ALTER TABLE "short_urls" ADD CONSTRAINT "short_urls_domain_id_short_code_key" UNIQUE USING INDEX "short_urls_domain_id_short_code_key";

-- Add foreign key
ALTER TABLE "short_urls" ADD CONSTRAINT "short_urls_domain_id_fkey" FOREIGN KEY ("domain_id") REFERENCES "domains"("id") ON DELETE SET NULL ON UPDATE SET NULL;

-- Drop old columns
ALTER TABLE "short_urls" DROP COLUMN "domain",
DROP COLUMN "domain_https";
