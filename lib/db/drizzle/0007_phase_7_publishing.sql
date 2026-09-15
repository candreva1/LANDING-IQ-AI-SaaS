ALTER TABLE "domains"
  ADD COLUMN IF NOT EXISTS "verification_token" text,
  ADD COLUMN IF NOT EXISTS "verified_at" timestamptz,
  ADD COLUMN IF NOT EXISTS "updated_at" timestamptz NOT NULL DEFAULT now();

CREATE UNIQUE INDEX IF NOT EXISTS "domains_name_unique_idx" ON "domains" ("name");
CREATE INDEX IF NOT EXISTS "domains_store_idx" ON "domains" ("store_id");
CREATE UNIQUE INDEX IF NOT EXISTS "stores_public_slug_idx" ON "stores" ("slug");