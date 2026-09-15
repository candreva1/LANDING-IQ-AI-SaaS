import { Readable } from "node:stream";
import { and, count, desc, eq } from "drizzle-orm";
import { Router, type IRouter } from "express";
import {
  CreateStoreFromTemplateBody,
  CreateStoreFromTemplateResponse,
  CreateStorePageBody,
  CreateStorePageParams,
  CreateStorePageResponse,
  DeleteStorePageParams,
  DeleteStorePageResponse,
  GetStoreParams,
  GetStorePreviewParams,
  GetStorePreviewResponse,
  GetStorePublishingParams,
  GetStorePublishingResponse,
  GetStoreResponse,
  GetStoreThemeParams,
  GetStoreThemeResponse,
  GetTemplateAssetParams,
  ListAvailableTemplatesResponse,
  ListStorePagesParams,
  ListStorePagesResponse,
  StoreTheme,
  UpdateStorePageBody,
  UpdateStorePageParams,
  UpdateStorePageResponse,
  UpdateStoreThemeBody,
  UpdateStoreThemeParams,
  UpdateStoreThemeResponse,
  PublishStoreParams,
  PublishStoreResponse,
  UnpublishStoreParams,
  UnpublishStoreResponse,
} from "@workspace/api-zod";
import {
  db,
  productsTable,
  storePagesTable,
  storesTable,
  templateAssetsTable,
  templateVersionsTable,
  templatesTable,
} from "@workspace/db";
import { templateManifestSchema, type TemplateManifest } from "@workspace/template-system";
import { getCurrentUser, requireAuth, requireUser } from "../middlewares/requireAuth";
import { streamStoredObject } from "../lib/templateStorage";
import { isValidStoreSlug, normalizeStoreSlug } from "../lib/storeSlug";
import { publicStoreUrl } from "../lib/publicHost";
import { storePublishingResponse, getStorePublishingState } from "../lib/storePublishing";

const router: IRouter = Router();
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

router.use(requireAuth, requireUser);

function assetPath(objectKey: string): string {
  const marker = objectKey.indexOf("/preview.webp");
  if (marker >= 0) return "preview.webp";
  const assets = objectKey.indexOf("/assets/");
  return assets >= 0 ? objectKey.slice(assets + 1) : objectKey.split("/").pop() ?? "asset";
}

export function assetResponse(asset: typeof templateAssetsTable.$inferSelect, prefix = "/api/template-assets") {
  return {
    id: asset.id,
    path: assetPath(asset.objectKey),
    fileName: asset.fileName,
    mimeType: asset.mimeType,
    sizeBytes: asset.sizeBytes,
    assetType: asset.assetType,
    url: `${prefix}/${asset.id}`,
  };
}

function safeTheme(value: unknown): StoreTheme {
  const parsed = UpdateStoreThemeBody.safeParse(value);
  return parsed.success ? parsed.data : {};
}

export function storeTheme(store: typeof storesTable.$inferSelect, manifest: TemplateManifest | null): StoreTheme {
  const override = safeTheme(store.themeConfig);
  if (!manifest) return override;
  return {
    colors: {
      primary: override.colors?.primary ?? manifest.theme.colors.primary,
      secondary: override.colors?.secondary ?? manifest.theme.colors.secondary,
      background: override.colors?.background ?? manifest.theme.colors.background,
      surface: override.colors?.surface ?? manifest.theme.colors.surface,
      muted: override.colors?.muted ?? manifest.theme.colors.muted,
      border: override.colors?.border ?? manifest.theme.colors.muted,
      text: override.colors?.text ?? manifest.theme.colors.text,
    },
    typography: {
      heading: override.typography?.heading ?? manifest.theme.typography.heading,
      body: override.typography?.body ?? manifest.theme.typography.body,
    },
    radius: override.radius ?? manifest.theme.radius,
    spacing: override.spacing ?? "comfortable",
  };
}

