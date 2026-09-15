import { createInsertSchema } from "drizzle-zod";
import { index, integer, jsonb, pgTable, serial, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import { z } from "zod/v4";
import { usersTable } from "./users";
import { templateVersionsTable } from "./template-versions";

export const storesTable = pgTable(
  "stores",
  {
    id: serial("id").primaryKey(),
    merchantId: integer("merchant_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    slug: text("slug").notNull(),
    status: text("status").notNull().default("draft"),
    templateVersionId: integer("template_version_id").references(() => templateVersionsTable.id, {
      onDelete: "restrict",
    }),
    templateManifest: jsonb("template_manifest"),
    themeConfig: jsonb("theme_config").notNull().default({}),
    metadataTitle: text("metadata_title"),
    metadataDescription: text("metadata_description"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
  },
  (table) => ({
    merchantSlug: uniqueIndex("stores_merchant_slug_idx").on(table.merchantId, table.slug),
    publicSlug: uniqueIndex("stores_public_slug_idx").on(table.slug),
    templateVersionIdx: index("stores_template_version_idx").on(table.templateVersionId),
  }),
);

export const insertStoreSchema = createInsertSchema(storesTable).omit({
  id: true,
  merchantId: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertStore = z.infer<typeof insertStoreSchema>;
export type Store = typeof storesTable.$inferSelect;