import { createInsertSchema } from "drizzle-zod";
import { index, integer, jsonb, pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";
import { z } from "zod/v4";
import { usersTable } from "./users";
import { storesTable } from "./stores";
import { storePagesTable } from "./store-pages";

export const aiUsageTable = pgTable(
  "ai_usage",
  {
    id: serial("id").primaryKey(),
    merchantId: integer("merchant_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "cascade" }),
    storeId: integer("store_id").references(() => storesTable.id, { onDelete: "set null" }),
    pageId: integer("page_id").references(() => storePagesTable.id, { onDelete: "set null" }),
    operation: text("operation").notNull(),
    provider: text("provider"),
    model: text("model"),
    status: text("status").notNull().default("pending"),
    inputTokens: integer("input_tokens").notNull().default(0),
    outputTokens: integer("output_tokens").notNull().default(0),
    costMicros: integer("cost_micros").notNull().default(0),
    latencyMs: integer("latency_ms"),
    errorCode: text("error_code"),
    errorMessage: text("error_message"),
    metadata: jsonb("metadata").notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    merchantIdx: index("ai_usage_merchant_idx").on(table.merchantId),
    createdAtIdx: index("ai_usage_created_at_idx").on(table.createdAt),
  }),
);

export const insertAiUsageSchema = createInsertSchema(aiUsageTable).omit({
  id: true,
  createdAt: true,
});
export type InsertAiUsage = z.infer<typeof insertAiUsageSchema>;
export type AiUsage = typeof aiUsageTable.$inferSelect;