async function getStoreForMerchant(id: number, merchantId: number) {
  const [store] = await db
    .select()
    .from(storesTable)
    .where(and(eq(storesTable.id, id), eq(storesTable.merchantId, merchantId)));
  return store ?? null;
}

export async function getStoreAssets(versionId: number, prefix = "/api/template-assets") {
  const assets = await db
    .select()
    .from(templateAssetsTable)
    .where(eq(templateAssetsTable.templateVersionId, versionId));
  return assets.map((asset) => assetResponse(asset, prefix));
}

export async function storeDetail(store: typeof storesTable.$inferSelect) {
  const [version] = store.templateVersionId
    ? await db
        .select({
          version: templateVersionsTable.version,
          manifest: templateVersionsTable.manifest,
          templateName: templatesTable.name,
        })
        .from(templateVersionsTable)
        .innerJoin(templatesTable, eq(templatesTable.id, templateVersionsTable.templateId))
        .where(eq(templateVersionsTable.id, store.templateVersionId))
    : [];
  const manifest = store.templateManifest
    ? templateManifestSchema.safeParse(store.templateManifest)
    : version
      ? templateManifestSchema.safeParse(version.manifest)
      : null;
  const parsedManifest = manifest?.success ? manifest.data : null;
  const pages = await db
    .select()
    .from(storePagesTable)
    .where(eq(storePagesTable.storeId, store.id))
    .orderBy(storePagesTable.position, storePagesTable.id);
  const [products] = await db
    .select({ value: count() })
    .from(productsTable)
    .where(eq(productsTable.storeId, store.id));

  return GetStoreResponse.parse({
    ...store,
    publicUrl: publicStoreUrl(store.slug),
    productsCount: Number(products?.value ?? 0),
    templateVersionId: store.templateVersionId,
    templateName: version?.templateName ?? null,
    templateVersion: version?.version ?? null,
    templateManifest: parsedManifest,
    theme: storeTheme(store, parsedManifest),
    pages,
  });
}

