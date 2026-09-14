import { createInsertSchema } from "drizzle-zod";
import { integer, pgTable, serial, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import { z } from "zod/v4";
import { usersTable } from "./users";

export const trialsTable = pgTable(
  "trials",
  {
    id: serial("id").primaryKey(),
    merchantId: integer("merchant_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "cascade" }),
    status: text("status").notNull().default("pending"),
    startsAt: timestamp("starts_at", { withTimezone: true }),
    endsAt: timestamp("ends_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => ({
    merchantUnique: uniqueIndex("trials_merchant_idx").on(table.merchantId),
  }),
);

export const insertTrialSchema = createInsertSchema(trialsTable).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertTrial = z.infer<typeof insertTrialSchema>;
export type Trial = typeof trialsTable.$inferSelect;