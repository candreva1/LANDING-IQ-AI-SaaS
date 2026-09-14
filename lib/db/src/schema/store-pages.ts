import { createInsertSchema } from "drizzle-zod";
import { boolean, index, integer, jsonb, pgTable, serial, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import { z } from "zod/v4";
import { storesTable } from "./stores";

export const storePagesTable = pgTable(
  "store_pages",
  {
    id: serial("id").primaryKey(),
    storeId: integer("store_id")
      .notNull()
      .references(() => storesTable.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    slug: text("slug").notNull(),
    pageType: text("page_type").notNull().default("page"),
    position: integer("position").notNull().default(0),
    status: text("status").notNull().default("draft"),
    isHome: boolean("is_home").notNull().default(false),
    config: jsonb("config").notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => ({
    storeSlug: uniqueIndex("store_pages_store_slug_idx").on(table.storeId, table.slug),
    storePosition: index("store_pages_store_position_idx").on(table.storeId, table.position),
  }),
);

export const insertStorePageSchema = createInsertSchema(storePagesTable).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertStorePage = z.infer<typeof insertStorePageSchema>;
export type StorePage = typeof storePagesTable.$inferSelect;