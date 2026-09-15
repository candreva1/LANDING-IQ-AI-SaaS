ALTER TABLE "pixels"
  ADD COLUMN IF NOT EXISTS "store_id" integer;

DO $$ BEGIN
  ALTER TABLE "pixels"
    ADD CONSTRAINT "pixels_store_id_stores_id_fk"
    FOREIGN KEY ("store_id") REFERENCES "public"."stores"("id") ON DELETE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

CREATE INDEX IF NOT EXISTS "pixels_store_idx" ON "pixels" ("store_id");

ALTER TABLE "pixels"
  DROP CONSTRAINT IF EXISTS "pixels_merchant_id_unique";
DROP INDEX IF EXISTS "pixels_store_idx";
CREATE UNIQUE INDEX IF NOT EXISTS "pixels_merchant_store_idx" ON "pixels" ("merchant_id", "store_id");