function initialPages(manifest: TemplateManifest): Array<{
  title: string;
  slug: string;
  pageType: "home" | "page";
  position: number;
  status: "draft";
  isHome: boolean;
  config: Record<string, unknown>;
}> {
  const links = [
    ...manifest.navigation.links,
    ...manifest.sections
      .filter((section) => section.type === "navigation")
      .flatMap((section) => section.props.links),
  ];
  const pages: Array<{
    title: string;
    slug: string;
    pageType: "home" | "page";
    position: number;
    status: "draft";
    isHome: boolean;
    config: Record<string, unknown>;
  }> = [
    {
      title: "الرئيسية",
      slug: "home",
      pageType: "home" as const,
      position: 0,
      status: "draft" as const,
      isHome: true,
      config: { sectionIds: manifest.sections.map((section) => section.id) },
    },
  ];
  const seen = new Set(["home"]);
  for (const link of links) {
    const rawSlug = link.href.replace(/^\/+/, "").split(/[?#]/)[0].replace(/\/+$/, "");
    if (!rawSlug || !slugPattern.test(rawSlug) || seen.has(rawSlug)) continue;
    seen.add(rawSlug);
    pages.push({
      title: link.label,
      slug: rawSlug,
      pageType: "page",
      position: pages.length,
      status: "draft",
      isHome: false,
      config: {},
    });
  }
  return pages;
}

router.get("/templates/available", async (_req, res): Promise<void> => {
  const rows = await db
    .select({ template: templatesTable, version: templateVersionsTable })
    .from(templateVersionsTable)
    .innerJoin(templatesTable, eq(templatesTable.id, templateVersionsTable.templateId))
    .where(eq(templateVersionsTable.status, "published"))
    .orderBy(desc(templateVersionsTable.publishedAt), desc(templateVersionsTable.id));
  const versions = await Promise.all(
    rows.map(async ({ template, version }) => ({
      templateId: template.id,
      versionId: version.id,
      name: template.name,
      slug: template.slug,
      category: template.category,
      description: template.description,
      version: version.version,
      manifest: templateManifestSchema.parse(version.manifest),
      assets: await getStoreAssets(version.id),
    })),
  );
  res.json(ListAvailableTemplatesResponse.parse(versions));
});

router.get("/template-assets/:id", async (req, res): Promise<void> => {
  const params = GetTemplateAssetParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid asset id" });
    return;
  }
  const [asset] = await db
    .select({ asset: templateAssetsTable, status: templateVersionsTable.status })
    .from(templateAssetsTable)
    .innerJoin(templateVersionsTable, eq(templateVersionsTable.id, templateAssetsTable.templateVersionId))
    .where(eq(templateAssetsTable.id, params.data.id));
  const merchant = getCurrentUser(res);
  let allowed = asset?.status === "published";
  if (asset && !allowed) {
    const [ownedStore] = await db
      .select({ id: storesTable.id })
      .from(storesTable)
      .where(and(eq(storesTable.merchantId, merchant.id), eq(storesTable.templateVersionId, asset.asset.templateVersionId)))
      .limit(1);
    allowed = Boolean(ownedStore);
  }
  if (!asset || !allowed) {
    res.status(404).json({ error: "Asset not found" });
    return;
  }
  const stored = await streamStoredObject(asset.asset.objectKey);
  res.setHeader("Content-Type", stored.contentType);
  res.setHeader("Cache-Control", "private, max-age=3600");
  Readable.from(stored.file.createReadStream()).pipe(res);
});

router.post("/stores/from-template", async (req, res): Promise<void> => {
  const parsed = CreateStoreFromTemplateBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const merchant = getCurrentUser(res);
  const slug = normalizeStoreSlug(parsed.data.slug);
  if (!isValidStoreSlug(slug)) {
    res.status(400).json({ error: "Slug must contain lowercase letters, numbers, and hyphens only" });
    return;
  }
  const [existingSlug] = await db
    .select({ id: storesTable.id })
    .from(storesTable)
    .where(and(eq(storesTable.merchantId, merchant.id), eq(storesTable.slug, slug)));
  if (existingSlug) {
    res.status(409).json({ error: "Store slug already exists" });
    return;
  }
  const [version] = await db
    .select()
    .from(templateVersionsTable)
    .where(and(eq(templateVersionsTable.id, parsed.data.templateVersionId), eq(templateVersionsTable.status, "published")));
  if (!version) {
    res.status(400).json({ error: "Only a published template version can create a store" });
    return;
  }
  const manifest = templateManifestSchema.safeParse(version.manifest);
  if (!manifest.success) {
    res.status(409).json({ error: "Template version is invalid" });
    return;
  }

  const created = await db.transaction(async (tx) => {
    const [store] = await tx
      .insert(storesTable)
      .values({
        merchantId: merchant.id,
        name: parsed.data.name,
        slug,
        status: "draft",
        templateVersionId: version.id,
        templateManifest: manifest.data,
        themeConfig: {},
      })
      .returning();
    const pages = initialPages(manifest.data);
    await tx.insert(storePagesTable).values(pages.map((page) => ({ ...page, storeId: store.id })));
    return store;
  });
  res.status(201).json(CreateStoreFromTemplateResponse.parse(await storeDetail(created)));
});

router.get("/stores/:id", async (req, res): Promise<void> => {
  const params = GetStoreParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid store id" });
    return;
  }
  const merchant = getCurrentUser(res);
  const store = await getStoreForMerchant(params.data.id, merchant.id);
  if (!store) {
    res.status(404).json({ error: "Store not found" });
    return;
  }
  res.json(await storeDetail(store));
});

