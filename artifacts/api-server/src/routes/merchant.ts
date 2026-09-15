import { and, count, desc, eq, inArray, isNull } from "drizzle-orm";
import { randomBytes } from "node:crypto";
import { resolveTxt } from "node:dns/promises";
import { Router, type IRouter } from "express";
import {
  CreateDomainBody,
  CreateLandingPageBody,
  CreateProductBody,
  DeleteDomainParams,
  DeleteLandingPageParams,
  DeleteProductParams,
  DeleteStoreParams,
  GetAccessStatusResponse,
  GetDashboardSummaryResponse,
  GetMeResponse,
  GetPixelResponse,
  GetWalletResponse,
  ListCustomersResponse,
  ListDomainsResponse,
  ListLandingPagesResponse,
  ListOrdersResponse,
  ListProductsResponse,
  ListStoresResponse,
  UpdateLandingPageBody,
  UpdateLandingPageParams,
  UpdateMeBody,
  UpdatePixelBody,
  UpdateProductBody,
  UpdateProductParams,
  UpdateStoreBody,
  UpdateStoreParams,
  UpdateMeResponse,
  UpdateLandingPageResponse,
  UpdatePixelResponse,
  UpdateProductResponse,
  UpdateStoreResponse,
  CreateLandingPageResponse,
  CreateProductResponse,
  CreateDomainResponse,
  DeleteDomainResponse,
  UpdateDomainBody,
  UpdateDomainParams,
  UpdateDomainResponse,
  VerifyDomainParams,
  VerifyDomainResponse,
  DeleteLandingPageResponse,
  DeleteProductResponse,
  DeleteStoreResponse,
} from "@workspace/api-zod";
import {
  db,
  customersTable,
  domainsTable,
  landingPagesTable,
  ordersTable,
  pixelsTable,
  productsTable,
  storesTable,
  templatesTable,
  templateVersionsTable,
  usersTable,
  walletTransactionsTable,
} from "@workspace/db";
import { getCurrentUser, requireAuth, requireUser } from "../middlewares/requireAuth";
import { getEntitlementStatus } from "../lib/entitlement";
import { isValidStoreSlug, normalizeStoreSlug } from "../lib/storeSlug";
import { publicStoreDomain, publicStoreUrl } from "../lib/publicHost";
import { normalizeCustomHostname, verificationRecord, verificationValue } from "../lib/domainValidation";

const router: IRouter = Router();

type Merchant = ReturnType<typeof getCurrentUser>;

async function getWalletTotals(merchantId: number) {
  const transactions = await db
    .select()
    .from(walletTransactionsTable)
    .where(eq(walletTransactionsTable.merchantId, merchantId));

  const totalCredits = transactions
    .filter((transaction) => transaction.type === "credit")
    .reduce((sum, transaction) => sum + transaction.amount, 0);
  const totalDebits = transactions
    .filter((transaction) => transaction.type === "debit")
    .reduce((sum, transaction) => sum + transaction.amount, 0);

  return {
    totalCredits,
    totalDebits,
    balance: totalCredits - totalDebits,
    transactions,
  };
}

function merchantResponse(
  merchant: Merchant,
  walletBalance: number,
): ReturnType<typeof GetMeResponse.parse> {
  return {
    id: merchant.id,
    clerkUserId: merchant.clerkUserId,
    fullName: merchant.fullName,
    email: merchant.email,
    companyName: merchant.companyName,
    role: merchant.role,
    walletBalance,
    createdAt: merchant.createdAt,
  };
}

router.use(requireAuth, requireUser);

router.get("/me", async (req, res): Promise<void> => {
  const merchant = getCurrentUser(res);
  const wallet = await getWalletTotals(merchant.id);
  res.json(GetMeResponse.parse(merchantResponse(merchant, wallet.balance)));
});

router.get("/me/access-status", async (_req, res): Promise<void> => {
  const merchant = getCurrentUser(res);
  res.json(GetAccessStatusResponse.parse(await getEntitlementStatus(merchant)));
});

router.patch("/me", async (req, res): Promise<void> => {
  const parsed = UpdateMeBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const merchant = getCurrentUser(res);
  const [updated] = await db
    .update(usersTable)
    .set(parsed.data)
    .where(eq(usersTable.id, merchant.id))
    .returning();
  const wallet = await getWalletTotals(merchant.id);
  res.json(UpdateMeResponse.parse(merchantResponse(updated, wallet.balance)));
});

