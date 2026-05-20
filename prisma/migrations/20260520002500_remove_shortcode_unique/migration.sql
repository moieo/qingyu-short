-- Drop the unique constraint on short_code
ALTER TABLE "short_urls" DROP CONSTRAINT "short_urls_short_code_key";

-- Add compound unique index on (domain, short_code)
-- COALESCE treats NULL domain as empty string for uniqueness
CREATE UNIQUE INDEX "short_urls_domain_short_code_key" ON "short_urls" (COALESCE(domain, ''), short_code);

-- Update Prisma migration tracking
INSERT INTO "_prisma_migrations" (id, checksum, finished_at, migration_name, logs, rolled_back_at, started_at, applied_steps_count)
VALUES (gen_random_uuid()::text, '', NOW(), '20260520002500_remove_shortcode_unique', NULL, NULL, NOW(), 0);
