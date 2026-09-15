import { and, desc, eq } from "drizzle-orm";
import { Router, type IRouter } from "express";
import {
  ActivateAdminSubscriptionBody,
  ActivateAdminSubscriptionParams,
  ActivateAdminSubscriptionResponse,
  AdjustAdminBalanceBody,
  AdjustAdminBalanceParams,
  AdjustAdminBalanceResponse,
  ExtendAdminSubscriptionBody,
  ExtendAdminSubscriptionParams,
  ExtendAdminSubscriptionResponse,
  GetAdminCustomerParams,
  GetAdminCustomerResponse,
  GetAdminLandingPageParams,
  GetAdminLandingPageResponse,
  GetAdminOrderParams,
  GetAdminOrderResponse,
  GetAdminOverviewResponse,
  GetAdminProductParams,
  GetAdminProductResponse,
  GetAdminStoreParams,
  GetAdminStoreResponse,
  PublishAdminStoreParams,
  PublishAdminStoreResponse,
  GetAdminUserParams,
  GetAdminUserResponse,
  GetAdminSettingsResponse,
  ListAdminAiUsageQueryParams,
  ListAdminAiUsageResponse,
  ListAdminAuditLogsQueryParams,
  ListAdminAuditLogsResponse,
  ListAdminBalancesQueryParams,
  ListAdminBalancesResponse,
  ListAdminCustomersQueryParams,
  ListAdminCustomersResponse,
  ListAdminLandingPagesQueryParams,
  ListAdminLandingPagesResponse,
  ListAdminOrdersQueryParams,
  ListAdminOrdersResponse,
  ListAdminProductsQueryParams,
  ListAdminProductsResponse,
  ListAdminStoresQueryParams,
  ListAdminStoresResponse,
  ListAdminSubscriptionsQueryParams,
  ListAdminSubscriptionsResponse,
  ListAdminUsersQueryParams,
  ListAdminUsersResponse,
  RevokeAdminSubscriptionParams,
  RevokeAdminSubscriptionResponse,
  UpdateAdminSettingsBody,
  UpdateAdminSettingsResponse,
  UpdateAdminUserRoleBody,
  UpdateAdminUserRoleParams,
  UpdateAdminUserRoleResponse,
  UpdateAdminUserStatusBody,
  UpdateAdminUserStatusParams,
  UpdateAdminUserStatusResponse,
  UnpublishAdminStoreParams,
  UnpublishAdminStoreResponse,
} from "@workspace/api-zod";
import {
  adminActionsTable,
  aiUsageTable,
  customersTable,
  db,
  landingPagesTable,
  ordersTable,
  pageRevisionsTable,
  platformSettingsTable,
  productsTable,
  storePagesTable,
  storesTable,
  subscriptionsTable,
  templatesTable,
  templateVersionsTable,
  trialsTable,
  usersTable,
  walletTransactionsTable,
} from "@workspace/db";
import {
  getCurrentUser,
  requireAuth,
  requireRole,
  requireUser,
} from "../middlewares/requireAuth";
import { getStorePublishingState, storePublishingResponse } from "../lib/storePublishing";

const router: IRouter = Router();
router.use("/admin", requireAuth, requireUser, requireRole("ADMIN"));

type PageQuery = { page: number; pageSize: number };
type AnyRecord = Record<string, unknown>;

function parseQuery<T extends { page?: number; pageSize?: number }>(query: T): PageQuery {
  return {
    page: Math.max(1, Number(query.page ?? 1)),
    pageSize: Math.min(100, Math.max(1, Number(query.pageSize ?? 25))),
  };
}

function pageResponse<T>(items: T[], query: PageQuery, total = items.length) {
  const start = (query.page - 1) * query.pageSize;
  return { items: items.slice(start, start + query.pageSize), page: query.page, pageSize: query.pageSize, total };
}

function textMatches(value: unknown, search?: string) {
  if (!search) return true;
  return String(value ?? "").toLocaleLowerCase().includes(search.toLocaleLowerCase());
}

function safeMetadata(value: unknown): AnyRecord {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const output: AnyRecord = {};
  for (const [key, item] of Object.entries(value)) {
    if (!/token|secret|password|key|credential/i.test(key)) output[key] = item;
  }
  return output;
}

