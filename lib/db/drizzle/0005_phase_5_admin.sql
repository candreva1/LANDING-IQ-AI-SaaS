DO $$ BEGIN
  CREATE TYPE "public"."user_status" AS ENUM('active', 'suspended');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
ALTER TABLE "users"
  ADD COLUMN IF NOT EXISTS "status" "user_status" NOT NULL DEFAULT 'active';
CREATE INDEX IF NOT EXISTS "users_status_idx" ON "users" ("status");