router.get("/dashboard/summary", async (req, res): Promise<void> => {
  const merchant = getCurrentUser(res);
  const [
    landingPageCount,
    storeCount,
    productCount,
    orderCount,
    customerCount,
    landingPages,
    stores,
    wallet,
  ] = await Promise.all([
    db.select({ value: count() }).from(landingPagesTable).where(eq(landingPagesTable.merchantId, merchant.id)),
    db.select({ value: count() }).from(storesTable).where(eq(storesTable.merchantId, merchant.id)),
    db.select({ value: count() }).from(productsTable).where(eq(productsTable.merchantId, merchant.id)),
    db.select({ value: count() }).from(ordersTable).where(eq(ordersTable.merchantId, merchant.id)),
    db.select({ value: count() }).from(customersTable).where(eq(customersTable.merchantId, merchant.id)),
    db.select().from(landingPagesTable).where(eq(landingPagesTable.merchantId, merchant.id)).orderBy(desc(landingPagesTable.createdAt)).limit(5),
    db.select().from(storesTable).where(eq(storesTable.merchantId, merchant.id)).orderBy(desc(storesTable.createdAt)).limit(5),
    getWalletTotals(merchant.id),
  ]);

  const recentActivity = [
    ...landingPages.map((item) => ({
      id: item.id,
      type: "landing-page",
      title: `تم إنشاء صفحة ${item.name}`,
      createdAt: item.createdAt,
    })),
    ...stores.map((item) => ({
      id: item.id + 100000,
      type: "store",
      title: `تم إنشاء متجر ${item.name}`,
      createdAt: item.createdAt,
    })),
    ...wallet.transactions.map((item) => ({
      id: item.id + 200000,
      type: item.type === "credit" ? "wallet-credit" : "wallet-debit",
      title: item.description,
      createdAt: item.createdAt,
    })),
  ]
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
    .slice(0, 6);

  res.json(
    GetDashboardSummaryResponse.parse({
      merchant: merchantResponse(merchant, wallet.balance),
      stats: {
        landingPages: Number(landingPageCount[0]?.value ?? 0),
        stores: Number(storeCount[0]?.value ?? 0),
        products: Number(productCount[0]?.value ?? 0),
        orders: Number(orderCount[0]?.value ?? 0),
        customers: Number(customerCount[0]?.value ?? 0),
        walletBalance: wallet.balance,
      },
      recentActivity,
    }),
  );
});

router.get("/landing-pages", async (_req, res): Promise<void> => {
  const merchant = getCurrentUser(res);
  const pages = await db
    .select()
    .from(landingPagesTable)
    .where(eq(landingPagesTable.merchantId, merchant.id))
    .orderBy(desc(landingPagesTable.createdAt));
  res.json(ListLandingPagesResponse.parse(pages));
});

router.post("/landing-pages", async (req, res): Promise<void> => {
  const parsed = CreateLandingPageBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const merchant = getCurrentUser(res);
  const [page] = await db.insert(landingPagesTable).values({ ...parsed.data, merchantId: merchant.id }).returning();
  res.status(201).json(CreateLandingPageResponse.parse(page));
});

router.patch("/landing-pages/:id", async (req, res): Promise<void> => {
  const params = UpdateLandingPageParams.safeParse(req.params);
  const body = UpdateLandingPageBody.safeParse(req.body);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }
  const merchant = getCurrentUser(res);
  const [page] = await db
    .update(landingPagesTable)
    .set({ ...body.data, updatedAt: new Date() })
    .where(and(eq(landingPagesTable.id, params.data.id), eq(landingPagesTable.merchantId, merchant.id)))
    .returning();
  if (!page) {
    res.status(404).json({ error: "Landing page not found" });
    return;
  }
  res.json(UpdateLandingPageResponse.parse(page));
});

router.delete("/landing-pages/:id", async (req, res): Promise<void> => {
  const params = DeleteLandingPageParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const merchant = getCurrentUser(res);
  const deleted = await db
    .delete(landingPagesTable)
    .where(and(eq(landingPagesTable.id, params.data.id), eq(landingPagesTable.merchantId, merchant.id)))
    .returning({ id: landingPagesTable.id });
  if (!deleted[0]) {
    res.status(404).json({ error: "Landing page not found" });
    return;
  }
  res.status(204).json(DeleteLandingPageResponse.parse(undefined));
});

