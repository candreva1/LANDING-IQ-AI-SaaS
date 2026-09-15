import { boolean, integer, pgTable, serial, text, uniqueIndex } from "drizzle-orm/pg-core";
import { usersTable } from "./users";
import { storesTable } from "./stores";

export const pixelsTable = pgTable("pixels", {
  id: serial("id").primaryKey(),
  merchantId: integer("merchant_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  storeId: integer("store_id").references(() => storesTable.id, { onDelete: "cascade" }),
  pixelId: text("pixel_id"),
  enabled: boolean("enabled").notNull().default(false),
}, (table) => ({
  merchantStoreUnique: uniqueIndex("pixels_merchant_store_idx").on(table.merchantId, table.storeId),
}));

export type Pixel = typeof pixelsTable.$inferSelect;