import { createInsertSchema } from "drizzle-zod";
import { index, integer, pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";
import { productsTable } from "./products";
import { storesTable } from "./stores";
import { usersTable } from "./users";
import { z } from "zod/v4";

export const mediaAssetsTable = pgTable(
  "media_assets",
  {
    id: serial("id").primaryKey(),
    merchantId: integer("merchant_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
    storeId: integer("store_id").references(() => storesTable.id, { onDelete: "set null" }),
    productId: integer("product_id").references(() => productsTable.id, { onDelete: "set null" }),
    objectPath: text("object_path").notNull().unique(),
    originalName: text("original_name").notNull(),
    mimeType: text("mime_type").notNull(),
    sizeBytes: integer("size_bytes").notNull(),
    checksum: text("checksum"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    merchantIdx: index("media_assets_merchant_idx").on(table.merchantId),
    productIdx: index("media_assets_product_idx").on(table.productId),
  }),
);

export const insertMediaAssetSchema = createInsertSchema(mediaAssetsTable).omit({
  id: true,
  createdAt: true,
});
export type InsertMediaAsset = z.infer<typeof insertMediaAssetSchema>;
export type MediaAsset = typeof mediaAssetsTable.$inferSelect;