router.get("/stores", async (_req, res): Promise<void> => {
  const merchant = getCurrentUser(res);
  const stores = await db
    .select({ store: storesTable, templateName: templatesTable.name })
    .from(storesTable)
    .leftJoin(templateVersionsTable, eq(templateVersionsTable.id, storesTable.templateVersionId))
    .leftJoin(templatesTable, eq(templatesTable.id, templateVersionsTable.templateId))
    .where(eq(storesTable.merchantId, merchant.id))
    .orderBy(desc(storesTable.createdAt));
  const productCounts = await db
    .select({ storeId: productsTable.storeId, value: count() })
    .from(productsTable)
    .where(and(eq(productsTable.merchantId, merchant.id)))
    .groupBy(productsTable.storeId);
  const counts = new Map(productCounts.map((item) => [item.storeId, Number(item.value)]));
  res.json(ListStoresResponse.parse(stores.map(({ store, templateName }) => ({ ...store, publicUrl: publicStoreUrl(store.slug), templateName: templateName ?? null, productsCount: counts.get(store.id) ?? 0 }))));
});

router.post("/stores", async (req, res): Promise<void> => {
  res.status(400).json({ error: "Choose a published template version to create a store" });
});

router.patch("/stores/:id", async (req, res): Promise<void> => {
  const params = UpdateStoreParams.safeParse(req.params);
  const body = UpdateStoreBody.safeParse(req.body);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }
  const merchant = getCurrentUser(res);
  if (body.data.slug && !isValidStoreSlug(body.data.slug)) {
    res.status(400).json({ error: "Store slug is invalid or reserved" });
    return;
  }
  const [store] = await db
    .update(storesTable)
    .set({ ...body.data, ...(body.data.slug ? { slug: normalizeStoreSlug(body.data.slug) } : {}), updatedAt: new Date() })
    .where(and(eq(storesTable.id, params.data.id), eq(storesTable.merchantId, merchant.id)))
    .returning();
  if (!store) {
    res.status(404).json({ error: "Store not found" });
    return;
  }
  const productsCount = await db.select({ value: count() }).from(productsTable).where(eq(productsTable.storeId, store.id));
  res.json(UpdateStoreResponse.parse({ ...store, publicUrl: publicStoreUrl(store.slug), productsCount: Number(productsCount[0]?.value ?? 0) }));
});

router.delete("/stores/:id", async (req, res): Promise<void> => {
  const params = DeleteStoreParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const merchant = getCurrentUser(res);
  const deleted = await db
    .delete(storesTable)
    .where(and(eq(storesTable.id, params.data.id), eq(storesTable.merchantId, merchant.id)))
    .returning({ id: storesTable.id });
  if (!deleted[0]) {
    res.status(404).json({ error: "Store not found" });
    return;
  }
  res.status(204).json(DeleteStoreResponse.parse(undefined));
});

router.get("/products", async (_req, res): Promise<void> => {
  const merchant = getCurrentUser(res);
  const products = await db
    .select({ product: productsTable, storeName: storesTable.name })
    .from(productsTable)
    .leftJoin(storesTable, and(eq(productsTable.storeId, storesTable.id), eq(storesTable.merchantId, merchant.id)))
    .where(eq(productsTable.merchantId, merchant.id))
    .orderBy(desc(productsTable.createdAt));
  res.json(ListProductsResponse.parse(products.map(({ product, storeName }) => ({ ...product, storeName: storeName ?? null }))));
});

router.post("/products", async (req, res): Promise<void> => {
  const parsed = CreateProductBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const merchant = getCurrentUser(res);
  if (parsed.data.storeId) {
    const store = await db.select({ id: storesTable.id }).from(storesTable).where(and(eq(storesTable.id, parsed.data.storeId), eq(storesTable.merchantId, merchant.id)));
    if (!store[0]) {
      res.status(400).json({ error: "Store does not belong to this merchant" });
      return;
    }
  }
  const [product] = await db.insert(productsTable).values({ ...parsed.data, merchantId: merchant.id }).returning();
  const [store] = product.storeId ? await db.select({ name: storesTable.name }).from(storesTable).where(eq(storesTable.id, product.storeId)) : [];
  res.status(201).json(CreateProductResponse.parse({ ...product, storeName: store?.name ?? null }));
});

router.patch("/products/:id", async (req, res): Promise<void> => {
  const params = UpdateProductParams.safeParse(req.params);
  const body = UpdateProductBody.safeParse(req.body);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }
  const merchant = getCurrentUser(res);
  if (body.data.storeId) {
    const store = await db.select({ id: storesTable.id }).from(storesTable).where(and(eq(storesTable.id, body.data.storeId), eq(storesTable.merchantId, merchant.id)));
    if (!store[0]) {
      res.status(400).json({ error: "Store does not belong to this merchant" });
      return;
    }
  }
  const [product] = await db
    .update(productsTable)
    .set({ ...body.data, updatedAt: new Date() })
    .where(and(eq(productsTable.id, params.data.id), eq(productsTable.merchantId, merchant.id)))
    .returning();
  if (!product) {
    res.status(404).json({ error: "Product not found" });
    return;
  }
  const [store] = product.storeId ? await db.select({ name: storesTable.name }).from(storesTable).where(eq(storesTable.id, product.storeId)) : [];
  res.json(UpdateProductResponse.parse({ ...product, storeName: store?.name ?? null }));
});

