// Export your models here. Add one export per file
// export * from "./posts";
//
// Each model/table should ideally be split into different files.
// Each model/table should define a Drizzle table, insert schema, and types:
//
//   import { pgTable, text, serial } from "drizzle-orm/pg-core";
//   import { createInsertSchema } from "drizzle-zod";
//   import { z } from "zod/v4";
//
//   export const postsTable = pgTable("posts", {
//     id: serial("id").primaryKey(),
//     title: text("title").notNull(),
//   });
//
//   export const insertPostSchema = createInsertSchema(postsTable).omit({ id: true });
//   export type InsertPost = z.infer<typeof insertPostSchema>;
//   export type Post = typeof postsTable.$inferSelect;

export * from "./users";
export * from "./landing-pages";
export * from "./stores";
export * from "./store-pages";
export * from "./page-revisions";
export * from "./products";
export * from "./customers";
export * from "./orders";
export * from "./wallet";
export * from "./pixel";
export * from "./domains";
export * from "./subscriptions";
export * from "./trials";
export * from "./platform-settings";
export * from "./admin-actions";
export * from "./ai-usage";
export * from "./templates";
export * from "./template-versions";
export * from "./template-assets";
export * from "./media-assets";