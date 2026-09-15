import { createInsertSchema } from "drizzle-zod";
import { index, integer, pgTable, real, serial, text, timestamp } from "drizzle-orm/pg-core";
import { z } from "zod/v4";
import { usersTable } from "./users";

export const customersTable = pgTable(
  "customers",
  {
    id: serial("id").primaryKey(),
    merchantId: integer("merchant_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    phone: text("phone").notNull(),
    ordersCount: integer("orders_count").notNull().default(0),
    totalSpent: real("total_spent").notNull().default(0),
    lastOrderAt: timestamp("last_order_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    merchantPhoneIdx: index("customers_merchant_phone_idx").on(table.merchantId, table.phone),
  }),
);

export const insertCustomerSchema = createInsertSchema(customersTable).omit({
  id: true,
  merchantId: true,
  createdAt: true,
});
export type InsertCustomer = z.infer<typeof insertCustomerSchema>;
export type Customer = typeof customersTable.$inferSelect;