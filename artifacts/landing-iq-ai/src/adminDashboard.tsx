import { useMemo, useState } from "react";
import { Link, useLocation } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowLeft,
  BarChart3,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CircleDollarSign,
  FileText,
  LayoutDashboard,
  Loader2,
  Package,
  RefreshCcw,
  Search,
  ServerCog,
  Settings,
  ShoppingCart,
  Store,
  UserRound,
  UsersRound,
  Wallet,
} from "lucide-react";
import {
  useActivateAdminSubscription,
  useAdjustAdminBalance,
  useGetAdminCustomer,
  useGetAdminLandingPage,
  useGetAdminOrder,
  useGetAdminOverview,
  useGetAdminProduct,
  useGetAdminStore,
  useGetAdminUser,
  useGetAdminSettings,
  useListAdminAiUsage,
  useListAdminAuditLogs,
  useListAdminBalances,
  useListAdminCustomers,
  useListAdminLandingPages,
  useListAdminOrders,
  useListAdminProducts,
  useListAdminStores,
  useListAdminSubscriptions,
  useListAdminUsers,
  useUpdateAdminSettings,
  useUpdateAdminUserRole,
  useUpdateAdminUserStatus,
} from "@workspace/api-client-react";

const pageSize = 25;

const navItems = [
  { href: "/admin", label: "نظرة عامة", icon: LayoutDashboard },
  { href: "/admin/users", label: "المستخدمون", icon: UsersRound },
  { href: "/admin/subscriptions", label: "الاشتراكات والتجارب", icon: CheckCircle2 },
  { href: "/admin/wallet", label: "المحفظة والأرصدة", icon: Wallet },
  { href: "/admin/stores", label: "المتاجر", icon: Store },
  { href: "/admin/landing-pages", label: "صفحات الهبوط", icon: FileText },
  { href: "/admin/products", label: "المنتجات", icon: Package },
  { href: "/admin/orders", label: "الطلبات", icon: ShoppingCart },
  { href: "/admin/customers", label: "العملاء", icon: UserRound },
  { href: "/admin/ai-usage", label: "استخدام الذكاء الاصطناعي", icon: BarChart3 },
  { href: "/admin/settings", label: "إعدادات المنصة", icon: Settings },
  { href: "/admin/audit-logs", label: "سجل التدقيق", icon: ServerCog },
];

function date(value?: string | null) {
  return value ? new Intl.DateTimeFormat("ar-DZ", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value)) : "—";
}

function money(value: number) {
  return new Intl.NumberFormat("ar-DZ", { maximumFractionDigits: 2 }).format(value);
}

function StatusBadge({ value }: { value: string }) {
  const tone = ["active", "published", "confirmed", "delivered", "success", "connected"].includes(value) ? "green" : ["suspended", "cancelled", "failed", "inactive", "archived"].includes(value) ? "orange" : "gray";
  return <span className={`admin-badge ${tone}`}>{value}</span>;
}

function State({ query, empty = "لا توجد بيانات مطابقة." }: { query: { isLoading: boolean; isError: boolean; refetch: () => unknown }; empty?: string }) {
  if (query.isLoading) return <div className="admin-loading-state"><Loader2 className="admin-spin-icon" /><span>جارٍ تحميل البيانات...</span></div>;
  if (query.isError) return <div className="admin-error-state"><AlertTriangle size={24} /><span>تعذر تحميل البيانات.</span><button className="admin-btn sm" onClick={() => void query.refetch()}><RefreshCcw size={14} /> إعادة المحاولة</button></div>;
  return <div className="admin-empty-state"><FileText size={34} /><h3>{empty}</h3><p>ستظهر البيانات الحقيقية هنا عند توفرها.</p></div>;
}

function SearchBar({ value, onChange, placeholder = "ابحث..." }: { value: string; onChange: (value: string) => void; placeholder?: string }) {
  return <div className="admin-search"><Search size={16} /><input value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} /></div>;
}

