import { createInsertSchema } from "drizzle-zod";
import { integer, pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";
import { z } from "zod/v4";
import { landingPagesTable } from "./landing-pages";
import { storesTable } from "./stores";
import { usersTable } from "./users";

export const domainsTable = pgTable("domains", {
  id: serial("id").primaryKey(),
  merchantId: integer("merchant_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  status: text("status").notNull().default("pending"),
  landingPageId: integer("landing_page_id").references(() => landingPagesTable.id, { onDelete: "set null" }),
  storeId: integer("store_id").references(() => storesTable.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertDomainSchema = createInsertSchema(domainsTable).omit({
  id: true,
  merchantId: true,
  status: true,
  createdAt: true,
});
export type InsertDomain = z.infer<typeof insertDomainSchema>;
export type Domain = typeof domainsTable.$inferSelect;