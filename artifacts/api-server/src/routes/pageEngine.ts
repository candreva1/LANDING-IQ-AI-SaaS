import { Readable } from "node:stream";
import { and, count, desc, eq, max } from "drizzle-orm";
import { Router, type IRouter } from "express";
import {
  GetPageEditorParams,
  GetPageEditorResponse,
  GetPageDraftParams,
  GetPageDraftResponse,
  GetPublicPageParams,
  GetPublicPageResponse,
  GetPublicHostPageParams,
  GetPublicHostPageResponse,
  GetPublicHostAssetParams,
  GetPublicHostRobotsResponse,
  GetPublicHostSitemapResponse,
  ListPageRevisionsParams,
  ListPageRevisionsResponse,
  PublishPageParams,
  PublishPageResponse,
  UpdatePageDraftBody,
  UpdatePageDraftParams,
  UpdatePageDraftResponse,
} from "@workspace/api-zod";
import {
  db,
  mediaAssetsTable,
  pageRevisionsTable,
  productsTable,
  storePagesTable,
  storesTable,
  templateAssetsTable,
  templateVersionsTable,
  templatesTable,
  pixelsTable,
} from "@workspace/db";
import {
  pageDocumentSchema,
  templateManifestSchema,
  type PageDocument,
  type TemplateManifest,
} from "@workspace/template-system";
import { getCurrentUser, requireAuth, requireUser } from "../middlewares/requireAuth";
import { streamStoredObject } from "../lib/templateStorage";
import { assetResponse, getStoreAssets, storeDetail, storeTheme } from "./storeBuilder";
import { publicStoreUrl, requestHostname, resolvePublicStore } from "../lib/publicHost";
import { isValidStoreSlug } from "../lib/storeSlug";

const protectedRouter: IRouter = Router();
const publicRouter: IRouter = Router();
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

protectedRouter.use(requireAuth, requireUser);

async function getPageContext(pageId: number, merchantId: number) {
  const [context] = await db
    .select({ page: storePagesTable, store: storesTable })
    .from(storePagesTable)
    .innerJoin(storesTable, eq(storesTable.id, storePagesTable.storeId))
    .where(and(eq(storePagesTable.id, pageId), eq(storesTable.merchantId, merchantId)));
  return context ?? null;
}

function parseStoreManifest(store: typeof storesTable.$inferSelect): TemplateManifest | null {
  const parsed = store.templateManifest ? templateManifestSchema.safeParse(store.templateManifest) : null;
  return parsed?.success ? parsed.data : null;
}

function documentFromManifest(manifest: TemplateManifest): PageDocument {
  return pageDocumentSchema.parse({
    schemaVersion: "1.0",
    sections: manifest.sections,
  });
}

function collectAssetRefs(value: unknown, output = new Set<string>()): Set<string> {
  if (typeof value === "string" && (value.startsWith("asset://") || value.startsWith("media://"))) output.add(value);
  else if (Array.isArray(value)) value.forEach((item) => collectAssetRefs(item, output));
  else if (value && typeof value === "object") Object.values(value).forEach((item) => collectAssetRefs(item, output));
  return output;
}

async function validateDocument(document: unknown, store: typeof storesTable.$inferSelect): Promise<{ document: PageDocument; error?: string }> {
  const parsed = pageDocumentSchema.safeParse(document);
  if (!parsed.success) return { document: {} as PageDocument, error: "Page contains invalid sections or unsafe content" };
  if (!store.templateVersionId) return { document: parsed.data, error: "Store has no template version" };
  const assets = await db
    .select({ objectKey: templateAssetsTable.objectKey })
    .from(templateAssetsTable)
    .where(eq(templateAssetsTable.templateVersionId, store.templateVersionId));
  const allowed = new Set(assets.map((asset) => {
    const marker = asset.objectKey.indexOf("/preview.webp");
    if (marker >= 0) return "asset://preview.webp";
    const start = asset.objectKey.indexOf("/assets/");
    return `asset://${start >= 0 ? asset.objectKey.slice(start + 1) : asset.objectKey.split("/").pop()}`;
  }));
  const media = await db
    .select({ id: mediaAssetsTable.id })
    .from(mediaAssetsTable)
    .where(eq(mediaAssetsTable.storeId, store.id));
  media.forEach((asset) => allowed.add(`media://${asset.id}`));
  const missing = [...collectAssetRefs(parsed.data)].find((reference) => !allowed.has(reference));
  return missing ? { document: parsed.data, error: `Missing asset reference: ${missing}` } : { document: parsed.data };
}