router.delete("/products/:id", async (req, res): Promise<void> => {
  const params = DeleteProductParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const merchant = getCurrentUser(res);
  const deleted = await db
    .delete(productsTable)
    .where(and(eq(productsTable.id, params.data.id), eq(productsTable.merchantId, merchant.id)))
    .returning({ id: productsTable.id });
  if (!deleted[0]) {
    res.status(404).json({ error: "Product not found" });
    return;
  }
  res.status(204).json(DeleteProductResponse.parse(undefined));
});

router.get("/orders", async (_req, res): Promise<void> => {
  const merchant = getCurrentUser(res);
  const orders = await db.select().from(ordersTable).where(eq(ordersTable.merchantId, merchant.id)).orderBy(desc(ordersTable.createdAt));
  res.json(ListOrdersResponse.parse(orders));
});

router.get("/customers", async (_req, res): Promise<void> => {
  const merchant = getCurrentUser(res);
  const customers = await db.select().from(customersTable).where(eq(customersTable.merchantId, merchant.id)).orderBy(desc(customersTable.createdAt));
  res.json(ListCustomersResponse.parse(customers));
});

router.get("/wallet", async (_req, res): Promise<void> => {
  const merchant = getCurrentUser(res);
  const wallet = await getWalletTotals(merchant.id);
  res.json(
    GetWalletResponse.parse({
      balance: wallet.balance,
      totalCredits: wallet.totalCredits,
      totalDebits: wallet.totalDebits,
      transactions: wallet.transactions,
    }),
  );
});

router.get("/pixel", async (req, res): Promise<void> => {
  const merchant = getCurrentUser(res);
  const requestedStoreId = req.query.storeId ? Number(req.query.storeId) : undefined;
  const [pixel] = await db.select().from(pixelsTable).where(
    requestedStoreId && Number.isInteger(requestedStoreId)
      ? and(eq(pixelsTable.merchantId, merchant.id), eq(pixelsTable.storeId, requestedStoreId))
      : eq(pixelsTable.merchantId, merchant.id),
  );
  res.json(
    GetPixelResponse.parse({
      id: pixel?.id ?? null,
      storeId: pixel?.storeId ?? null,
      pixelId: pixel?.pixelId ?? null,
      enabled: pixel?.enabled ?? false,
      accessTokenConfigured: false,
      platform: "tiktok",
    }),
  );
});

router.put("/pixel", async (req, res): Promise<void> => {
  const parsed = UpdatePixelBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const merchant = getCurrentUser(res);
  if (parsed.data.storeId) {
    const [store] = await db
      .select({ id: storesTable.id })
      .from(storesTable)
      .where(and(eq(storesTable.id, parsed.data.storeId), eq(storesTable.merchantId, merchant.id)));
    if (!store) {
      res.status(400).json({ error: "Store does not belong to this merchant" });
      return;
    }
  }
  const pixelStoreFilter = parsed.data.storeId
    ? eq(pixelsTable.storeId, parsed.data.storeId)
    : isNull(pixelsTable.storeId);
  const [existing] = await db
    .select({ id: pixelsTable.id })
    .from(pixelsTable)
    .where(and(eq(pixelsTable.merchantId, merchant.id), pixelStoreFilter))
    .limit(1);
  const [pixel] = existing
    ? await db.update(pixelsTable)
      .set({ pixelId: parsed.data.pixelId, enabled: parsed.data.enabled })
      .where(eq(pixelsTable.id, existing.id))
      .returning()
    : await db.insert(pixelsTable)
      .values({ merchantId: merchant.id, storeId: parsed.data.storeId ?? null, pixelId: parsed.data.pixelId, enabled: parsed.data.enabled })
      .returning();
  res.json(UpdatePixelResponse.parse({ ...pixel, accessTokenConfigured: false, platform: "tiktok" }));
});

router.get("/domains", async (_req, res): Promise<void> => {
  const merchant = getCurrentUser(res);
  const domains = await db.select().from(domainsTable).where(eq(domainsTable.merchantId, merchant.id)).orderBy(desc(domainsTable.createdAt));
  res.json(ListDomainsResponse.parse(domains));
});

