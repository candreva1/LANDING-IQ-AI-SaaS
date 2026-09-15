import { createInsertSchema } from "drizzle-zod";
import { index, integer, pgTable, serial, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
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
  verificationToken: text("verification_token"),
  verifiedAt: timestamp("verified_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
}, (table) => ({
  hostnameUnique: uniqueIndex("domains_name_unique_idx").on(table.name),
  storeIdx: index("domains_store_idx").on(table.storeId),
}));

export const insertDomainSchema = createInsertSchema(domainsTable).omit({
  id: true,
  merchantId: true,
  status: true,
  verificationToken: true,
  verifiedAt: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertDomain = z.infer<typeof insertDomainSchema>;
export type Domain = typeof domainsTable.$inferSelect;