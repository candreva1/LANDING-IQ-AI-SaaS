CREATE TABLE "store_pages" (
	"id" serial PRIMARY KEY NOT NULL,
	"store_id" integer NOT NULL,
	"title" text NOT NULL,
	"slug" text NOT NULL,
	"page_type" text DEFAULT 'page' NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"is_home" boolean DEFAULT false NOT NULL,
	"config" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "stores" ADD COLUMN "template_version_id" integer;--> statement-breakpoint
ALTER TABLE "stores" ADD COLUMN "template_manifest" jsonb;--> statement-breakpoint
ALTER TABLE "stores" ADD COLUMN "theme_config" jsonb DEFAULT '{}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "stores" ADD COLUMN "metadata_title" text;--> statement-breakpoint
ALTER TABLE "stores" ADD COLUMN "metadata_description" text;--> statement-breakpoint
ALTER TABLE "store_pages" ADD CONSTRAINT "store_pages_store_id_stores_id_fk" FOREIGN KEY ("store_id") REFERENCES "public"."stores"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "store_pages_store_slug_idx" ON "store_pages" USING btree ("store_id","slug");--> statement-breakpoint
CREATE INDEX "store_pages_store_position_idx" ON "store_pages" USING btree ("store_id","position");--> statement-breakpoint
ALTER TABLE "stores" ADD CONSTRAINT "stores_template_version_id_template_versions_id_fk" FOREIGN KEY ("template_version_id") REFERENCES "public"."template_versions"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "stores_template_version_idx" ON "stores" USING btree ("template_version_id");