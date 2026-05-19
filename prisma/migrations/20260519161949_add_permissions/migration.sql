-- 先填充已有的 NULL name
UPDATE "short_urls" SET "name" = '' WHERE "name" IS NULL;

-- AlterTable
ALTER TABLE "short_urls" ALTER COLUMN "name" SET NOT NULL,
ALTER COLUMN "name" SET DEFAULT '';

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "can_custom_code" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "can_set_expiration" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "can_set_max_visits" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "can_set_numeric_pwd" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "can_set_password" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "can_set_text_pwd" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "max_expiration_days" INTEGER,
ADD COLUMN     "max_visits_limit" INTEGER;