router.get("/stores/:id/publishing", async (req, res): Promise<void> => {
  const params = GetStorePublishingParams.safeParse(req.params);
  if (!params.success) return void res.status(400).json({ error: "Invalid store id" });
  const merchant = getCurrentUser(res);
  const store = await getStoreForMerchant(params.data.id, merchant.id);
  if (!store) return void res.status(404).json({ error: "Store not found" });
  res.json(GetStorePublishingResponse.parse(await storePublishingResponse(store)));
});

router.post("/stores/:id/publish", async (req, res): Promise<void> => {
  const params = PublishStoreParams.safeParse(req.params);
  if (!params.success) return void res.status(400).json({ error: "Invalid store id" });
  const merchant = getCurrentUser(res);
  const store = await getStoreForMerchant(params.data.id, merchant.id);
  if (!store) return void res.status(404).json({ error: "Store not found" });
  const readiness = await getStorePublishingState(store);
  if (!readiness.ready) return void res.status(409).json({ error: "Store is not ready to publish", validationErrors: readiness.validationErrors });
  const [updated] = await db
    .update(storesTable)
    .set({ status: "published", updatedAt: new Date() })
    .where(and(eq(storesTable.id, store.id), eq(storesTable.merchantId, merchant.id)))
    .returning();
  res.json(PublishStoreResponse.parse(await storePublishingResponse(updated)));
});

router.post("/stores/:id/unpublish", async (req, res): Promise<void> => {
  const params = UnpublishStoreParams.safeParse(req.params);
  if (!params.success) return void res.status(400).json({ error: "Invalid store id" });
  const merchant = getCurrentUser(res);
  const store = await getStoreForMerchant(params.data.id, merchant.id);
  if (!store) return void res.status(404).json({ error: "Store not found" });
  const [updated] = await db
    .update(storesTable)
    .set({ status: "unpublished", updatedAt: new Date() })
    .where(and(eq(storesTable.id, store.id), eq(storesTable.merchantId, merchant.id)))
    .returning();
  res.json(UnpublishStoreResponse.parse(await storePublishingResponse(updated)));
});

router.get("/stores/:id/pages", async (req, res): Promise<void> => {
  const params = ListStorePagesParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid store id" });
    return;
  }
  const merchant = getCurrentUser(res);
  const store = await getStoreForMerchant(params.data.id, merchant.id);
  if (!store) {
    res.status(404).json({ error: "Store not found" });
    return;
  }
  const pages = await db.select().from(storePagesTable).where(eq(storePagesTable.storeId, store.id)).orderBy(storePagesTable.position, storePagesTable.id);
  res.json(ListStorePagesResponse.parse(pages));
});

router.post("/stores/:id/pages", async (req, res): Promise<void> => {
  const params = CreateStorePageParams.safeParse(req.params);
  const body = CreateStorePageBody.safeParse(req.body);
  if (!params.success || !body.success) {
    res.status(400).json({ error: "Invalid page data" });
    return;
  }
  const merchant = getCurrentUser(res);
  const store = await getStoreForMerchant(params.data.id, merchant.id);
  if (!store) {
    res.status(404).json({ error: "Store not found" });
    return;
  }
  const [page] = await db
    .insert(storePagesTable)
    .values({ ...body.data, storeId: store.id, pageType: "page", position: 0, status: "draft", isHome: false, config: {} })
    .returning();
  res.status(201).json(CreateStorePageResponse.parse(page));
});

router.patch("/store-pages/:id", async (req, res): Promise<void> => {
  const params = UpdateStorePageParams.safeParse(req.params);
  const body = UpdateStorePageBody.safeParse(req.body);
  if (!params.success || !body.success) {
    res.status(400).json({ error: "Invalid page data" });
    return;
  }
  const merchant = getCurrentUser(res);
  const [page] = await db
    .select({ page: storePagesTable, merchantId: storesTable.merchantId })
    .from(storePagesTable)
    .innerJoin(storesTable, eq(storesTable.id, storePagesTable.storeId))
    .where(and(eq(storePagesTable.id, params.data.id), eq(storesTable.merchantId, merchant.id)));
  if (!page) {
    res.status(404).json({ error: "Page not found" });
    return;
  }
  if (page.page.isHome && body.data.slug && body.data.slug !== page.page.slug) {
    res.status(400).json({ error: "The homepage slug cannot be changed" });
    return;
  }
  const [updated] = await db
    .update(storePagesTable)
    .set({ ...body.data, updatedAt: new Date() })
    .where(eq(storePagesTable.id, params.data.id))
    .returning();
  res.json(UpdateStorePageResponse.parse(updated));
});

