import { createHash } from "node:crypto";
import { Readable } from "node:stream";
import { and, count, desc, eq, inArray, max } from "drizzle-orm";
import { Router, type IRouter } from "express";
import {
  CompleteProductImageUploadBody,
  CompleteProductImageUploadResponse,
  CreatePublicOrderBody,
  CreatePublicOrderResponse,
  ExtractProductFromUrlBody,
  ExtractProductFromUrlResponse,
  GenerateAiLandingPageBody,
  GenerateAiLandingPageResponse,
  GetPublicMediaParams,
  RequestProductImageUploadUrlBody,
  RequestProductImageUploadUrlResponse,
} from "@workspace/api-zod";
import {
  aiUsageTable,
  customersTable,
  db,
  mediaAssetsTable,
  ordersTable,
  pageRevisionsTable,
  productsTable,
  storePagesTable,
  storesTable,
  templateVersionsTable,
  type PageRevision,
} from "@workspace/db";
import { pageDocumentSchema, templateManifestSchema, type PageDocument } from "@workspace/template-system";
import { getCurrentUser, requireAuth, requireUser } from "../middlewares/requireAuth";
import { hasActiveAiEntitlement } from "../lib/entitlement";
import { AiProviderError, generateLandingContent } from "../lib/aiGeneration";
import { createProductImageUpload, readStoredObject, streamStoredObject } from "../lib/templateStorage";
import { extractPublicProductUrl, ProductExtractionError } from "../lib/urlExtraction";

const protectedRouter: IRouter = Router();
const publicRouter: IRouter = Router();
const rateWindows = new Map<number, { startedAt: number; count: number }>();

protectedRouter.use(requireAuth, requireUser);

