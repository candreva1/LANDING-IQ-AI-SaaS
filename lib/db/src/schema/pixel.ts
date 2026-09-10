import { integer, boolean, pgTable, serial, text } from "drizzle-orm/pg-core";
import { usersTable } from "./users";

export const pixelsTable = pgTable("pixels", {
  id: serial("id").primaryKey(),
  merchantId: integer("merchant_id").notNull().unique().references(() => usersTable.id, { onDelete: "cascade" }),
  pixelId: text("pixel_id"),
  enabled: boolean("enabled").notNull().default(false),
});

export type Pixel = typeof pixelsTable.$inferSelect;