router.delete("/store-pages/:id", async (req, res): Promise<void> => {
  const params = DeleteStorePageParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid page id" });
    return;
  }
  const merchant = getCurrentUser(res);
  const [page] = await db
    .select({ page: storePagesTable })
    .from(storePagesTable)
    .innerJoin(storesTable, eq(storesTable.id, storePagesTable.storeId))
    .where(and(eq(storePagesTable.id, params.data.id), eq(storesTable.merchantId, merchant.id)));
  if (!page) {
    res.status(404).json({ error: "Page not found" });
    return;
  }
  if (page.page.isHome) {
    res.status(400).json({ error: "The homepage cannot be deleted" });
    return;
  }
  await db.delete(storePagesTable).where(eq(storePagesTable.id, params.data.id));
  res.status(204).json(DeleteStorePageResponse.parse(undefined));
});

router.get("/stores/:id/theme", async (req, res): Promise<void> => {
  const params = GetStoreThemeParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid store id" });
    return;
  }
  const merchant = getCurrentUser(res);
  const store = await getStoreForMerchant(params.data.id, merchant.id);
  if (!store) {
    res.status(404).json({ error: "Store not found" });
    return;
  }
  const manifest = store.templateManifest ? templateManifestSchema.safeParse(store.templateManifest) : null;
  res.json(GetStoreThemeResponse.parse(storeTheme(store, manifest?.success ? manifest.data : null)));
});

router.put("/stores/:id/theme", async (req, res): Promise<void> => {
  const params = UpdateStoreThemeParams.safeParse(req.params);
  const body = UpdateStoreThemeBody.safeParse(req.body);
  if (!params.success || !body.success) {
    res.status(400).json({ error: "Theme contains unsupported values" });
    return;
  }
  const merchant = getCurrentUser(res);
  const store = await getStoreForMerchant(params.data.id, merchant.id);
  if (!store) {
    res.status(404).json({ error: "Store not found" });
    return;
  }
  const [updated] = await db
    .update(storesTable)
    .set({ themeConfig: body.data, updatedAt: new Date() })
    .where(and(eq(storesTable.id, store.id), eq(storesTable.merchantId, merchant.id)))
    .returning();
  const manifest = updated.templateManifest ? templateManifestSchema.safeParse(updated.templateManifest) : null;
  res.json(UpdateStoreThemeResponse.parse(storeTheme(updated, manifest?.success ? manifest.data : null)));
});

router.get("/stores/:id/preview", async (req, res): Promise<void> => {
  const params = GetStorePreviewParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid store id" });
    return;
  }
  const merchant = getCurrentUser(res);
  const store = await getStoreForMerchant(params.data.id, merchant.id);
  if (!store) {
    res.status(404).json({ error: "Store not found" });
    return;
  }
  const manifest = store.templateManifest ? templateManifestSchema.safeParse(store.templateManifest) : null;
  if (!store.templateVersionId || !manifest?.success) {
    res.status(409).json({ error: "This store has no usable template" });
    return;
  }
  const pages = await db.select().from(storePagesTable).where(eq(storePagesTable.storeId, store.id)).orderBy(storePagesTable.position, storePagesTable.id);
  res.json(
    GetStorePreviewResponse.parse({
      store: await storeDetail(store),
      manifest: manifest.data,
      assets: await getStoreAssets(store.templateVersionId),
      pages,
      theme: storeTheme(store, manifest.data),
    }),
  );
});

export default router;