async function walletSummary(userId: number) {
  const transactions = await db
    .select()
    .from(walletTransactionsTable)
    .where(eq(walletTransactionsTable.merchantId, userId))
    .orderBy(desc(walletTransactionsTable.createdAt));
  const totalCredits = transactions.filter((item) => item.type === "credit").reduce((sum, item) => sum + item.amount, 0);
  const totalDebits = transactions.filter((item) => item.type === "debit").reduce((sum, item) => sum + item.amount, 0);
  return { balance: totalCredits - totalDebits, totalCredits, totalDebits, transactions };
}

async function writeAudit(adminId: number, action: string, targetUserId: number | null, entityType: string, entityId: number | string | null, metadata: AnyRecord) {
  await db.insert(adminActionsTable).values({
    adminId,
    targetUserId,
    action,
    entityType,
    entityId: entityId === null ? null : String(entityId),
    metadata: safeMetadata(metadata),
  });
}

async function adminLogItems() {
  const rows = await db
    .select({ log: adminActionsTable, adminName: usersTable.fullName })
    .from(adminActionsTable)
    .innerJoin(usersTable, eq(usersTable.id, adminActionsTable.adminId))
    .orderBy(desc(adminActionsTable.createdAt));
  return rows.map(({ log, adminName }) => ({ ...log, adminName, metadata: safeMetadata(log.metadata) }));
}

async function storeSummary(store: typeof storesTable.$inferSelect) {
  const [owner] = await db.select().from(usersTable).where(eq(usersTable.id, store.merchantId));
  const [template] = store.templateVersionId
    ? await db
        .select({ name: templatesTable.name })
        .from(templateVersionsTable)
        .innerJoin(templatesTable, eq(templatesTable.id, templateVersionsTable.templateId))
        .where(eq(templateVersionsTable.id, store.templateVersionId))
    : [];
  const pages = await db.select().from(storePagesTable).where(eq(storePagesTable.storeId, store.id));
  const products = await db.select().from(productsTable).where(eq(productsTable.storeId, store.id));
  const orders = await db.select().from(ordersTable).where(eq(ordersTable.storeId, store.id));
  return {
    id: store.id,
    name: store.name,
    slug: store.slug,
    status: store.status,
    ownerId: store.merchantId,
    ownerName: owner?.fullName ?? "Unknown",
    ownerEmail: owner?.email ?? null,
    templateName: template?.name ?? null,
    pagesCount: pages.length,
    productsCount: products.length,
    ordersCount: orders.length,
    createdAt: store.createdAt,
    updatedAt: store.updatedAt,
  };
}

async function subscriptionView(userId: number) {
  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, userId));
  const [subscription] = await db.select().from(subscriptionsTable).where(eq(subscriptionsTable.merchantId, userId)).orderBy(desc(subscriptionsTable.createdAt)).limit(1);
  const [trial] = await db.select().from(trialsTable).where(eq(trialsTable.merchantId, userId)).limit(1);
  if (!subscription) return null;
  return {
    ...subscription,
    userId,
    userName: user?.fullName ?? "Unknown",
    email: user?.email ?? null,
    trial: trial
      ? { id: trial.id, userId, status: trial.status, startsAt: trial.startsAt, endsAt: trial.endsAt }
      : null,
  };
}

async function userSummary(user: typeof usersTable.$inferSelect) {
  const wallet = await walletSummary(user.id);
  const stores = await db.select({ id: storesTable.id }).from(storesTable).where(eq(storesTable.merchantId, user.id));
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    companyName: user.companyName,
    role: user.role,
    status: user.status,
    walletBalance: wallet.balance,
    storesCount: stores.length,
    createdAt: user.createdAt,
  };
}

async function pageView(page: typeof storePagesTable.$inferSelect) {
  const [store] = await db.select().from(storesTable).where(eq(storesTable.id, page.storeId));
  const [owner] = store ? await db.select().from(usersTable).where(eq(usersTable.id, store.merchantId)) : [];
  const revisions = await db.select().from(pageRevisionsTable).where(eq(pageRevisionsTable.pageId, page.id)).orderBy(desc(pageRevisionsTable.revision));
  const product = store ? (await db.select({ id: productsTable.id }).from(productsTable).where(eq(productsTable.storeId, store.id)).limit(1))[0] : null;
  const published = revisions.find((revision) => revision.status === "published");
  return {
    id: page.id,
    name: page.title,
    title: page.title,
    slug: page.slug,
    status: page.status,
    ownerId: store?.merchantId ?? 0,
    ownerName: owner?.fullName ?? "Unknown",
    storeId: store?.id ?? null,
    storeName: store?.name ?? null,
    productId: product?.id ?? null,
    revisionsCount: revisions.length,
    publishedRevision: published?.revision ?? null,
    createdAt: page.createdAt,
    updatedAt: page.updatedAt,
    revisions,
  };
}