function jsonObject(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function imageMagic(bytes: Buffer): "image/png" | "image/jpeg" | "image/webp" | null {
  if (bytes.length >= 8 && bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return "image/png";
  if (bytes.length >= 3 && bytes.subarray(0, 3).equals(Buffer.from([255, 216, 255]))) return "image/jpeg";
  if (bytes.length >= 12 && bytes.subarray(0, 4).toString() === "RIFF" && bytes.subarray(8, 12).toString() === "WEBP") return "image/webp";
  return null;
}

function toMediaUrl(id: number, isPublic = false) {
  return `${isPublic ? "/api/public/media" : "/api/media"}/${id}`;
}

function consumeGenerationRateLimit(merchantId: number) {
  const now = Date.now();
  const current = rateWindows.get(merchantId);
  if (!current || now - current.startedAt > 60 * 60_000) {
    rateWindows.set(merchantId, { startedAt: now, count: 1 });
    return true;
  }
  if (current.count >= 10) return false;
  current.count += 1;
  return true;
}

async function getOwnedPage(pageId: number, storeId: number, merchantId: number) {
  const [context] = await db
    .select({ page: storePagesTable, store: storesTable })
    .from(storePagesTable)
    .innerJoin(storesTable, eq(storesTable.id, storePagesTable.storeId))
    .where(and(eq(storePagesTable.id, pageId), eq(storePagesTable.storeId, storeId), eq(storesTable.merchantId, merchantId)));
  return context ?? null;
}

async function pageDocumentFromExisting(context: { page: typeof storePagesTable.$inferSelect; store: typeof storesTable.$inferSelect }, merchantId: number): Promise<{ revision: PageRevision | null; document: PageDocument }> {
  const [draft] = await db.select().from(pageRevisionsTable).where(and(eq(pageRevisionsTable.pageId, context.page.id), eq(pageRevisionsTable.status, "draft"))).orderBy(desc(pageRevisionsTable.revision)).limit(1);
  if (draft) return { revision: draft, document: pageDocumentSchema.parse(draft.document) };
  const [published] = await db.select().from(pageRevisionsTable).where(and(eq(pageRevisionsTable.pageId, context.page.id), eq(pageRevisionsTable.status, "published"))).orderBy(desc(pageRevisionsTable.revision)).limit(1);
  if (published) return { revision: null, document: pageDocumentSchema.parse(published.document) };
  const manifest = context.store.templateManifest ? templateManifestSchema.safeParse(context.store.templateManifest) : null;
  if (!manifest?.success) throw new Error("Store has no valid template manifest");
  return { revision: null, document: pageDocumentSchema.parse({ schemaVersion: "1.0", sections: manifest.data.sections }) };
}

function generatedDocument(content: Awaited<ReturnType<typeof generateLandingContent>>, product: { id: number; name: string; price: number; currency: string; description?: string | null; category?: string | null }, imageIds: number[]): PageDocument {
  const images = imageIds.map((id) => `media://${id}`);
  const money = new Intl.NumberFormat("ar-DZ", { style: "currency", currency: product.currency, maximumFractionDigits: 2 }).format(product.price);
  const sections: PageDocument["sections"] = [
    { id: "navigation", type: "navigation", enabled: true, props: { logo: product.name, links: [{ label: "الرئيسية", href: "#home" }, { label: "المزايا", href: "#benefits" }, { label: "اطلب الآن", href: "#order" }] } },
    { id: "hero", type: "hero", enabled: true, props: { eyebrow: product.category ?? "اختيارك الأفضل", title: content.headline, subtitle: content.subtitle, ctaLabel: content.ctaText, ctaHref: "#order", ...(images[0] ? { image: images[0] } : {}) } },
    { id: "product", type: "product", enabled: true, bindings: { productId: String(product.id) }, props: { title: product.name, description: content.description || product.description || "", priceLabel: `${money} · ${product.currency}`, buttonLabel: content.ctaText, ...(images[0] ? { image: images[0] } : {}) } },
    { id: "benefits", type: "benefits", enabled: true, props: { title: "لماذا هذا المنتج؟", items: content.benefits } },
  ];
  if (content.features.length) sections.push({ id: "features", type: "features", enabled: true, props: { title: "تفاصيل مهمة", items: content.features } });
  if (images.length) sections.push({ id: "gallery", type: "gallery", enabled: true, props: { title: "شاهد المنتج", images } });
  if (content.faq.length) sections.push({ id: "faq", type: "faq", enabled: true, props: { title: "أسئلة شائعة", items: content.faq } });
  sections.push(
    { id: "cta", type: "cta", enabled: true, props: { title: content.headline, subtitle: content.subtitle, buttonLabel: content.ctaText, buttonHref: "#order" } },
    { id: "order", type: "order-form", enabled: true, bindings: { productId: String(product.id) }, props: { title: "أكمل طلبك", buttonLabel: content.ctaText } },
    { id: "footer", type: "footer", enabled: true, props: { brand: product.name, description: content.description || product.description || "", links: [] } },
  );
  return pageDocumentSchema.parse({ schemaVersion: "1.0", sections });
}

protectedRouter.post("/ai/product-extract", async (req, res): Promise<void> => {
  const parsed = ExtractProductFromUrlBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  try {
    res.json(ExtractProductFromUrlResponse.parse(await extractPublicProductUrl(parsed.data.url)));
  } catch (error) {
    const code = error instanceof ProductExtractionError ? error.code : "EXTRACTION_UNAVAILABLE";
    res.status(422).json({ error: code, message: error instanceof Error ? error.message : "EXTRACTION_UNAVAILABLE" });
  }
});

protectedRouter.post("/ai/product-images/request-upload", async (req, res): Promise<void> => {
  const parsed = RequestProductImageUploadUrlBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const upload = await createProductImageUpload();
  res.json(RequestProductImageUploadUrlResponse.parse(upload));
});

protectedRouter.post("/ai/product-images/complete", async (req, res): Promise<void> => {
  const parsed = CompleteProductImageUploadBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const merchant = getCurrentUser(res);
  if (parsed.data.storeId) {
    const [store] = await db.select({ id: storesTable.id }).from(storesTable).where(and(eq(storesTable.id, parsed.data.storeId), eq(storesTable.merchantId, merchant.id)));
    if (!store) {
      res.status(403).json({ error: "Store does not belong to this merchant" });
      return;
    }
  }
  try {
    const bytes = await readStoredObject(parsed.data.objectPath, 8 * 1024 * 1024);
    const detected = imageMagic(bytes);
    if (!detected || detected !== parsed.data.contentType || bytes.length !== parsed.data.size) {
      res.status(400).json({ error: "Invalid image content" });
      return;
    }
    const [asset] = await db.insert(mediaAssetsTable).values({
      merchantId: merchant.id,
      storeId: parsed.data.storeId ?? null,
      objectPath: parsed.data.objectPath,
      originalName: parsed.data.originalName.replace(/[^\w.\-\u0600-\u06ff ]/g, "_").slice(0, 200),
      mimeType: detected,
      sizeBytes: bytes.length,
      checksum: createHash("sha256").update(bytes).digest("hex"),
    }).returning();
    res.status(201).json(CompleteProductImageUploadResponse.parse({ ...asset, url: toMediaUrl(asset.id) }));
  } catch {
    res.status(400).json({ error: "Uploaded image is unavailable or invalid" });
  }
});

protectedRouter.post("/ai/landing-pages/generate", async (req, res): Promise<void> => {
  const parsed = GenerateAiLandingPageBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const merchant = getCurrentUser(res);
  if (!await hasActiveAiEntitlement(merchant)) {
    res.status(403).json({ error: "ENTITLEMENT_REQUIRED", message: "يلزم وجود تجربة أو اشتراك نشط لإنشاء صفحة بالذكاء الاصطناعي." });
    return;
  }
  if (!consumeGenerationRateLimit(merchant.id)) {
    res.status(429).json({ error: "RATE_LIMITED", message: "تم الوصول إلى حد التوليد المؤقت. حاول لاحقاً." });
    return;
  }
  const prior = await db.select().from(aiUsageTable).where(and(eq(aiUsageTable.merchantId, merchant.id), eq(aiUsageTable.operation, "landing-page-generation"))).orderBy(desc(aiUsageTable.createdAt)).limit(30);
  if (prior.some((item) => jsonObject(item.metadata).idempotencyKey === parsed.data.idempotencyKey)) {
    res.status(409).json({ error: "DUPLICATE_REQUEST" });
    return;
  }
  const startedAt = Date.now();
  const [usage] = await db.insert(aiUsageTable).values({ merchantId: merchant.id, operation: "landing-page-generation", provider: "openai", model: process.env.OPENAI_MODEL ?? "gpt-5.6-terra", status: "pending", metadata: { idempotencyKey: parsed.data.idempotencyKey } }).returning();
  try {
    const [store] = await db.select().from(storesTable).where(and(eq(storesTable.id, parsed.data.storeId), eq(storesTable.merchantId, merchant.id)));
    if (!store) {
      res.status(403).json({ error: "Store does not belong to this merchant" });
      return;
    }
    const context = parsed.data.pageId ? await getOwnedPage(parsed.data.pageId, store.id, merchant.id) : (await db.select({ page: storePagesTable, store: storesTable }).from(storePagesTable).innerJoin(storesTable, eq(storesTable.id, store.id)).where(and(eq(storePagesTable.storeId, store.id), eq(storePagesTable.isHome, true))).limit(1))[0];
    if (!context) {
      res.status(404).json({ error: "Page not found" });
      return;
    }
    const extraction = parsed.data.sourceUrl ? await extractPublicProductUrl(parsed.data.sourceUrl).catch((error) => {
      if (error instanceof ProductExtractionError) return null;
      throw error;
    }) : null;
    const source = parsed.data.product;
    const name = source.name ?? extraction?.name;
    const price = source.price ?? extraction?.price;
    const description = source.description ?? extraction?.description;
    if (!name || price === null || price === undefined) {
      res.status(422).json({ error: "PRODUCT_INFORMATION_REQUIRED", message: "أدخل اسم المنتج وسعره أو استخدم رابطاً يحتوي على هذه البيانات." });
      return;
    }
    const imageIds = source.imageAssetIds;
    const media = imageIds.length ? await db.select().from(mediaAssetsTable).where(and(eq(mediaAssetsTable.merchantId, merchant.id), eq(mediaAssetsTable.storeId, store.id), inArray(mediaAssetsTable.id, imageIds))) : [];
    if (media.length !== imageIds.length || media.some((item) => !imageIds.includes(item.id))) {
      res.status(403).json({ error: "Product image does not belong to this store" });
      return;
    }
    const content = await generateLandingContent({ name, description, price, currency: source.currency, category: source.category, benefits: source.benefits, language: parsed.data.language, tone: parsed.data.tone, targetAudience: parsed.data.targetAudience, ctaStyle: parsed.data.ctaStyle });
    const [product] = await db.insert(productsTable).values({
      merchantId: merchant.id,
      storeId: store.id,
      name,
      description: description ?? null,
      price,
      currency: source.currency,
      sku: source.sku ?? null,
      category: source.category ?? null,
      benefits: source.benefits,
      imageUrl: extraction?.images[0] ?? (media[0] ? toMediaUrl(media[0].id) : null),
      status: "active",
    }).returning();
    if (media.length) await db.update(mediaAssetsTable).set({ productId: product.id }).where(and(eq(mediaAssetsTable.merchantId, merchant.id), eq(mediaAssetsTable.storeId, store.id), inArray(mediaAssetsTable.id, imageIds)));
    const document = generatedDocument(content, product, imageIds);
    const current = await pageDocumentFromExisting(context, merchant.id);
    const saved = await db.transaction(async (tx) => {
      let revision = current.revision;
      if (!revision) {
        const [highest] = await tx.select({ value: max(pageRevisionsTable.revision) }).from(pageRevisionsTable).where(eq(pageRevisionsTable.pageId, context.page.id));
        [revision] = await tx.insert(pageRevisionsTable).values({ pageId: context.page.id, revision: Number(highest?.value ?? 0) + 1, status: "draft", document, createdBy: merchant.id }).returning();
      } else {
        [revision] = await tx.update(pageRevisionsTable).set({ document, status: "draft", updatedAt: new Date() }).where(eq(pageRevisionsTable.id, revision.id)).returning();
      }
      return revision;
    });
    await db.update(aiUsageTable).set({ status: "success", latencyMs: Date.now() - startedAt, metadata: { idempotencyKey: parsed.data.idempotencyKey, pageId: context.page.id, productId: product.id } }).where(eq(aiUsageTable.id, usage.id));
    res.status(201).json(GenerateAiLandingPageResponse.parse({ pageId: context.page.id, storeId: store.id, productId: product.id, status: "draft", editorPath: `/dashboard/pages/${context.page.id}/editor`, document: saved.document }));
  } catch (error) {
    await db.update(aiUsageTable).set({ status: "failed", latencyMs: Date.now() - startedAt, errorCode: error instanceof AiProviderError ? error.code : "GENERATION_FAILED", errorMessage: error instanceof Error ? error.message.slice(0, 500) : "Generation failed" }).where(eq(aiUsageTable.id, usage.id));
    if (error instanceof AiProviderError) {
      res.status(error.code === "AI_INVALID_OUTPUT" ? 422 : 503).json({ error: error.code, message: error.message });
      return;
    }
    if (error instanceof ProductExtractionError) {
      res.status(422).json({ error: error.code, message: error.message });
      return;
    }
    res.status(500).json({ error: "GENERATION_FAILED" });
  }
});

protectedRouter.get("/media/:id", async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  const merchant = getCurrentUser(res);
  if (!Number.isInteger(id) || id < 1) {
    res.status(404).json({ error: "Media not found" });
    return;
  }
  const [asset] = await db.select().from(mediaAssetsTable).where(and(eq(mediaAssetsTable.id, id), eq(mediaAssetsTable.merchantId, merchant.id)));
  if (!asset) {
    res.status(404).json({ error: "Media not found" });
    return;
  }
  const stored = await streamStoredObject(asset.objectPath);
  res.setHeader("Content-Type", asset.mimeType);
  res.setHeader("Cache-Control", "private, max-age=3600");
  Readable.from(stored.file.createReadStream()).pipe(res);
});

publicRouter.post("/public/orders", async (req, res): Promise<void> => {
  const parsed = CreatePublicOrderBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [pageContext] = await db.select({ page: storePagesTable, store: storesTable }).from(storePagesTable).innerJoin(storesTable, eq(storesTable.id, storePagesTable.storeId)).where(eq(storePagesTable.id, parsed.data.pageId));
  if (!pageContext || !pageContext.store || pageContext.page.status !== "published") {
    res.status(404).json({ error: "Page is not published" });
    return;
  }
  const [published] = await db.select({ id: pageRevisionsTable.id }).from(pageRevisionsTable).where(and(eq(pageRevisionsTable.pageId, pageContext.page.id), eq(pageRevisionsTable.status, "published"))).limit(1);
  if (!published) {
    res.status(404).json({ error: "Page is not published" });
    return;
  }
  const [product] = await db.select().from(productsTable).where(and(eq(productsTable.id, parsed.data.productId), eq(productsTable.merchantId, pageContext.store.merchantId), eq(productsTable.storeId, pageContext.store.id), eq(productsTable.status, "active")));
  if (!product) {
    res.status(404).json({ error: "Product not found" });
    return;
  }
  const [duplicate] = await db.select().from(ordersTable).where(and(eq(ordersTable.merchantId, pageContext.store.merchantId), eq(ordersTable.idempotencyKey, parsed.data.idempotencyKey))).limit(1);
  if (duplicate) {
    const [customer] = duplicate.customerId ? await db.select().from(customersTable).where(eq(customersTable.id, duplicate.customerId)) : [];
    if (customer) {
      res.status(201).json(CreatePublicOrderResponse.parse({ order: duplicate, customer }));
      return;
    }
  }
  const total = Math.round(product.price * parsed.data.quantity * 100) / 100;
  const now = new Date();
  const result = await db.transaction(async (tx) => {
    const [existingCustomer] = await tx.select().from(customersTable).where(and(eq(customersTable.merchantId, pageContext.store.merchantId), eq(customersTable.phone, parsed.data.phone))).limit(1);
    const customer = existingCustomer
      ? (await tx.update(customersTable).set({ name: parsed.data.customerName, ordersCount: existingCustomer.ordersCount + 1, totalSpent: Math.round((existingCustomer.totalSpent + total) * 100) / 100, lastOrderAt: now }).where(eq(customersTable.id, existingCustomer.id)).returning())[0]
      : (await tx.insert(customersTable).values({ merchantId: pageContext.store.merchantId, name: parsed.data.customerName, phone: parsed.data.phone, ordersCount: 1, totalSpent: total, lastOrderAt: now }).returning())[0];
    const [order] = await tx.insert(ordersTable).values({
      merchantId: pageContext.store.merchantId,
      customerId: customer.id,
      storeId: pageContext.store.id,
      pageId: pageContext.page.id,
      productId: product.id,
      productNameSnapshot: product.name,
      customerName: parsed.data.customerName,
      phone: parsed.data.phone,
      quantity: parsed.data.quantity,
      unitPrice: product.price,
      subtotal: total,
      total,
      currency: product.currency,
      paymentMethod: parsed.data.paymentMethod,
      wilaya: parsed.data.wilaya ?? null,
      commune: parsed.data.commune ?? null,
      address: parsed.data.address ?? null,
      notes: parsed.data.notes ?? null,
      idempotencyKey: parsed.data.idempotencyKey,
      status: "pending",
      source: "landing-page",
    }).returning();
    return { order, customer };
  });
  res.status(201).json(CreatePublicOrderResponse.parse(result));
});

publicRouter.get("/public/media/:id", async (req, res): Promise<void> => {
  const params = GetPublicMediaParams.safeParse(req.params);
  if (!params.success) {
    res.status(404).json({ error: "Media not found" });
    return;
  }
  const [asset] = await db.select({ asset: mediaAssetsTable, page: storePagesTable }).from(mediaAssetsTable).innerJoin(storePagesTable, eq(storePagesTable.storeId, mediaAssetsTable.storeId)).where(and(eq(mediaAssetsTable.id, params.data.id), eq(storePagesTable.status, "published")));
  if (!asset) {
    res.status(404).json({ error: "Media not found" });
    return;
  }
  const stored = await streamStoredObject(asset.asset.objectPath);
  res.setHeader("Content-Type", asset.asset.mimeType);
  res.setHeader("Cache-Control", "public, max-age=3600");
  Readable.from(stored.file.createReadStream()).pipe(res);
});

export { protectedRouter as aiRouter, publicRouter as publicAiRouter };