async function getRevision(pageId: number, status: "draft" | "published") {
  const [revision] = await db
    .select()
    .from(pageRevisionsTable)
    .where(and(eq(pageRevisionsTable.pageId, pageId), eq(pageRevisionsTable.status, status)))
    .orderBy(desc(pageRevisionsTable.revision))
    .limit(1);
  return revision ?? null;
}

async function ensureDraft(context: { page: typeof storePagesTable.$inferSelect; store: typeof storesTable.$inferSelect }, merchantId: number) {
  const current = await getRevision(context.page.id, "draft");
  if (current) return current;
  const published = await getRevision(context.page.id, "published");
  const manifest = parseStoreManifest(context.store);
  const document = published?.document
    ? pageDocumentSchema.parse(published.document)
    : manifest
      ? documentFromManifest(manifest)
      : null;
  if (!document) throw new Error("Store has no valid template manifest");
  const [highest] = await db
    .select({ value: max(pageRevisionsTable.revision) })
    .from(pageRevisionsTable)
    .where(eq(pageRevisionsTable.pageId, context.page.id));
  const [created] = await db
    .insert(pageRevisionsTable)
    .values({
      pageId: context.page.id,
      revision: Number(highest?.value ?? 0) + 1,
      status: "draft",
      document,
      createdBy: merchantId,
    })
    .returning();
  return created;
}

async function getEditorPayload(context: { page: typeof storePagesTable.$inferSelect; store: typeof storesTable.$inferSelect }) {
  const manifest = parseStoreManifest(context.store);
  if (!manifest || !context.store.templateVersionId) throw new Error("Store has no usable template");
  const draft = await getRevision(context.page.id, "draft");
  const published = await getRevision(context.page.id, "published");
  return GetPageEditorResponse.parse({
    page: context.page,
    store: await storeDetail(context.store),
    manifest,
    assets: await getStoreAssets(context.store.templateVersionId),
    theme: storeTheme(context.store, manifest),
    draft,
    published,
  });
}

protectedRouter.get("/pages/:pageId", async (req, res): Promise<void> => {
  const params = GetPageEditorParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid page id" });
    return;
  }
  const merchant = getCurrentUser(res);
  const context = await getPageContext(params.data.pageId, merchant.id);
  if (!context) {
    res.status(404).json({ error: "Page not found" });
    return;
  }
  await ensureDraft(context, merchant.id);
  res.json(await getEditorPayload(context));
});

protectedRouter.get("/pages/:pageId/revisions", async (req, res): Promise<void> => {
  const params = ListPageRevisionsParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid page id" });
    return;
  }
  const merchant = getCurrentUser(res);
  const context = await getPageContext(params.data.pageId, merchant.id);
  if (!context) {
    res.status(404).json({ error: "Page not found" });
    return;
  }
  const revisions = await db
    .select()
    .from(pageRevisionsTable)
    .where(eq(pageRevisionsTable.pageId, context.page.id))
    .orderBy(desc(pageRevisionsTable.revision));
  res.json(ListPageRevisionsResponse.parse(revisions));
});

protectedRouter.get("/pages/:pageId/draft", async (req, res): Promise<void> => {
  const params = GetPageDraftParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid page id" });
    return;
  }
  const merchant = getCurrentUser(res);
  const context = await getPageContext(params.data.pageId, merchant.id);
  if (!context) {
    res.status(404).json({ error: "Page not found" });
    return;
  }
  const draft = await ensureDraft(context, merchant.id);
  res.json(GetPageDraftResponse.parse(draft));
});