async function productView(product: typeof productsTable.$inferSelect) {
  const [owner] = await db.select().from(usersTable).where(eq(usersTable.id, product.merchantId));
  const [store] = product.storeId ? await db.select().from(storesTable).where(eq(storesTable.id, product.storeId)) : [];
  const pagesCount = store ? (await db.select().from(storePagesTable).where(eq(storePagesTable.storeId, store.id))).length : 0;
  return {
    id: product.id,
    name: product.name,
    price: product.price,
    currency: product.currency,
    status: product.status,
    imageUrl: product.imageUrl,
    ownerId: product.merchantId,
    ownerName: owner?.fullName ?? "Unknown",
    storeId: product.storeId,
    storeName: store?.name ?? null,
    landingPagesCount: pagesCount,
    createdAt: product.createdAt,
    updatedAt: product.updatedAt,
    description: product.description,
    inventory: product.inventory,
    sku: product.sku,
  };
}

async function orderView(order: typeof ordersTable.$inferSelect) {
  const [owner] = await db.select().from(usersTable).where(eq(usersTable.id, order.merchantId));
  const [store] = order.storeId ? await db.select().from(storesTable).where(eq(storesTable.id, order.storeId)) : [];
  return {
    id: order.id,
    customerName: order.customerName,
    phone: order.phone,
    status: order.status,
    total: order.total,
    currency: order.currency,
    quantity: order.quantity,
    productName: order.productNameSnapshot,
    storeName: store?.name ?? null,
    ownerId: order.merchantId,
    ownerName: owner?.fullName ?? "Unknown",
    paymentMethod: order.paymentMethod,
    createdAt: order.createdAt,
    unitPrice: order.unitPrice,
    subtotal: order.subtotal,
    address: order.address,
    notes: order.notes,
  };
}

async function customerView(customer: typeof customersTable.$inferSelect) {
  const [owner] = await db.select().from(usersTable).where(eq(usersTable.id, customer.merchantId));
  return {
    id: customer.id,
    name: customer.name,
    phone: customer.phone,
    ownerId: customer.merchantId,
    ownerName: owner?.fullName ?? "Unknown",
    ordersCount: customer.ordersCount,
    totalSpent: customer.totalSpent,
    lastOrderAt: customer.lastOrderAt,
    createdAt: customer.createdAt,
  };
}

router.get("/admin/overview", async (_req, res): Promise<void> => {
  const now = new Date();
  const [users, stores, pages, products, orders, customers, trials, subscriptions, usage, transactions] = await Promise.all([
    db.select().from(usersTable),
    db.select().from(storesTable),
    db.select().from(storePagesTable),
    db.select().from(productsTable),
    db.select().from(ordersTable),
    db.select().from(customersTable),
    db.select().from(trialsTable),
    db.select().from(subscriptionsTable),
    db.select().from(aiUsageTable),
    db.select().from(walletTransactionsTable),
  ]);
  const active = (status: string, startsAt: Date | null, endsAt: Date | null) =>
    ["active", "trialing"].includes(status) && (!startsAt || startsAt <= now) && (!endsAt || endsAt >= now);
  const totalCredits = transactions.filter((item) => item.type === "credit").reduce((sum, item) => sum + item.amount, 0);
  const totalDebits = transactions.filter((item) => item.type === "debit").reduce((sum, item) => sum + item.amount, 0);
  res.json(GetAdminOverviewResponse.parse({
    users: users.length,
    activeUsers: users.filter((item) => item.status === "active").length,
    suspendedUsers: users.filter((item) => item.status === "suspended").length,
    stores: stores.length,
    landingPages: pages.length,
    publishedPages: pages.filter((item) => item.status === "published").length,
    products: products.length,
    orders: orders.length,
    pendingOrders: orders.filter((item) => item.status === "pending").length,
    customers: customers.length,
    activeTrials: trials.filter((item) => active(item.status, item.startsAt, item.endsAt)).length,
    activeSubscriptions: subscriptions.filter((item) => active(item.status, item.startsAt, item.endsAt) || item.isLifetime).length,
    expiredAccess: subscriptions.filter((item) => item.endsAt && item.endsAt < now).length + trials.filter((item) => item.endsAt && item.endsAt < now).length,
    aiUsage: usage.length,
    walletBalance: totalCredits - totalDebits,
  }));
});

