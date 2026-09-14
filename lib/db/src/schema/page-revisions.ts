import { createInsertSchema } from "drizzle-zod";
import { integer, jsonb, pgTable, serial, text, timestamp, uniqueIndex, index } from "drizzle-orm/pg-core";
import { z } from "zod/v4";
import { usersTable } from "./users";
import { storePagesTable } from "./store-pages";

export const pageRevisionsTable = pgTable(
  "page_revisions",
  {
    id: serial("id").primaryKey(),
    pageId: integer("page_id")
      .notNull()
      .references(() => storePagesTable.id, { onDelete: "cascade" }),
    revision: integer("revision").notNull(),
    status: text("status").notNull().default("draft"),
    document: jsonb("document").notNull(),
    createdBy: integer("created_by")
      .notNull()
      .references(() => usersTable.id, { onDelete: "restrict" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
    publishedAt: timestamp("published_at", { withTimezone: true }),
  },
  (table) => ({
    pageRevision: uniqueIndex("page_revisions_page_revision_idx").on(table.pageId, table.revision),
    pageStatus: index("page_revisions_page_status_idx").on(table.pageId, table.status),
  }),
);

export const insertPageRevisionSchema = createInsertSchema(pageRevisionsTable).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertPageRevision = z.infer<typeof insertPageRevisionSchema>;
export type PageRevision = typeof pageRevisionsTable.$inferSelect;