protectedRouter.get("/pages/:pageId/preview", async (req, res): Promise<void> => {
  const params = GetPageEditorParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid page id" });
    return;
  }
  const merchant = getCurrentUser(res);
  const context = await getPageContext(params.data.pageId, merchant.id);
  if (!context) {
    res.status(404).json({ error: "Page not found" });
    return;
  }
  await ensureDraft(context, merchant.id);
  res.json(await getEditorPayload(context));
});

protectedRouter.put("/pages/:pageId/draft", async (req, res): Promise<void> => {
  const params = UpdatePageDraftParams.safeParse(req.params);
  const body = UpdatePageDraftBody.safeParse(req.body);
  if (!params.success || !body.success) {
    res.status(400).json({ error: "Invalid page draft" });
    return;
  }
  const merchant = getCurrentUser(res);
  const context = await getPageContext(params.data.pageId, merchant.id);
  if (!context) {
    res.status(404).json({ error: "Page not found" });
    return;
  }
  const validated = await validateDocument(body.data.document, context.store);
  if (validated.error) {
    res.status(400).json({ error: validated.error });
    return;
  }
  const draft = await ensureDraft(context, merchant.id);
  const [updated] = await db
    .update(pageRevisionsTable)
    .set({ document: validated.document, status: "draft", updatedAt: new Date() })
    .where(and(eq(pageRevisionsTable.id, draft.id), eq(pageRevisionsTable.pageId, context.page.id)))
    .returning();
  res.json(UpdatePageDraftResponse.parse(updated));
});

protectedRouter.post("/pages/:pageId/publish", async (req, res): Promise<void> => {
  const params = PublishPageParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid page id" });
    return;
  }
  const merchant = getCurrentUser(res);
  const context = await getPageContext(params.data.pageId, merchant.id);
  if (!context) {
    res.status(404).json({ error: "Page not found" });
    return;
  }
  const draft = await ensureDraft(context, merchant.id);
  const validated = await validateDocument(draft.document, context.store);
  if (validated.error) {
    res.status(400).json({ error: validated.error });
    return;
  }
  const published = await db.transaction(async (tx) => {
    await tx
      .update(pageRevisionsTable)
      .set({ status: "archived", updatedAt: new Date() })
      .where(and(eq(pageRevisionsTable.pageId, context.page.id), eq(pageRevisionsTable.status, "published")));
    const [next] = await tx
      .update(pageRevisionsTable)
      .set({ status: "published", document: validated.document, publishedAt: new Date(), updatedAt: new Date() })
      .where(and(eq(pageRevisionsTable.id, draft.id), eq(pageRevisionsTable.pageId, context.page.id), eq(pageRevisionsTable.status, "draft")))
      .returning();
    await tx.update(storePagesTable).set({ status: "published", updatedAt: new Date() }).where(eq(storePagesTable.id, context.page.id));
    return next;
  });
  if (!published) {
    res.status(409).json({ error: "Draft changed before publishing; refresh and try again" });
    return;
  }
  res.json(PublishPageResponse.parse(published));
});

async function publicPagePayload(
  context: { store: typeof storesTable.$inferSelect; page: typeof storePagesTable.$inferSelect },
  assetPrefix: string,
  hostname?: string,
) {
  const revision = await getRevision(context.page.id, "published");
  const manifest = parseStoreManifest(context.store);
  if (!revision || !manifest || !context.store.templateVersionId) return null;
  const [products] = await db
    .select({ value: count() })
    .from(productsTable)
    .where(eq(productsTable.storeId, context.store.id));
  const [template] = await db
    .select({ name: templatesTable.name })
    .from(templateVersionsTable)
    .innerJoin(templatesTable, eq(templatesTable.id, templateVersionsTable.templateId))
    .where(eq(templateVersionsTable.id, context.store.templateVersionId));
  const store = {
    ...context.store,
    publicUrl: publicStoreUrl(context.store.slug, context.page.slug, hostname),
    templateName: template?.name ?? null,
    productsCount: Number(products?.value ?? 0),
  };
  const assets = await getStoreAssets(context.store.templateVersionId, assetPrefix);
  const publishedDocument = pageDocumentSchema.safeParse(revision.document);
  if (!publishedDocument.success) return null;
  const [pixel] = await db
    .select({ pixelId: pixelsTable.pixelId, enabled: pixelsTable.enabled })
    .from(pixelsTable)
    .where(and(
      eq(pixelsTable.merchantId, context.store.merchantId),
      eq(pixelsTable.storeId, context.store.id),
      eq(pixelsTable.enabled, true),
    ))
    .limit(1);
  const image = assets.find((asset) => /favicon|og|preview/i.test(`${asset.path} ${asset.assetType}`))?.url ?? assets[0]?.url ?? null;
  const title = context.store.metadataTitle?.trim() || context.page.title || context.store.name;
  const description = context.store.metadataDescription?.trim() || `${context.page.title} - ${context.store.name}`;
  return GetPublicPageResponse.parse({
    store,
    page: context.page,
    revision,
    manifest: { ...manifest, sections: publishedDocument.data.sections },
    assets,
    theme: storeTheme(context.store, manifest),
    pixel: pixel?.pixelId ? { platform: "tiktok", pixelId: pixel.pixelId, enabled: true } : null,
    seo: {
      title,
      description,
      canonicalUrl: publicStoreUrl(context.store.slug, context.page.slug, hostname),
      ogTitle: title,
      ogDescription: description,
      ogImageUrl: image,
      faviconUrl: image,
      twitterCard: image ? "summary_large_image" : "summary",
      robots: "index,follow",
    },
  });
}