router.get("/admin/users", async (req, res): Promise<void> => {
  const parsed = ListAdminUsersQueryParams.safeParse(req.query);
  if (!parsed.success) return void res.status(400).json({ error: parsed.error.message });
  const query = parseQuery(parsed.data);
  const users = await db.select().from(usersTable).orderBy(desc(usersTable.createdAt));
  const filtered = users.filter((user) => (!parsed.data.role || user.role === parsed.data.role) && (!parsed.data.status || user.status === parsed.data.status) && (textMatches(user.fullName, parsed.data.search) || textMatches(user.email, parsed.data.search) || textMatches(user.companyName, parsed.data.search)));
  res.json(ListAdminUsersResponse.parse(pageResponse(await Promise.all(filtered.map(userSummary)), query, filtered.length)));
});

router.get("/admin/users/:id", async (req, res): Promise<void> => {
  const params = GetAdminUserParams.safeParse(req.params);
  if (!params.success) return void res.status(400).json({ error: "Invalid user id" });
  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, params.data.id));
  if (!user) return void res.status(404).json({ error: "User not found" });
  const stores = await Promise.all((await db.select().from(storesTable).where(eq(storesTable.merchantId, user.id))).map(storeSummary));
  const actions = (await adminLogItems()).filter((item) => item.targetUserId === user.id).slice(0, 20);
  const [usage] = await db.select({ count: aiUsageTable.id }).from(aiUsageTable).where(eq(aiUsageTable.merchantId, user.id));
  const subscription = await subscriptionView(user.id);
  res.json(GetAdminUserResponse.parse({ ...(await userSummary(user)), stores, subscription, trial: subscription?.trial ?? null, usage: Number(usage?.count ?? 0), actions }));
});

router.patch("/admin/users/:id", async (req, res): Promise<void> => {
  const params = UpdateAdminUserRoleParams.safeParse(req.params);
  const body = UpdateAdminUserRoleBody.safeParse(req.body);
  if (!params.success || !body.success) return void res.status(400).json({ error: "Invalid role update" });
  const admin = getCurrentUser(res);
  const [target] = await db.select().from(usersTable).where(eq(usersTable.id, params.data.id));
  if (!target) return void res.status(404).json({ error: "User not found" });
  if (target.id === admin.id && body.data.role !== "ADMIN") return void res.status(409).json({ error: "You cannot remove your own administrator access" });
  if (target.role === "ADMIN" && body.data.role !== "ADMIN") {
    const admins = await db.select({ id: usersTable.id }).from(usersTable).where(eq(usersTable.role, "ADMIN"));
    if (admins.length <= 1) return void res.status(409).json({ error: "The final administrator cannot be demoted" });
  }
  const [updated] = await db.update(usersTable).set({ role: body.data.role }).where(eq(usersTable.id, target.id)).returning();
  await writeAudit(admin.id, "role_changed", target.id, "user", target.id, { from: target.role, to: body.data.role });
  res.json(UpdateAdminUserRoleResponse.parse(await userSummary(updated)));
});

router.patch("/admin/users/:id/status", async (req, res): Promise<void> => {
  const params = UpdateAdminUserStatusParams.safeParse(req.params);
  const body = UpdateAdminUserStatusBody.safeParse(req.body);
  if (!params.success || !body.success) return void res.status(400).json({ error: "Invalid status update" });
  const admin = getCurrentUser(res);
  const [target] = await db.select().from(usersTable).where(eq(usersTable.id, params.data.id));
  if (!target) return void res.status(404).json({ error: "User not found" });
  if (target.id === admin.id && body.data.status === "suspended") return void res.status(409).json({ error: "You cannot suspend your own account" });
  const [updated] = await db.update(usersTable).set({ status: body.data.status }).where(eq(usersTable.id, target.id)).returning();
  await writeAudit(admin.id, "account_status_changed", target.id, "user", target.id, { from: target.status, to: body.data.status });
  res.json(UpdateAdminUserStatusResponse.parse(await userSummary(updated)));
});

router.get("/admin/subscriptions", async (req, res): Promise<void> => {
  const parsed = ListAdminSubscriptionsQueryParams.safeParse(req.query);
  if (!parsed.success) return void res.status(400).json({ error: parsed.error.message });
  const query = parseQuery(parsed.data);
  const rows = await db.select().from(subscriptionsTable).orderBy(desc(subscriptionsTable.createdAt));
  const views = await Promise.all(rows.map((item) => subscriptionView(item.merchantId)));
  const filtered = views.filter((item): item is NonNullable<typeof item> => item !== null).filter((item) => textMatches(item.userName, parsed.data.search));
  res.json(ListAdminSubscriptionsResponse.parse(pageResponse(filtered, query, filtered.length)));
});

