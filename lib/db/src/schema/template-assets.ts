import { createInsertSchema } from "drizzle-zod";
import { index, integer, pgTable, serial, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import { z } from "zod/v4";
import { templateVersionsTable } from "./template-versions";

export const templateAssetsTable = pgTable(
  "template_assets",
  {
    id: serial("id").primaryKey(),
    templateVersionId: integer("template_version_id")
      .notNull()
      .references(() => templateVersionsTable.id, { onDelete: "cascade" }),
    objectKey: text("object_key").notNull(),
    fileName: text("file_name").notNull(),
    mimeType: text("mime_type").notNull(),
    sizeBytes: integer("size_bytes").notNull(),
    checksum: text("checksum").notNull(),
    assetType: text("asset_type").notNull().default("asset"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    versionObjectUnique: uniqueIndex("template_assets_version_object_idx").on(
      table.templateVersionId,
      table.objectKey,
    ),
    versionIdx: index("template_assets_version_idx").on(table.templateVersionId),
  }),
);

export const insertTemplateAssetSchema = createInsertSchema(templateAssetsTable).omit({
  id: true,
  createdAt: true,
});
export type InsertTemplateAsset = z.infer<typeof insertTemplateAssetSchema>;
export type TemplateAsset = typeof templateAssetsTable.$inferSelect;