function Pager({ page, total, setPage }: { page: number; total: number; setPage: (page: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  return <div className="admin-pager"><button className="admin-btn icon sm" disabled={page <= 1} onClick={() => setPage(page - 1)}><ChevronRight size={15} /></button><span>صفحة {page} من {pages} · {total} سجل</span><button className="admin-btn icon sm" disabled={page >= pages} onClick={() => setPage(page + 1)}><ChevronLeft size={15} /></button></div>;
}

function TablePage({ title, description, icon: Icon, search, setSearch, children, query, total, page, setPage, actions }: {
  title: string; description: string; icon: typeof Store; search: string; setSearch: (value: string) => void;
  children: React.ReactNode; query: { isLoading: boolean; isError: boolean; refetch: () => unknown }; total: number; page: number; setPage: (page: number) => void; actions?: React.ReactNode;
}) {
  const hasRows = total > 0;
  return <div className="admin-page">
    <div className="admin-page-head"><div><div className="admin-kicker"><Icon size={15} /> الإدارة</div><h1>{title}</h1><p>{description}</p></div>{actions}</div>
    <div className="admin-card">
      <div className="admin-toolbar"><SearchBar value={search} onChange={(value) => { setSearch(value); setPage(1); }} /><span className="admin-toolbar-stats">{total} سجل</span></div>
      {query.isLoading || query.isError || !hasRows ? <State query={query} /> : <div className="admin-table-wrap"><table className="admin-table"><tbody>{children}</tbody></table></div>}
      {hasRows && <Pager page={page} total={total} setPage={setPage} />}
    </div>
  </div>;
}

export function AdminDashboardHome() {
  const query = useGetAdminOverview();
  if (query.isLoading || query.isError || !query.data) return <div className="admin-page"><div className="admin-page-head"><div><h1>نظرة عامة</h1><p>صحة المنصة وأهم الأرقام من قاعدة البيانات.</p></div></div><State query={query} /></div>;
  const cards = [
    ["المستخدمون", query.data.users, UsersRound, "activeUsers", "نشطون"],
    ["المتاجر", query.data.stores, Store, "landingPages", "صفحات"],
    ["المنتجات", query.data.products, Package, "orders", "الطلبات"],
    ["العملاء", query.data.customers, UserRound, "pendingOrders", "طلبات معلقة"],
    ["الاشتراكات النشطة", query.data.activeSubscriptions, CheckCircle2, "activeTrials", "تجارب نشطة"],
    ["استخدام AI", query.data.aiUsage, BarChart3, "expiredAccess", "وصول منتهي"],
  ] as const;
  return <div className="admin-page">
    <div className="admin-page-head"><div><div className="admin-kicker"><LayoutDashboard size={15} /> مركز التحكم</div><h1>نظرة عامة</h1><p>ملخص لحظي للمنصة مبني على البيانات الموجودة فعلياً.</p></div><Link href="/admin/audit-logs" className="admin-btn"><ServerCog size={15} /> مراجعة النشاط</Link></div>
    <div className="admin-overview-grid">{cards.map(([label, value, Icon, secondary, secondaryLabel]) => <div className="admin-metric-card" key={label}><div className="admin-metric-icon"><Icon size={19} /></div><span>{label}</span><strong>{value}</strong><small>{query.data[secondary]} {secondaryLabel}</small></div>)}</div>
    <div className="admin-overview-lower"><div className="admin-card"><div className="admin-card-header"><h3>مؤشرات التشغيل</h3></div><div className="admin-info-list"><div className="admin-info-item"><span>المستخدمون النشطون</span><strong>{query.data.activeUsers}</strong></div><div className="admin-info-item"><span>المستخدمون الموقوفون</span><strong>{query.data.suspendedUsers}</strong></div><div className="admin-info-item"><span>الصفحات المنشورة</span><strong>{query.data.publishedPages} / {query.data.landingPages}</strong></div><div className="admin-info-item"><span>إجمالي أرصدة المحافظ</span><strong>{money(query.data.walletBalance)}</strong></div></div></div><div className="admin-card admin-overview-callout"><CircleDollarSign size={30} /><h3>إدارة آمنة</h3><p>كل تغيير حساس يمر عبر الخادم ويُسجل في سجل التدقيق. لا تعتمد الحماية على إخفاء أزرار الواجهة.</p></div></div>
  </div>;
}

export function AdminUsersPage() {
  const [search, setSearch] = useState(""); const [page, setPage] = useState(1);
  const query = useListAdminUsers({ search: search || undefined, page, pageSize });
  const role = useUpdateAdminUserRole(); const status = useUpdateAdminUserStatus(); const client = useQueryClient();
  const mutate = async (id: number, kind: "role" | "status", value: string) => {
    if (!window.confirm("تأكيد هذا التغيير؟ سيتم تسجيل العملية في سجل التدقيق.")) return;
    if (kind === "role") await role.mutateAsync({ id, data: { role: value as "USER" | "ADMIN" } }); else await status.mutateAsync({ id, data: { status: value as "active" | "suspended" } });
    await client.invalidateQueries({ queryKey: ["/api/admin/users"] });
  };
  return <TablePage title="المستخدمون والحسابات" description="الأدوار والحالة والوصول إلى حسابات المنصة." icon={UsersRound} search={search} setSearch={setSearch} query={query} total={query.data?.total ?? 0} page={page} setPage={setPage}>
    <tr><th>المستخدم</th><th>الدور</th><th>الحالة</th><th>الرصيد</th><th>المتاجر</th><th>إجراء</th></tr>
    {query.data?.items.map((item) => <tr key={item.id}><td><Link href={`/admin/users/${item.id}`} className="admin-table-link"><strong>{item.fullName}</strong><small>{item.email ?? "بدون بريد"}</small></Link></td><td><StatusBadge value={item.role} /></td><td><StatusBadge value={item.status} /></td><td>{money(item.walletBalance)}</td><td>{item.storesCount}</td><td><div className="admin-inline-actions"><button className="admin-btn sm" disabled={role.isPending} onClick={() => void mutate(item.id, "role", item.role === "ADMIN" ? "USER" : "ADMIN")}>{item.role === "ADMIN" ? "جعل مستخدم" : "منح Admin"}</button><button className="admin-btn sm" disabled={status.isPending} onClick={() => void mutate(item.id, "status", item.status === "active" ? "suspended" : "active")}>{item.status === "active" ? "إيقاف" : "تفعيل"}</button></div></td></tr>)}
  </TablePage>;
}

export function AdminUserDetailPage({ id }: { id: number }) {
  const query = useGetAdminUser(id);
  if (query.isLoading || query.isError || !query.data) return <div className="admin-page"><State query={query} /></div>;
  const user = query.data;
  return <div className="admin-page"><div className="admin-breadcrumb"><Link href="/admin/users">المستخدمون</Link><ArrowLeft size={14} /> {user.fullName}</div><div className="admin-page-head"><div><h1>{user.fullName}</h1><p>{user.email ?? "بدون بريد"} · {user.companyName ?? "بدون شركة"}</p></div><StatusBadge value={user.status} /></div><div className="admin-details-grid"><div className="admin-card"><div className="admin-card-header"><h3>المتاجر ({user.stores.length})</h3></div>{user.stores.length ? <div className="admin-table-wrap"><table className="admin-table"><tbody><tr><th>المتجر</th><th>الحالة</th><th>الصفحات</th><th>المنتجات</th></tr>{user.stores.map((store) => <tr key={store.id}><td><Link className="admin-table-link" href={`/admin/stores/${store.id}`}>{store.name}<small>{store.ownerEmail}</small></Link></td><td><StatusBadge value={store.status} /></td><td>{store.pagesCount}</td><td>{store.productsCount}</td></tr>)}</tbody></table></div> : <State query={{ isLoading: false, isError: false, refetch: () => undefined }} empty="لا توجد متاجر لهذا المستخدم." />}</div><div className="admin-card"><div className="admin-info-list"><div className="admin-info-item"><span>الرصيد</span><strong>{money(user.walletBalance)}</strong></div><div className="admin-info-item"><span>الاستخدام</span><strong>{user.usage}</strong></div><div className="admin-info-item"><span>الاشتراك</span><strong>{user.subscription?.status ?? "لا يوجد"}</strong></div><div className="admin-info-item"><span>تاريخ التسجيل</span><strong>{date(user.createdAt)}</strong></div></div></div></div></div>;
}

export function AdminSubscriptionsPage() {
  const [search, setSearch] = useState(""); const [page, setPage] = useState(1); const [duration, setDuration] = useState<"30d" | "3m" | "1y" | "lifetime">("30d");
  const query = useListAdminSubscriptions({ search: search || undefined, page, pageSize }); const activate = useActivateAdminSubscription(); const client = useQueryClient();
  return <TablePage title="الاشتراكات والتجارب" description="تفعيل وتمديد وإلغاء الوصول من خلال entitlements المركزية." icon={CheckCircle2} search={search} setSearch={setSearch} query={query} total={query.data?.total ?? 0} page={page} setPage={setPage} actions={<select className="admin-duration-select" value={duration} onChange={(e) => setDuration(e.target.value as typeof duration)}><option value="30d">30 يوم</option><option value="3m">3 أشهر</option><option value="1y">سنة</option><option value="lifetime">مدى الحياة</option></select>}>
    <tr><th>المستخدم</th><th>الخطة</th><th>الحالة</th><th>البداية</th><th>النهاية</th><th>إجراء</th></tr>
    {query.data?.items.map((item) => <tr key={item.id}><td><strong>{item.userName}</strong><small>{item.email ?? "—"}</small></td><td>{item.planCode ?? "يدوي"}</td><td><StatusBadge value={item.isLifetime ? "lifetime" : item.status} /></td><td>{date(item.startsAt)}</td><td>{item.isLifetime ? "دائم" : date(item.endsAt)}</td><td><button className="admin-btn sm" disabled={activate.isPending} onClick={async () => { if (!window.confirm("تفعيل الوصول لهذا المستخدم؟")) return; await activate.mutateAsync({ userId: item.userId, data: { duration } }); await client.invalidateQueries({ queryKey: ["/api/admin/subscriptions"] }); }}>تفعيل / تمديد</button></td></tr>)}
  </TablePage>;
}

export function AdminWalletPage() {
  const [search, setSearch] = useState(""); const [page, setPage] = useState(1); const [amount, setAmount] = useState(""); const [reason, setReason] = useState(""); const [selected, setSelected] = useState<number | null>(null);
  const query = useListAdminBalances({ search: search || undefined, page, pageSize }); const adjust = useAdjustAdminBalance(); const client = useQueryClient();
  return <TablePage title="المحفظة والأرصدة" description="عرض الأرصدة وسجل المعاملات مع سبب إلزامي لكل تعديل." icon={Wallet} search={search} setSearch={setSearch} query={query} total={query.data?.total ?? 0} page={page} setPage={setPage}><tr><th>المستخدم</th><th>الرصيد</th><th>الإضافات</th><th>الخصومات</th><th>إجراء آمن</th></tr>{query.data?.items.map((item) => <tr key={item.userId}><td><strong>{item.userName}</strong><small>{item.email ?? "—"}</small></td><td className={item.balance < 0 ? "text-danger" : ""}>{money(item.balance)}</td><td>{money(item.totalCredits)}</td><td>{money(item.totalDebits)}</td><td>{selected === item.userId ? <div className="admin-adjust-form"><input type="number" min="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="المبلغ" /><input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="السبب" /><button className="admin-btn primary sm" disabled={adjust.isPending || !amount || reason.length < 3} onClick={async () => { await adjust.mutateAsync({ userId: item.userId, data: { type: "credit", amount: Number(amount), reason } }); setSelected(null); setAmount(""); setReason(""); await client.invalidateQueries({ queryKey: ["/api/admin/balances"] }); }}>إضافة</button><button className="admin-btn sm" onClick={() => setSelected(null)}>إلغاء</button></div> : <button className="admin-btn sm" onClick={() => setSelected(item.userId)}>تعديل رصيد</button>}</td></tr>)}</TablePage>;
}

export function AdminStoresPage() { return <AdminSimpleList kind="stores" title="المتاجر" description="الملكية والقالب والصفحات والمنتجات والطلبات." icon={Store} hook={useListAdminStores} columns={["المتجر", "المالك", "القالب", "الصفحات", "المنتجات", "الطلبات"]} render={(item: any) => <><td><Link className="admin-table-link" href={`/admin/stores/${item.id}`}>{item.name}<small>{item.slug}</small></Link></td><td>{item.ownerName}</td><td>{item.templateName ?? "—"}</td><td>{item.pagesCount}</td><td>{item.productsCount}</td><td>{item.ordersCount}</td></>} />; }
export function AdminPagesPage() { return <AdminSimpleList kind="landing-pages" title="صفحات الهبوط" description="حالة الصفحات والإصدارات المنشورة المرتبطة بالمتجر." icon={FileText} hook={useListAdminLandingPages} columns={["الصفحة", "المتجر", "المالك", "الحالة", "الإصدارات", "المنشور"]} render={(item: any) => <><td><Link className="admin-table-link" href={`/admin/landing-pages/${item.id}`}>{item.name}<small>{item.slug}</small></Link></td><td>{item.storeName ?? "—"}</td><td>{item.ownerName}</td><td><StatusBadge value={item.status} /></td><td>{item.revisionsCount}</td><td>{item.publishedRevision ?? "—"}</td></>} />; }
export function AdminProductsPage() { return <AdminSimpleList kind="products" title="المنتجات" description="كتالوج المنصة دون تعديل أسعار أو ملكية من لوحة الإدارة." icon={Package} hook={useListAdminProducts} columns={["المنتج", "المالك", "المتجر", "السعر", "الحالة", "الصفحات"]} render={(item: any) => <><td><Link className="admin-table-link" href={`/admin/products/${item.id}`}>{item.name}<small>{item.currency}</small></Link></td><td>{item.ownerName}</td><td>{item.storeName ?? "—"}</td><td>{money(item.price)} {item.currency}</td><td><StatusBadge value={item.status} /></td><td>{item.landingPagesCount}</td></>} />; }
export function AdminOrdersPage() { return <AdminSimpleList kind="orders" title="الطلبات" description="بيانات الطلبات الحقيقية مع لقطات الأسعار التاريخية." icon={ShoppingCart} hook={useListAdminOrders} columns={["الطلب", "المنتج", "المتجر", "المالك", "الإجمالي", "الحالة", "التاريخ"]} render={(item: any) => <><td><Link className="admin-table-link" href={`/admin/orders/${item.id}`}>#{item.id}<small>{item.customerName} · {item.phone}</small></Link></td><td>{item.productName ?? "—"}</td><td>{item.storeName ?? "—"}</td><td>{item.ownerName}</td><td>{money(item.total)} {item.currency}</td><td><StatusBadge value={item.status} /></td><td>{date(item.createdAt)}</td></>} />; }
export function AdminCustomersPage() { return <AdminSimpleList kind="customers" title="العملاء" description="العملاء المرتبطون بالتجار مع عدد الطلبات وإجمالي الإنفاق." icon={UserRound} hook={useListAdminCustomers} columns={["العميل", "المالك", "الهاتف", "الطلبات", "الإجمالي", "آخر طلب"]} render={(item: any) => <><td><Link className="admin-table-link" href={`/admin/customers/${item.id}`}>{item.name}<small>#{item.id}</small></Link></td><td>{item.ownerName}</td><td>{item.phone}</td><td>{item.ordersCount}</td><td>{money(item.totalSpent)}</td><td>{date(item.lastOrderAt)}</td></>} />; }

function AdminSimpleList({ kind, title, description, icon, hook, columns, render }: { kind: string; title: string; description: string; icon: typeof Store; hook: (params: any) => any; columns: string[]; render: (item: any) => React.ReactNode }) {
  const [search, setSearch] = useState(""); const [page, setPage] = useState(1); const query = hook({ search: search || undefined, page, pageSize });
  return <TablePage title={title} description={description} icon={icon} search={search} setSearch={setSearch} query={query} total={query.data?.total ?? 0} page={page} setPage={setPage}><tr>{columns.map((column) => <th key={column}>{column}</th>)}</tr>{query.data?.items.map((item: any) => <tr key={item.id}>{render(item)}</tr>)}</TablePage>;
}

export function AdminAiUsagePage() { return <AdminSimpleList kind="ai-usage" title="استخدام الذكاء الاصطناعي" description="العمليات والموفر والأخطاء والتكلفة من سجل الاستخدام الحقيقي." icon={BarChart3} hook={useListAdminAiUsage} columns={["المستخدم", "العملية", "الموفر / النموذج", "الحالة", "الرموز", "الزمن", "التاريخ"]} render={(item: any) => <><td>{item.userName}<small>{item.email ?? "—"}</small></td><td>{item.operation}</td><td>{item.provider ?? "—"} / {item.model ?? "—"}</td><td><StatusBadge value={item.status} />{item.errorCode && <small className="text-danger">{item.errorCode}</small>}</td><td>{item.inputTokens + item.outputTokens}</td><td>{item.latencyMs ? `${item.latencyMs}ms` : "—"}</td><td>{date(item.createdAt)}</td></>} />; }
export function AdminAuditLogsPage() { return <AdminSimpleList kind="audit-logs" title="سجل التدقيق" description="سجل append-only للعمليات الحساسة، دون حذف من الواجهة." icon={ServerCog} hook={useListAdminAuditLogs} columns={["الإجراء", "المدير", "الكيان", "المستخدم المستهدف", "التاريخ"]} render={(item: any) => <><td><strong>{item.action}</strong><small>{item.metadata?.reason ?? ""}</small></td><td>{item.adminName}</td><td>{item.entityType ?? "—"} #{item.entityId ?? "—"}</td><td>{item.targetUserId ?? "—"}</td><td>{date(item.createdAt)}</td></>} />; }

export function AdminSettingsPage() {
  const query = useGetAdminSettings(); const update = useUpdateAdminSettings(); const [days, setDays] = useState<string | null>(null);
  const value = days ?? String(query.data?.defaultTrialDays ?? "");
  return <div className="admin-page"><div className="admin-page-head"><div><div className="admin-kicker"><Settings size={15} /> التحكم</div><h1>إعدادات المنصة</h1><p>إعداد مركزي لمدة التجربة الافتراضية، مع تحقق وتدقيق من الخادم.</p></div></div><div className="admin-card admin-settings-card">{query.isLoading ? <State query={query} /> : <form onSubmit={async (event) => { event.preventDefault(); await update.mutateAsync({ data: { defaultTrialDays: Number(value) } }); setDays(null); }}><div className="admin-form-group"><label>مدة التجربة الافتراضية بالأيام</label><input type="number" min="1" max="3650" value={value} onChange={(event) => setDays(event.target.value)} /><small>القيمة بين يوم واحد و3650 يوماً وتُحفظ في platform_settings.</small></div><button className="admin-btn primary" disabled={update.isPending || !value}><Settings size={15} /> حفظ الإعداد</button>{query.data?.updatedAt && <span className="admin-form-note">آخر تحديث: {date(query.data.updatedAt)}</span>}</form>}</div></div>;
}

function Detail({ title, query, data, back }: { title: string; query: any; data: any; back: string }) {
  if (query.isLoading || query.isError || !data) return <div className="admin-page"><State query={query} /></div>;
  return <div className="admin-page"><div className="admin-breadcrumb"><Link href={back}>عودة</Link><ArrowLeft size={14} /> {title}</div><div className="admin-page-head"><div><h1>{title}</h1><p>تفاصيل للقراءة فقط من قاعدة البيانات.</p></div></div><div className="admin-card"><div className="admin-detail-json">{Object.entries(data).filter(([key]) => !["pages", "products", "revisions", "orders", "transactions", "metadata"].includes(key)).map(([key, value]) => <div className="admin-info-item" key={key}><span>{key}</span><strong>{typeof value === "object" ? JSON.stringify(value) : String(value ?? "—")}</strong></div>)}</div></div></div>;
}
export function AdminStoreDetailPage({ id }: { id: number }) { const query = useGetAdminStore(id); return <Detail title={query.data?.name ?? "تفاصيل المتجر"} query={query} data={query.data} back="/admin/stores" />; }
export function AdminPageDetailPage({ id }: { id: number }) { const query = useGetAdminLandingPage(id); return <Detail title={query.data?.name ?? "تفاصيل الصفحة"} query={query} data={query.data} back="/admin/landing-pages" />; }
export function AdminProductDetailPage({ id }: { id: number }) { const query = useGetAdminProduct(id); return <Detail title={query.data?.name ?? "تفاصيل المنتج"} query={query} data={query.data} back="/admin/products" />; }
export function AdminOrderDetailPage({ id }: { id: number }) { const query = useGetAdminOrder(id); return <Detail title={`الطلب #${id}`} query={query} data={query.data} back="/admin/orders" />; }
export function AdminCustomerDetailPage({ id }: { id: number }) { const query = useGetAdminCustomer(id); return <Detail title={query.data?.name ?? "تفاصيل العميل"} query={query} data={query.data} back="/admin/customers" />; }