async function mutateSubscription(userId: number, adminId: number, mode: "activate" | "extend" | "revoke", data: AnyRecord) {
  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, userId));
  if (!user) throw new Error("User not found");
  const [existing] = await db.select().from(subscriptionsTable).where(eq(subscriptionsTable.merchantId, userId)).orderBy(desc(subscriptionsTable.createdAt)).limit(1);
  const now = new Date();
  let patch: AnyRecord;
  if (mode === "revoke") patch = { status: "inactive", endsAt: now, isLifetime: false, updatedAt: now };
  else if (mode === "extend") {
    const end = existing?.endsAt && existing.endsAt > now ? existing.endsAt : now;
    end.setDate(end.getDate() + Number(data.days));
    patch = { status: "active", startsAt: existing?.startsAt ?? now, endsAt: end, isLifetime: false, updatedAt: now };
  } else {
    const end = data.duration === "lifetime" ? null : new Date(now);
    if (end) {
      if (data.duration === "30d") end.setDate(end.getDate() + 30);
      if (data.duration === "3m") end.setMonth(end.getMonth() + 3);
      if (data.duration === "1y") end.setFullYear(end.getFullYear() + 1);
    }
    patch = { status: "active", startsAt: now, endsAt: end, isLifetime: data.duration === "lifetime", planCode: data.planCode ?? existing?.planCode ?? null, updatedAt: now };
  }
  const subscription = existing
    ? (await db.update(subscriptionsTable).set(patch).where(eq(subscriptionsTable.id, existing.id)).returning())[0]
    : (await db.insert(subscriptionsTable).values({ merchantId: userId, ...patch }).returning())[0];
  await writeAudit(adminId, `subscription_${mode}`, userId, "subscription", subscription.id, data);
  return {
    ...subscription,
    userId,
    userName: user.fullName,
    email: user.email,
    trial: null,
  };
}

router.post("/admin/subscriptions/:userId/activate", async (req, res): Promise<void> => {
  const params = ActivateAdminSubscriptionParams.safeParse(req.params);
  const body = ActivateAdminSubscriptionBody.safeParse(req.body);
  if (!params.success || !body.success) return void res.status(400).json({ error: "Invalid activation" });
  try { res.json(ActivateAdminSubscriptionResponse.parse(await mutateSubscription(params.data.userId, getCurrentUser(res).id, "activate", body.data))); }
  catch (error) { res.status(404).json({ error: error instanceof Error ? error.message : "User not found" }); }
});

router.post("/admin/subscriptions/:userId/extend", async (req, res): Promise<void> => {
  const params = ExtendAdminSubscriptionParams.safeParse(req.params);
  const body = ExtendAdminSubscriptionBody.safeParse(req.body);
  if (!params.success || !body.success) return void res.status(400).json({ error: "Invalid extension" });
  try { res.json(ExtendAdminSubscriptionResponse.parse(await mutateSubscription(params.data.userId, getCurrentUser(res).id, "extend", body.data))); }
  catch (error) { res.status(404).json({ error: error instanceof Error ? error.message : "Subscription not found" }); }
});

router.post("/admin/subscriptions/:userId/revoke", async (req, res): Promise<void> => {
  const params = RevokeAdminSubscriptionParams.safeParse(req.params);
  if (!params.success) return void res.status(400).json({ error: "Invalid user id" });
  try { res.json(RevokeAdminSubscriptionResponse.parse(await mutateSubscription(params.data.userId, getCurrentUser(res).id, "revoke", {}))); }
  catch (error) { res.status(404).json({ error: error instanceof Error ? error.message : "Subscription not found" }); }
});

router.get("/admin/balances", async (req, res): Promise<void> => {
  const parsed = ListAdminBalancesQueryParams.safeParse(req.query);
  if (!parsed.success) return void res.status(400).json({ error: parsed.error.message });
  const query = parseQuery(parsed.data);
  const users = await db.select().from(usersTable).orderBy(desc(usersTable.createdAt));
  const filtered = users.filter((user) => textMatches(user.fullName, parsed.data.search) || textMatches(user.email, parsed.data.search));
  const items = await Promise.all(filtered.map(async (user) => ({ userId: user.id, userName: user.fullName, email: user.email, ...(await walletSummary(user.id)) })));
  res.json(ListAdminBalancesResponse.parse(pageResponse(items, query, filtered.length)));
});

