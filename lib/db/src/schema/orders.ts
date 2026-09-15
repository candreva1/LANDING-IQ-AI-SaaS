import { createInsertSchema } from "drizzle-zod";
import { integer, pgTable, real, serial, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import { z } from "zod/v4";
import { customersTable } from "./customers";
import { productsTable } from "./products";
import { storePagesTable } from "./store-pages";
import { storesTable } from "./stores";
import { usersTable } from "./users";

export const ordersTable = pgTable(
  "orders",
  {
    id: serial("id").primaryKey(),
    merchantId: integer("merchant_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
    customerId: integer("customer_id").references(() => customersTable.id, { onDelete: "set null" }),
    storeId: integer("store_id").references(() => storesTable.id, { onDelete: "set null" }),
    pageId: integer("page_id").references(() => storePagesTable.id, { onDelete: "set null" }),
    productId: integer("product_id").references(() => productsTable.id, { onDelete: "set null" }),
    productNameSnapshot: text("product_name_snapshot"),
    customerName: text("customer_name").notNull(),
    phone: text("phone").notNull(),
    quantity: integer("quantity").notNull().default(1),
    unitPrice: real("unit_price").notNull().default(0),
    subtotal: real("subtotal").notNull().default(0),
    total: real("total").notNull().default(0),
    currency: text("currency").notNull().default("DZD"),
    paymentMethod: text("payment_method").notNull().default("cash_on_delivery"),
    wilaya: text("wilaya"),
    commune: text("commune"),
    address: text("address"),
    notes: text("notes"),
    idempotencyKey: text("idempotency_key"),
    status: text("status").notNull().default("pending"),
    source: text("source").notNull().default("landing-page"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
  },
  (table) => ({
    idempotencyUnique: uniqueIndex("orders_merchant_idempotency_idx").on(table.merchantId, table.idempotencyKey),
  }),
);

export const insertOrderSchema = createInsertSchema(ordersTable).omit({
  id: true,
  merchantId: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertOrder = z.infer<typeof insertOrderSchema>;
export type Order = typeof ordersTable.$inferSelect;