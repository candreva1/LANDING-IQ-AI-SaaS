import { createInsertSchema } from "drizzle-zod";
import { index, integer, jsonb, pgTable, serial, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import { z } from "zod/v4";
import { templatesTable } from "./templates";
import { usersTable } from "./users";

export const templateVersionsTable = pgTable(
  "template_versions",
  {
    id: serial("id").primaryKey(),
    templateId: integer("template_id")
      .notNull()
      .references(() => templatesTable.id, { onDelete: "cascade" }),
    version: integer("version").notNull(),
    schemaVersion: text("schema_version").notNull(),
    manifest: jsonb("manifest").notNull(),
    status: text("status").notNull().default("draft"),
    createdByAdminId: integer("created_by_admin_id").references(() => usersTable.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    publishedAt: timestamp("published_at", { withTimezone: true }),
  },
  (table) => ({
    templateVersionUnique: uniqueIndex("template_versions_template_version_idx").on(
      table.templateId,
      table.version,
    ),
    templateIdx: index("template_versions_template_idx").on(table.templateId),
  }),
);

export const insertTemplateVersionSchema = createInsertSchema(templateVersionsTable).omit({
  id: true,
  createdAt: true,
});
export type InsertTemplateVersion = z.infer<typeof insertTemplateVersionSchema>;
export type TemplateVersion = typeof templateVersionsTable.$inferSelect;