router.post("/admin/balances/:userId/adjust", async (req, res): Promise<void> => {
  const params = AdjustAdminBalanceParams.safeParse(req.params);
  const body = AdjustAdminBalanceBody.safeParse(req.body);
  if (!params.success || !body.success) return void res.status(400).json({ error: "Invalid balance adjustment" });
  const admin = getCurrentUser(res);
  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, params.data.userId));
  if (!user) return void res.status(404).json({ error: "User not found" });
  const before = await walletSummary(user.id);
  if (body.data.type === "debit" && before.balance - body.data.amount < 0) return void res.status(409).json({ error: "Adjustment would create a negative balance" });
  await db.transaction(async (tx) => {
    await tx.insert(walletTransactionsTable).values({ merchantId: user.id, type: body.data.type, amount: body.data.amount, description: body.data.reason, reference: `admin:${admin.id}` });
    await tx.insert(adminActionsTable).values({ adminId: admin.id, targetUserId: user.id, action: "wallet_adjusted", entityType: "wallet", entityId: String(user.id), metadata: safeMetadata({ type: body.data.type, amount: body.data.amount, reason: body.data.reason }) });
  });
  res.json(AdjustAdminBalanceResponse.parse({ userId: user.id, userName: user.fullName, email: user.email, ...(await walletSummary(user.id)) }));
});

router.get("/admin/stores", async (req, res): Promise<void> => {
  const parsed = ListAdminStoresQueryParams.safeParse(req.query);
  if (!parsed.success) return void res.status(400).json({ error: parsed.error.message });
  const query = parseQuery(parsed.data);
  const stores = await db.select().from(storesTable).orderBy(desc(storesTable.createdAt));
  const items = (await Promise.all(stores.map(storeSummary))).filter((item) => textMatches(item.name, parsed.data.search) || textMatches(item.slug, parsed.data.search) || textMatches(item.ownerName, parsed.data.search));
  res.json(ListAdminStoresResponse.parse(pageResponse(items, query, items.length)));
});

router.get("/admin/stores/:id", async (req, res): Promise<void> => {
  const params = GetAdminStoreParams.safeParse(req.params);
  if (!params.success) return void res.status(400).json({ error: "Invalid store id" });
  const [store] = await db.select().from(storesTable).where(eq(storesTable.id, params.data.id));
  if (!store) return void res.status(404).json({ error: "Store not found" });
  const pages = await Promise.all(await db.select().from(storePagesTable).where(eq(storePagesTable.storeId, store.id)).then((items) => items.map(pageView)));
  const products = await Promise.all(await db.select().from(productsTable).where(eq(productsTable.storeId, store.id)).then((items) => items.map(productView)));
  res.json(GetAdminStoreResponse.parse({ ...(await storeSummary(store)), pages: pages.map(({ revisions: _revisions, ...page }) => page), products: products.map(({ description: _description, inventory: _inventory, sku: _sku, ...product }) => product) }));
});

router.post("/admin/stores/:id/publish", async (req, res): Promise<void> => {
  const params = PublishAdminStoreParams.safeParse(req.params);
  if (!params.success) return void res.status(400).json({ error: "Invalid store id" });
  const admin = getCurrentUser(res);
  const [store] = await db.select().from(storesTable).where(eq(storesTable.id, params.data.id));
  if (!store) return void res.status(404).json({ error: "Store not found" });
  const readiness = await getStorePublishingState(store);
  if (!readiness.ready) return void res.status(409).json({ error: "Store is not ready to publish", validationErrors: readiness.validationErrors });
  const [updated] = await db.update(storesTable).set({ status: "published", updatedAt: new Date() }).where(eq(storesTable.id, store.id)).returning();
  await writeAudit(admin.id, "store_published", store.merchantId, "store", store.id, { source: "admin" });
  res.json(PublishAdminStoreResponse.parse(await storePublishingResponse(updated)));
});

router.post("/admin/stores/:id/unpublish", async (req, res): Promise<void> => {
  const params = UnpublishAdminStoreParams.safeParse(req.params);
  if (!params.success) return void res.status(400).json({ error: "Invalid store id" });
  const admin = getCurrentUser(res);
  const [store] = await db.select().from(storesTable).where(eq(storesTable.id, params.data.id));
  if (!store) return void res.status(404).json({ error: "Store not found" });
  const [updated] = await db.update(storesTable).set({ status: "unpublished", updatedAt: new Date() }).where(eq(storesTable.id, store.id)).returning();
  await writeAudit(admin.id, "store_unpublished", store.merchantId, "store", store.id, { source: "admin" });
  res.json(UnpublishAdminStoreResponse.parse(await storePublishingResponse(updated)));
});

