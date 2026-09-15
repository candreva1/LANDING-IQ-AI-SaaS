import { and, count, eq } from "drizzle-orm";
import {
  db,
  pageRevisionsTable,
  productsTable,
  storePagesTable,
  storesTable,
  templateVersionsTable,
  templatesTable,
} from "@workspace/db";
import { pageDocumentSchema, templateManifestSchema } from "@workspace/template-system";
import { publicStoreUrl } from "./publicHost";

export async function getStorePublishingState(store: typeof storesTable.$inferSelect) {
  const errors: string[] = [];
  if (!store.templateVersionId) errors.push("اختر قالباً منشوراً للمتجر قبل النشر.");

  let templatePublished = false;
  if (store.templateVersionId) {
    const [version] = await db
      .select({ status: templateVersionsTable.status, manifest: templateVersionsTable.manifest })
      .from(templateVersionsTable)
      .where(eq(templateVersionsTable.id, store.templateVersionId))
      .limit(1);
    templatePublished = version?.status === "published";
    if (!templatePublished) errors.push("إصدار قالب المتجر لم يعد منشوراً.");
    const manifest = templateManifestSchema.safeParse(store.templateManifest ?? version?.manifest);
    if (!manifest.success) errors.push("بيانات قالب المتجر غير صالحة.");
  }

  const [home] = await db
    .select()
    .from(storePagesTable)
    .where(and(eq(storePagesTable.storeId, store.id), eq(storePagesTable.isHome, true)))
    .limit(1);
  if (!home || home.status !== "published") {
    errors.push("انشر الصفحة الرئيسية قبل نشر المتجر.");
  } else {
    const [revision] = await db
      .select({ document: pageRevisionsTable.document })
      .from(pageRevisionsTable)
      .where(and(eq(pageRevisionsTable.pageId, home.id), eq(pageRevisionsTable.status, "published")))
      .limit(1);
    if (!revision || !pageDocumentSchema.safeParse(revision.document).success) {
      errors.push("الصفحة الرئيسية المنشورة غير صالحة.");
    }
  }

  return {
    ready: errors.length === 0 && templatePublished,
    validationErrors: errors,
  };
}

export async function storePublishingResponse(store: typeof storesTable.$inferSelect) {
  const [products] = await db.select({ value: count() }).from(productsTable).where(eq(productsTable.storeId, store.id));
  const [template] = store.templateVersionId
    ? await db
        .select({ name: templatesTable.name })
        .from(templateVersionsTable)
        .innerJoin(templatesTable, eq(templatesTable.id, templateVersionsTable.templateId))
        .where(eq(templateVersionsTable.id, store.templateVersionId))
        .limit(1)
    : [];
  const readiness = await getStorePublishingState(store);
  return {
    store: {
      ...store,
      publicUrl: publicStoreUrl(store.slug),
      templateName: template?.name ?? null,
      productsCount: Number(products?.value ?? 0),
    },
    status: store.status,
    publicUrl: publicStoreUrl(store.slug),
    ...readiness,
  };
}