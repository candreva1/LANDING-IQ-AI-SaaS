import { createInsertSchema } from "drizzle-zod";
import { integer, pgTable, serial, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import { z } from "zod/v4";
import { usersTable } from "./users";

export const landingPagesTable = pgTable(
  "landing_pages",
  {
    id: serial("id").primaryKey(),
    merchantId: integer("merchant_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    title: text("title").notNull(),
    slug: text("slug").notNull(),
    status: text("status").notNull().default("draft"),
    views: integer("views").notNull().default(0),
    orders: integer("orders").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
  },
  (table) => ({
    merchantSlug: uniqueIndex("landing_pages_merchant_slug_idx").on(table.merchantId, table.slug),
  }),
);

export const insertLandingPageSchema = createInsertSchema(landingPagesTable).omit({
  id: true,
  merchantId: true,
  views: true,
  orders: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertLandingPage = z.infer<typeof insertLandingPageSchema>;
export type LandingPage = typeof landingPagesTable.$inferSelect;