router.get("/admin/landing-pages", async (req, res): Promise<void> => {
  const parsed = ListAdminLandingPagesQueryParams.safeParse(req.query);
  if (!parsed.success) return void res.status(400).json({ error: parsed.error.message });
  const query = parseQuery(parsed.data);
  const pages = await db.select().from(storePagesTable).orderBy(desc(storePagesTable.createdAt));
  const views = await Promise.all(pages.map(pageView));
  const items = views.filter((item) => (!parsed.data.status || item.status === parsed.data.status) && (textMatches(item.name, parsed.data.search) || textMatches(item.slug, parsed.data.search) || textMatches(item.ownerName, parsed.data.search) || textMatches(item.storeName, parsed.data.search)));
  res.json(ListAdminLandingPagesResponse.parse(pageResponse(items.map(({ revisions: _revisions, ...item }) => item), query, items.length)));
});

router.get("/admin/landing-pages/:id", async (req, res): Promise<void> => {
  const params = GetAdminLandingPageParams.safeParse(req.params);
  if (!params.success) return void res.status(400).json({ error: "Invalid page id" });
  const [page] = await db.select().from(storePagesTable).where(eq(storePagesTable.id, params.data.id));
  if (!page) return void res.status(404).json({ error: "Landing page not found" });
  res.json(GetAdminLandingPageResponse.parse(await pageView(page)));
});

router.get("/admin/products", async (req, res): Promise<void> => {
  const parsed = ListAdminProductsQueryParams.safeParse(req.query);
  if (!parsed.success) return void res.status(400).json({ error: parsed.error.message });
  const query = parseQuery(parsed.data);
  const products = await db.select().from(productsTable).orderBy(desc(productsTable.createdAt));
  const views = await Promise.all(products.map(productView));
  const items = views.filter((item) => textMatches(item.name, parsed.data.search) || textMatches(item.ownerName, parsed.data.search) || textMatches(item.storeName, parsed.data.search));
  res.json(ListAdminProductsResponse.parse(pageResponse(items.map(({ description: _description, inventory: _inventory, sku: _sku, ...item }) => item), query, items.length)));
});

router.get("/admin/products/:id", async (req, res): Promise<void> => {
  const params = GetAdminProductParams.safeParse(req.params);
  if (!params.success) return void res.status(400).json({ error: "Invalid product id" });
  const [product] = await db.select().from(productsTable).where(eq(productsTable.id, params.data.id));
  if (!product) return void res.status(404).json({ error: "Product not found" });
  res.json(GetAdminProductResponse.parse(await productView(product)));
});

router.get("/admin/orders", async (req, res): Promise<void> => {
  const parsed = ListAdminOrdersQueryParams.safeParse(req.query);
  if (!parsed.success) return void res.status(400).json({ error: parsed.error.message });
  const query = parseQuery(parsed.data);
  const orders = await db.select().from(ordersTable).orderBy(desc(ordersTable.createdAt));
  const views = await Promise.all(orders.map(orderView));
  const items = views.filter((item) => (!parsed.data.status || item.status === parsed.data.status) && (textMatches(item.customerName, parsed.data.search) || textMatches(item.phone, parsed.data.search) || textMatches(item.productName, parsed.data.search) || textMatches(item.ownerName, parsed.data.search)));
  res.json(ListAdminOrdersResponse.parse(pageResponse(items.map(({ unitPrice: _unitPrice, subtotal: _subtotal, address: _address, notes: _notes, ...item }) => item), query, items.length)));
});

router.get("/admin/orders/:id", async (req, res): Promise<void> => {
  const params = GetAdminOrderParams.safeParse(req.params);
  if (!params.success) return void res.status(400).json({ error: "Invalid order id" });
  const [order] = await db.select().from(ordersTable).where(eq(ordersTable.id, params.data.id));
  if (!order) return void res.status(404).json({ error: "Order not found" });
  res.json(GetAdminOrderResponse.parse(await orderView(order)));
});

router.get("/admin/customers", async (req, res): Promise<void> => {
  const parsed = ListAdminCustomersQueryParams.safeParse(req.query);
  if (!parsed.success) return void res.status(400).json({ error: parsed.error.message });
  const query = parseQuery(parsed.data);
  const customers = await db.select().from(customersTable).orderBy(desc(customersTable.createdAt));
  const items = (await Promise.all(customers.map(customerView))).filter((item) => textMatches(item.name, parsed.data.search) || textMatches(item.phone, parsed.data.search) || textMatches(item.ownerName, parsed.data.search));
  res.json(ListAdminCustomersResponse.parse(pageResponse(items, query, items.length)));
});