router.post("/domains", async (req, res): Promise<void> => {
  const parsed = CreateDomainBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const merchant = getCurrentUser(res);
  let hostname: string;
  try {
    hostname = normalizeCustomHostname(parsed.data.name);
    if (hostname === publicStoreDomain() || hostname.endsWith(`.${publicStoreDomain()}`)) {
      throw new Error("Use a separate custom domain instead of a LANDING IQ AI hostname");
    }
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : "Invalid hostname" });
    return;
  }
  const [existingDomain] = await db.select({ id: domainsTable.id }).from(domainsTable).where(eq(domainsTable.name, hostname)).limit(1);
  if (existingDomain) {
    res.status(409).json({ error: "This domain is already connected" });
    return;
  }
  if (parsed.data.landingPageId) {
    const page = await db.select({ id: landingPagesTable.id }).from(landingPagesTable).where(and(eq(landingPagesTable.id, parsed.data.landingPageId), eq(landingPagesTable.merchantId, merchant.id)));
    if (!page[0]) {
      res.status(400).json({ error: "Landing page does not belong to this merchant" });
      return;
    }
  }
  if (parsed.data.storeId) {
    const store = await db.select({ id: storesTable.id }).from(storesTable).where(and(eq(storesTable.id, parsed.data.storeId), eq(storesTable.merchantId, merchant.id)));
    if (!store[0]) {
      res.status(400).json({ error: "Store does not belong to this merchant" });
      return;
    }
  }
  let domain: typeof domainsTable.$inferSelect | undefined;
  try {
    [domain] = await db.insert(domainsTable).values({
      ...parsed.data,
      name: hostname,
      merchantId: merchant.id,
      status: "pending",
      verificationToken: randomBytes(24).toString("hex"),
      verifiedAt: null,
    }).returning();
  } catch {
    res.status(409).json({ error: "This domain is already connected" });
    return;
  }
  res.status(201).json(CreateDomainResponse.parse(domain));
});

router.patch("/domains/:id", async (req, res): Promise<void> => {
  const params = UpdateDomainParams.safeParse(req.params);
  const body = UpdateDomainBody.safeParse(req.body);
  if (!params.success || !body.success) {
    res.status(400).json({ error: "Invalid domain update" });
    return;
  }
  const merchant = getCurrentUser(res);
  const [domain] = await db
    .update(domainsTable)
    .set({ status: body.data.status, updatedAt: new Date() })
    .where(and(eq(domainsTable.id, params.data.id), eq(domainsTable.merchantId, merchant.id)))
    .returning();
  if (!domain) {
    res.status(404).json({ error: "Domain not found" });
    return;
  }
  res.json(UpdateDomainResponse.parse(domain));
});

router.post("/domains/:id/verify", async (req, res): Promise<void> => {
  const params = VerifyDomainParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid domain id" });
    return;
  }
  const merchant = getCurrentUser(res);
  const [domain] = await db
    .select()
    .from(domainsTable)
    .where(and(eq(domainsTable.id, params.data.id), eq(domainsTable.merchantId, merchant.id)))
    .limit(1);
  if (!domain) {
    res.status(404).json({ error: "Domain not found" });
    return;
  }
  if (!domain.verificationToken) {
    res.status(409).json({ error: "This domain does not have a verification token" });
    return;
  }
  try {
    const records = await resolveTxt(verificationRecord(domain.name, domain.verificationToken));
    const values = records.flat();
    if (!values.includes(verificationValue(domain.verificationToken))) {
      res.status(409).json({ error: "Verification TXT record was not found", record: verificationRecord(domain.name, domain.verificationToken), value: verificationValue(domain.verificationToken) });
      return;
    }
  } catch {
    res.status(409).json({ error: "Verification TXT record was not found", record: verificationRecord(domain.name, domain.verificationToken), value: verificationValue(domain.verificationToken) });
    return;
  }
  const [verified] = await db
    .update(domainsTable)
    .set({ status: "active", verifiedAt: new Date(), updatedAt: new Date() })
    .where(eq(domainsTable.id, domain.id))
    .returning();
  res.json(VerifyDomainResponse.parse(verified));
});

router.delete("/domains/:id", async (req, res): Promise<void> => {
  const params = DeleteDomainParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const merchant = getCurrentUser(res);
  const deleted = await db
    .delete(domainsTable)
    .where(and(eq(domainsTable.id, params.data.id), eq(domainsTable.merchantId, merchant.id)))
    .returning({ id: domainsTable.id });
  if (!deleted[0]) {
    res.status(404).json({ error: "Domain not found" });
    return;
  }
  res.status(204).json(DeleteDomainResponse.parse(undefined));
});

export default router;