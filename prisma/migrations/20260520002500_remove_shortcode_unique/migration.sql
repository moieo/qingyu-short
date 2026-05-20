-- Drop the unique constraint on short_code
ALTER TABLE "short_urls" DROP CONSTRAINT IF EXISTS "short_urls_short_code_key";
DROP INDEX IF EXISTS "short_urls_short_code_key";

-- Add compound unique index on (domain, short_code)
CREATE UNIQUE INDEX "short_urls_domain_short_code_key" ON "short_urls" (COALESCE(domain, ''), short_code);