router.get("/admin/customers/:id", async (req, res): Promise<void> => {
  const params = GetAdminCustomerParams.safeParse(req.params);
  if (!params.success) return void res.status(400).json({ error: "Invalid customer id" });
  const [customer] = await db.select().from(customersTable).where(eq(customersTable.id, params.data.id));
  if (!customer) return void res.status(404).json({ error: "Customer not found" });
  const orders = await db.select().from(ordersTable).where(and(eq(ordersTable.customerId, customer.id), eq(ordersTable.merchantId, customer.merchantId))).orderBy(desc(ordersTable.createdAt));
  res.json(GetAdminCustomerResponse.parse({ ...(await customerView(customer)), orders: await Promise.all(orders.map(orderView)).then((items) => items.map(({ unitPrice: _unitPrice, subtotal: _subtotal, address: _address, notes: _notes, ...item }) => item)) }));
});

router.get("/admin/ai-usage", async (req, res): Promise<void> => {
  const parsed = ListAdminAiUsageQueryParams.safeParse(req.query);
  if (!parsed.success) return void res.status(400).json({ error: parsed.error.message });
  const query = parseQuery(parsed.data);
  const rows = await db.select({ usage: aiUsageTable, userName: usersTable.fullName, email: usersTable.email }).from(aiUsageTable).innerJoin(usersTable, eq(usersTable.id, aiUsageTable.merchantId)).orderBy(desc(aiUsageTable.createdAt));
  const items = rows.filter(({ usage, userName, email }) => (!parsed.data.status || usage.status === parsed.data.status) && (!parsed.data.operation || usage.operation === parsed.data.operation) && (textMatches(userName, parsed.data.search) || textMatches(email, parsed.data.search) || textMatches(usage.operation, parsed.data.search))).map(({ usage, userName, email }) => ({ ...usage, userId: usage.merchantId, userName, email, metadata: undefined }));
  res.json(ListAdminAiUsageResponse.parse(pageResponse(items, query, items.length)));
});

router.get("/admin/settings", async (_req, res): Promise<void> => {
  const [setting] = await db.select().from(platformSettingsTable).where(eq(platformSettingsTable.key, "default_trial_days"));
  const value = setting?.value && typeof setting.value === "object" && !Array.isArray(setting.value) ? (setting.value as { days?: unknown }).days : null;
  const days = Number.isInteger(value) && Number(value) >= 1 && Number(value) <= 3650 ? Number(value) : 14;
  res.json(GetAdminSettingsResponse.parse({ defaultTrialDays: days, updatedAt: setting?.updatedAt ?? null }));
});

router.patch("/admin/settings", async (req, res): Promise<void> => {
  const body = UpdateAdminSettingsBody.safeParse(req.body);
  if (!body.success) return void res.status(400).json({ error: "Trial duration must be between 1 and 3650 days" });
  const admin = getCurrentUser(res);
  const [setting] = await db.insert(platformSettingsTable).values({ key: "default_trial_days", value: { days: body.data.defaultTrialDays }, description: "Default merchant trial duration in days", updatedByAdminId: admin.id }).onConflictDoUpdate({ target: platformSettingsTable.key, set: { value: { days: body.data.defaultTrialDays }, updatedByAdminId: admin.id, updatedAt: new Date() } }).returning();
  await writeAudit(admin.id, "platform_setting_changed", null, "platform_setting", setting.id, { key: "default_trial_days", days: body.data.defaultTrialDays });
  res.json(UpdateAdminSettingsResponse.parse({ defaultTrialDays: body.data.defaultTrialDays, updatedAt: setting.updatedAt }));
});

router.get("/admin/audit-logs", async (req, res): Promise<void> => {
  const parsed = ListAdminAuditLogsQueryParams.safeParse(req.query);
  if (!parsed.success) return void res.status(400).json({ error: parsed.error.message });
  const query = parseQuery(parsed.data);
  const items = (await adminLogItems()).filter((item) => textMatches(item.action, parsed.data.search) || textMatches(item.adminName, parsed.data.search) || textMatches(item.entityType, parsed.data.search));
  res.json(ListAdminAuditLogsResponse.parse(pageResponse(items, query, items.length)));
});

export default router;