publicRouter.get("/public/stores/:storeSlug/pages/:pageSlug", async (req, res): Promise<void> => {
  const params = GetPublicPageParams.safeParse(req.params);
  if (!params.success || !isValidStoreSlug(params.data.storeSlug) || !slugPattern.test(params.data.pageSlug)) {
    res.status(404).json({ error: "Page not found" });
    return;
  }
  const [context] = await db
    .select({ store: storesTable, page: storePagesTable })
    .from(storesTable)
    .innerJoin(storePagesTable, eq(storePagesTable.storeId, storesTable.id))
    .where(and(
      eq(storesTable.slug, params.data.storeSlug),
      eq(storePagesTable.slug, params.data.pageSlug),
      eq(storesTable.status, "published"),
      eq(storePagesTable.status, "published"),
    ));
  if (!context) {
    res.status(404).json({ error: "Page not found" });
    return;
  }
  const payload = await publicPagePayload(
    context,
    `/api/public/stores/${context.store.slug}/assets`,
  );
  if (!payload) {
    res.status(404).json({ error: "Page is not published" });
    return;
  }
  res.json(payload);
});

publicRouter.get("/public/host/pages/:pageSlug", async (req, res): Promise<void> => {
  const params = GetPublicHostPageParams.safeParse(req.params);
  const hostname = requestHostname(req);
  if (!params.success || !hostname || !slugPattern.test(params.data.pageSlug)) {
    res.status(404).json({ error: "Page not found" });
    return;
  }
  const resolved = await resolvePublicStore(hostname);
  if (!resolved) {
    res.status(404).json({ error: "Published store not found" });
    return;
  }
  const pageCondition = params.data.pageSlug === "home"
    ? eq(storePagesTable.isHome, true)
    : eq(storePagesTable.slug, params.data.pageSlug);
  const [context] = await db
    .select({ store: storesTable, page: storePagesTable })
    .from(storesTable)
    .innerJoin(storePagesTable, eq(storePagesTable.storeId, storesTable.id))
    .where(and(
      eq(storesTable.id, resolved.store.id),
      pageCondition,
      eq(storePagesTable.status, "published"),
    ))
    .limit(1);
  if (!context) {
    res.status(404).json({ error: "Page not found" });
    return;
  }
  const payload = await publicPagePayload(context, "/api/public/host/assets", hostname);
  if (!payload) {
    res.status(404).json({ error: "Page is not published" });
    return;
  }
  res.json(GetPublicHostPageResponse.parse(payload));
});

