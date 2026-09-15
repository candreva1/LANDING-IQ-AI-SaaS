ALTER TABLE "products"
  ADD COLUMN IF NOT EXISTS "description" text,
  ADD COLUMN IF NOT EXISTS "sku" text,
  ADD COLUMN IF NOT EXISTS "category" text,
  ADD COLUMN IF NOT EXISTS "currency" text NOT NULL DEFAULT 'DZD',
  ADD COLUMN IF NOT EXISTS "benefits" jsonb NOT NULL DEFAULT '[]'::jsonb;

ALTER TABLE "orders"
  ADD COLUMN IF NOT EXISTS "store_id" integer,
  ADD COLUMN IF NOT EXISTS "page_id" integer,
  ADD COLUMN IF NOT EXISTS "product_id" integer,
  ADD COLUMN IF NOT EXISTS "product_name_snapshot" text,
  ADD COLUMN IF NOT EXISTS "quantity" integer NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS "unit_price" real NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "subtotal" real NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "currency" text NOT NULL DEFAULT 'DZD',
  ADD COLUMN IF NOT EXISTS "payment_method" text NOT NULL DEFAULT 'cash_on_delivery',
  ADD COLUMN IF NOT EXISTS "wilaya" text,
  ADD COLUMN IF NOT EXISTS "commune" text,
  ADD COLUMN IF NOT EXISTS "address" text,
  ADD COLUMN IF NOT EXISTS "notes" text,
  ADD COLUMN IF NOT EXISTS "idempotency_key" text,
  ADD COLUMN IF NOT EXISTS "updated_at" timestamptz NOT NULL DEFAULT now();

DO $$ BEGIN
  ALTER TABLE "orders" ADD CONSTRAINT "orders_store_id_stores_id_fk"
    FOREIGN KEY ("store_id") REFERENCES "stores"("id") ON DELETE SET NULL;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE "orders" ADD CONSTRAINT "orders_page_id_store_pages_id_fk"
    FOREIGN KEY ("page_id") REFERENCES "store_pages"("id") ON DELETE SET NULL;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE "orders" ADD CONSTRAINT "orders_product_id_products_id_fk"
    FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE SET NULL;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
CREATE UNIQUE INDEX IF NOT EXISTS "orders_merchant_idempotency_idx"
  ON "orders" ("merchant_id", "idempotency_key");
CREATE INDEX IF NOT EXISTS "customers_merchant_phone_idx"
  ON "customers" ("merchant_id", "phone");

ALTER TABLE "ai_usage"
  ADD COLUMN IF NOT EXISTS "store_id" integer,
  ADD COLUMN IF NOT EXISTS "page_id" integer,
  ADD COLUMN IF NOT EXISTS "latency_ms" integer,
  ADD COLUMN IF NOT EXISTS "error_code" text,
  ADD COLUMN IF NOT EXISTS "error_message" text;

DO $$ BEGIN
  ALTER TABLE "ai_usage" ADD CONSTRAINT "ai_usage_store_id_stores_id_fk"
    FOREIGN KEY ("store_id") REFERENCES "stores"("id") ON DELETE SET NULL;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE "ai_usage" ADD CONSTRAINT "ai_usage_page_id_store_pages_id_fk"
    FOREIGN KEY ("page_id") REFERENCES "store_pages"("id") ON DELETE SET NULL;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS "media_assets" (
  "id" serial PRIMARY KEY,
  "merchant_id" integer NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "store_id" integer REFERENCES "stores"("id") ON DELETE SET NULL,
  "product_id" integer REFERENCES "products"("id") ON DELETE SET NULL,
  "object_path" text NOT NULL UNIQUE,
  "original_name" text NOT NULL,
  "mime_type" text NOT NULL,
  "size_bytes" integer NOT NULL,
  "checksum" text,
  "created_at" timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS "media_assets_merchant_idx" ON "media_assets" ("merchant_id");
CREATE INDEX IF NOT EXISTS "media_assets_product_idx" ON "media_assets" ("product_id");