publicRouter.get("/public/stores/:storeSlug/assets/:id", async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1 || !slugPattern.test(req.params.storeSlug)) {
    res.status(404).json({ error: "Asset not found" });
    return;
  }
  const [asset] = await db
    .select({ asset: templateAssetsTable, store: storesTable })
    .from(templateAssetsTable)
    .innerJoin(storesTable, eq(storesTable.slug, req.params.storeSlug))
    .where(and(
      eq(templateAssetsTable.id, id),
      eq(templateAssetsTable.templateVersionId, storesTable.templateVersionId),
      eq(storesTable.status, "published"),
    ));
  if (!asset) {
    res.status(404).json({ error: "Asset not found" });
    return;
  }
  const [publishedPage] = await db
    .select({ id: pageRevisionsTable.id })
    .from(pageRevisionsTable)
    .innerJoin(storePagesTable, eq(storePagesTable.id, pageRevisionsTable.pageId))
    .innerJoin(storesTable, eq(storesTable.id, storePagesTable.storeId))
    .where(and(
      eq(storePagesTable.storeId, asset.store.id),
      eq(storePagesTable.status, "published"),
      eq(pageRevisionsTable.status, "published"),
      eq(storesTable.status, "published"),
    ))
    .limit(1);
  if (!publishedPage) {
    res.status(404).json({ error: "Asset not found" });
    return;
  }
  const stored = await streamStoredObject(asset.asset.objectKey);
  res.setHeader("Content-Type", stored.contentType);
  res.setHeader("Cache-Control", "public, max-age=3600");
  Readable.from(stored.file.createReadStream()).pipe(res);
});

publicRouter.get("/public/host/assets/:id", async (req, res): Promise<void> => {
  const params = GetPublicHostAssetParams.safeParse(req.params);
  const hostname = requestHostname(req);
  const resolved = hostname ? await resolvePublicStore(hostname) : null;
  if (!params.success || !resolved || !resolved.store.templateVersionId) {
    res.status(404).json({ error: "Asset not found" });
    return;
  }
  const [asset] = await db
    .select({ asset: templateAssetsTable, store: storesTable })
    .from(templateAssetsTable)
    .innerJoin(storesTable, eq(storesTable.id, resolved.store.id))
    .where(and(
      eq(templateAssetsTable.id, params.data.id),
      eq(templateAssetsTable.templateVersionId, resolved.store.templateVersionId),
      eq(storesTable.status, "published"),
    ))
    .limit(1);
  if (!asset) {
    res.status(404).json({ error: "Asset not found" });
    return;
  }
  const stored = await streamStoredObject(asset.asset.objectKey);
  res.setHeader("Content-Type", stored.contentType);
  res.setHeader("Cache-Control", "public, max-age=3600");
  Readable.from(stored.file.createReadStream()).pipe(res);
});

publicRouter.get("/public/host/robots.txt", async (req, res): Promise<void> => {
  const hostname = requestHostname(req);
  if (!hostname || !(await resolvePublicStore(hostname))) {
    res.status(404).type("text/plain").send("User-agent: *\nDisallow: /\n");
    return;
  }
  const body = `User-agent: *\nAllow: /\nDisallow: /api/\nDisallow: /dashboard\nDisallow: /admin\nSitemap: ${publicStoreUrl("", "home", hostname).replace("://.", "://")}/api/public/host/sitemap.xml\n`;
  res.type("text/plain").send(GetPublicHostRobotsResponse.parse(body));
});

publicRouter.get("/public/host/sitemap.xml", async (req, res): Promise<void> => {
  const hostname = requestHostname(req);
  const resolved = hostname ? await resolvePublicStore(hostname) : null;
  if (!resolved) {
    res.status(404).type("application/xml").send("<urlset xmlns=\"http://www.sitemaps.org/schemas/sitemap/0.9\"></urlset>");
    return;
  }
  const pages = await db
    .select({ slug: storePagesTable.slug, updatedAt: storePagesTable.updatedAt })
    .from(storePagesTable)
    .where(and(eq(storePagesTable.storeId, resolved.store.id), eq(storePagesTable.status, "published")));
  const urls = pages.map((page) => `<url><loc>${publicStoreUrl(resolved.store.slug, page.slug, resolved.hostname)}</loc><lastmod>${page.updatedAt.toISOString()}</lastmod></url>`).join("");
  const xml = `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`;
  res.type("application/xml").send(GetPublicHostSitemapResponse.parse(xml));
});

export { protectedRouter as pageEngineRouter, publicRouter as publicPageRouter };