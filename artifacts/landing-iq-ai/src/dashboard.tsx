import { useClerk, useUser } from '@clerk/react';
import { useQueryClient } from '@tanstack/react-query';
import {
  ArrowDownLeft,
  ArrowUpLeft,
  BarChart3,
  Bell,
  Boxes,
  Check,
  ChevronLeft,
  CircleHelp,
  Code2,
  CreditCard,
  Globe2,
  LayoutDashboard,
  LayoutTemplate,
  LogOut,
  Menu,
  MoreHorizontal,
  Package,
  Pencil,
  Plus,
  Search,
  Settings,
  ShoppingBag,
  Store as StoreIcon,
  Trash2,
  TrendingUp,
  UserRound,
  Users,
  WalletCards,
  X,
  Zap,
} from 'lucide-react';
import { useLocation } from 'wouter';
import { useEffect, useMemo, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import {
  getGetMeQueryKey,
  getGetPixelQueryKey,
  getListDomainsQueryKey,
  getListLandingPagesQueryKey,
  getListOrdersQueryKey,
  getListProductsQueryKey,
  getListStoresQueryKey,
  useCreateDomain,
  useCreateLandingPage,
  useCreateProduct,
  useCreateStore,
  useDeleteDomain,
  useDeleteLandingPage,
  useDeleteProduct,
  useDeleteStore,
  useGetDashboardSummary,
  useGetAccessStatus,
  useGetMe,
  useGetPixel,
  useGetWallet,
  useListCustomers,
  useListDomains,
  useListLandingPages,
  useListOrders,
  useListProducts,
  useListStores,
  useUpdateDomain,
  useUpdateLandingPage,
  useUpdateMe,
  useUpdatePixel,
  useUpdateProduct,
  useUpdateStore,
  useVerifyDomain,
  type Customer,
  type Domain,
  type LandingPage,
  type Product,
  type Store,
} from '@workspace/api-client-react';

const money = (value: number | null | undefined) =>
  new Intl.NumberFormat('ar-DZ', { style: 'currency', currency: 'DZD', maximumFractionDigits: 0 }).format(value ?? 0);
const date = (value?: string | null) =>
  value ? new Intl.DateTimeFormat('ar-DZ', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(value)) : '—';

const navItems = [
  { href: '/dashboard', label: 'نظرة عامة', icon: LayoutDashboard },
  { href: '/dashboard/landing-pages', label: 'صفحات الهبوط', icon: LayoutTemplate },
  { href: '/dashboard/stores', label: 'المتاجر', icon: StoreIcon },
  { href: '/dashboard/products', label: 'المنتجات', icon: Package },
  { href: '/dashboard/orders', label: 'الطلبات', icon: ShoppingBag },
  { href: '/dashboard/customers', label: 'العملاء', icon: Users },
];
const manageItems = [
  { href: '/dashboard/wallet', label: 'المحفظة', icon: WalletCards },
  { href: '/dashboard/analytics', label: 'التحليلات', icon: BarChart3 },
  { href: '/dashboard/pixel', label: 'TikTok Pixel', icon: Code2 },
  { href: '/dashboard/domains', label: 'النطاقات', icon: Globe2 },
  { href: '/dashboard/settings', label: 'الإعدادات', icon: Settings },
];

export function StatusPill({ value }: { value: string }) {
  const labels: Record<string, string> = {
    draft: 'مسودة',
    published: 'منشور',
    paused: 'متوقف',
    active: 'نشط',
    archived: 'مؤرشف',
    pending: 'قيد الانتظار',
    verified: 'تم التحقق',
    disabled: 'معطل',
    confirmed: 'مؤكد',
    shipped: 'تم الشحن',
    delivered: 'تم التسليم',
    cancelled: 'ملغى',
    connected: 'متصل',
    failed: 'فشل',
  };
  return <span className={`status-pill status-${value}`}>{labels[value] ?? value}</span>;
}

export function QueryState({ loading, error, empty, children }: { loading?: boolean; error?: boolean; empty?: boolean; retry?: () => void; children: ReactNode }) {
  if (loading) return <div className="dash-skeleton-list"><i /><i /><i /><i /></div>;
  if (error) return <div className="dash-state dash-error"><CircleHelp size={20} /><strong>تعذر تحميل البيانات</strong><span>تحقق من اتصالك ثم حاول مرة أخرى.</span></div>;
  if (empty) return <div className="dash-state"><Boxes size={24} /><strong>لا توجد بيانات بعد</strong><span>ابدأ بإضافة أول عنصر إلى مساحة عملك.</span></div>;
  return <>{children}</>;
}

export function Button({ children, variant = 'primary', ...props }: { children: ReactNode; variant?: 'primary' | 'soft' | 'ghost' | 'outline' | 'danger' } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button className={`dash-button dash-button-${variant}`} {...props}>{children}</button>;
}

function Field({ name, label, value, onChange, type = 'text', placeholder }: { name: string; label: string; value: string | number; onChange?: (value: string) => void; type?: string; placeholder?: string }) {
  return <label className="dash-field"><span>{label}</span><input name={name} type={type} {...(onChange ? { value, onChange: (event) => onChange(event.target.value) } : { defaultValue: value })} placeholder={placeholder} required={name !== 'imageUrl'} /></label>;
}

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return <div className="dash-modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
    <section className="dash-modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">
      <div className="dash-modal-head"><div><span className="dash-kicker">إدارة المساحة</span><h2 id="modal-title">{title}</h2></div><button className="icon-button" onClick={onClose} aria-label="إغلاق"><X size={18} /></button></div>
      {children}
    </section>
  </div>;
}

export function DashboardShell({ children }: { children: ReactNode }) {
  const [location, setLocation] = useLocation();
  const { user } = useUser();
  const { signOut } = useClerk();
  const access = useGetAccessStatus();
  const [mobileOpen, setMobileOpen] = useState(false);
  const isNavActive = (href: string) => location === href || (href !== '/dashboard' && location.startsWith(`${href}/`));
  const current = [...navItems, ...manageItems].find((item) => isNavActive(item.href));
  const initials = (user?.firstName?.[0] ?? user?.emailAddresses[0]?.emailAddress?.[0] ?? 'ت').toUpperCase();
  const closeMobile = () => setMobileOpen(false);
  return <div className="dashboard-shell" dir="rtl">
    <aside className={`dashboard-sidebar ${mobileOpen ? 'is-open' : ''}`}>
      <div className="dash-brand"><span className="dash-brand-mark">ϟ</span><span className="dash-brand-word">LANDING <b>IQ</b> <em>AI</em></span></div>
      <div className="workspace-switcher"><span className="workspace-avatar">{initials}</span><span><strong>{user?.firstName || 'مساحة التاجر'}</strong><small>حساب التاجر</small></span><ChevronLeft size={15} /></div>
      <nav className="dashboard-nav" aria-label="التنقل في لوحة التحكم">
        <span className="nav-section-label">مساحة العمل</span>
         {navItems.map(({ href, label, icon: Icon }) => <a key={href} href={href} onClick={closeMobile} className={isNavActive(href) ? 'is-active' : ''} data-testid={`link-${href.split('/').pop()}`}><Icon size={17} /><span>{label}</span>{isNavActive(href) && <i />}</a>)}
        <span className="nav-section-label nav-section-spaced">الإدارة</span>
         {manageItems.map(({ href, label, icon: Icon }) => <a key={href} href={href} onClick={closeMobile} className={isNavActive(href) ? 'is-active' : ''} data-testid={`link-${href.split('/').pop()}`}><Icon size={17} /><span>{label}</span>{isNavActive(href) && <i />}</a>)}
      </nav>
      <div className="sidebar-foot"><div className="help-card"><CircleHelp size={17} /><span><strong>هل تحتاج مساعدة؟</strong><small>فريقنا هنا لخدمتك</small></span><ChevronLeft size={14} /></div><button className="sidebar-logout" onClick={() => signOut({ redirectUrl: '/' })}><LogOut size={16} /> تسجيل الخروج</button></div>
    </aside>
    {mobileOpen && <button className="sidebar-overlay" onClick={closeMobile} aria-label="إغلاق القائمة" />}
    <main className="dashboard-main">
      <header className="dashboard-topbar"><button className="mobile-sidebar-toggle icon-button" onClick={() => setMobileOpen(true)} aria-label="فتح القائمة"><Menu size={20} /></button><div className="topbar-title"><span>لوحة التحكم</span><strong>{current?.label ?? 'نظرة عامة'}</strong></div><div className="topbar-actions"><button className="icon-button" aria-label="الإشعارات"><Bell size={18} /><i className="notification-dot" /></button><div className="topbar-user"><span className="topbar-avatar">{initials}</span><span><strong>{user?.fullName || user?.firstName || 'التاجر'}</strong><small>{user?.emailAddresses[0]?.emailAddress || 'حساب نشط'}</small></span><ChevronLeft size={14} /></div></div></header>
      <div className="dashboard-content">
        {access.data && !access.data.active && <div className="panel mb-4 border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900" role="status"><strong>الوصول إلى الميزات المدفوعة متوقف حالياً.</strong><span className="mr-2">تواصل مع الإدارة لتفعيل التجربة أو الاشتراك.</span></div>}
        {children}
      </div>
    </main>
  </div>;
}

export function PageHead({ eyebrow, title, description, action }: { eyebrow?: string; title: string; description?: string; action?: ReactNode }) {
  return <div className="page-head"><div><span className="dash-kicker">{eyebrow ?? 'مساحة التاجر'}</span><h1>{title}</h1>{description && <p>{description}</p>}</div>{action}</div>;
}

function DashboardHome() {
  const summary = useGetDashboardSummary();
  const stats = summary.data?.stats;
  const cards = [
    { label: 'إجمالي الطلبات', value: stats?.orders ?? 0, note: 'آخر 30 يوماً', icon: ShoppingBag, tint: 'violet' },
    { label: 'العملاء', value: stats?.customers ?? 0, note: 'عملاء مسجلون', icon: Users, tint: 'blue' },
    { label: 'المنتجات', value: stats?.products ?? 0, note: 'في كتالوجك', icon: Package, tint: 'mint' },
    { label: 'رصيد المحفظة', value: money(stats?.walletBalance), note: 'الرصيد المتاح', icon: WalletCards, tint: 'amber' },
  ];
  return <>
    <PageHead eyebrow="الأحد، ٢٢ يونيو ٢٠٢٥" title={`صباح الخير، ${summary.data?.merchant?.fullName?.split(' ')[0] ?? 'يا تاجر'}`} description="إليك ملخص ما يحدث في متجرك اليوم." action={<Button onClick={() => window.location.assign('/dashboard/landing-pages/new')}><Plus size={16} /> إنشاء صفحة هبوط</Button>} />
    <QueryState loading={summary.isLoading} error={summary.isError}>
      <div className="stat-grid">
        {cards.map(({ label, value, note, icon: Icon, tint }) => <article className="stat-card" key={label}><div className={`stat-card-icon ${tint}`}><Icon size={19} /></div><div className="stat-card-copy"><span>{label}</span><strong data-testid={`value-${label}`}>{value}</strong><small>{note}</small></div><MoreHorizontal size={17} className="card-more" /></article>)}
      </div>
      <div className="overview-grid">
        <section className="panel chart-panel">
          <div className="panel-head"><div><h2>أداء المتجر</h2><p>نظرة على نشاطك خلال آخر ٧ أيام</p></div><select aria-label="الفترة"><option>آخر ٧ أيام</option><option>آخر ٣٠ يوماً</option></select></div>
          <div className="chart-placeholder"><div className="chart-y"><span>١٢٠</span><span>٨٠</span><span>٤٠</span><span>٠</span></div><div className="chart-area"><div className="chart-grid-lines"><i /><i /><i /><i /></div><div className="chart-line-art" /><div className="chart-x"><span>السبت</span><span>الأحد</span><span>الإثنين</span><span>الثلاثاء</span><span>الأربعاء</span><span>الخميس</span><span>الجمعة</span></div></div></div>
        </section>
        <section className="panel activity-panel"><div className="panel-head"><div><h2>آخر النشاطات</h2><p>حركة حسابك الأخيرة</p></div><a href="/dashboard/orders">عرض الكل <ArrowUpLeft size={14} /></a></div><div className="activity-list">{(summary.data?.recentActivity ?? []).slice(0, 5).map((item) => <div className="activity-row" key={item.id}><span className="activity-icon"><TrendingUp size={15} /></span><div><strong>{item.title}</strong><small>{date(item.createdAt)}</small></div><ChevronLeft size={14} /></div>)}</div>{!summary.data?.recentActivity?.length && <div className="mini-empty">لا توجد نشاطات حديثة</div>}</section>
      </div>
      <section className="quick-start"><div><span className="dash-kicker">خطوتك التالية</span><h2>حوّل فكرتك إلى صفحة تبيع</h2><p>أنشئ صفحة هبوط عربية جاهزة لاستقبال الطلبات في دقائق.</p></div><div className="quick-visual"><div className="quick-orb" /><LayoutTemplate size={35} /></div><a href="/dashboard/landing-pages"><span>ابدأ الآن</span><ArrowUpLeft size={16} /></a></section>
    </QueryState>
  </>;
}

function LandingPagesPage() {
  const query = useListLandingPages();
  const client = useQueryClient();
  const create = useCreateLandingPage();
  const update = useUpdateLandingPage();
  const remove = useDeleteLandingPage();
  const [modal, setModal] = useState<LandingPage | 'new' | null>(null);
  const [search, setSearch] = useState('');
  const items = useMemo(() => (query.data ?? []).filter((item) => `${item.name} ${item.title} ${item.slug}`.toLowerCase().includes(search.toLowerCase())), [query.data, search]);
  const submit = (event: FormEvent<HTMLFormElement>) => { event.preventDefault(); const data = Object.fromEntries(new FormData(event.currentTarget)); const payload = { name: String(data.name), title: String(data.title), slug: String(data.slug), status: String(data.status) as 'draft' | 'published' | 'paused' }; const selected = modal !== 'new' ? modal : null; const onSuccess = () => { client.invalidateQueries({ queryKey: getListLandingPagesQueryKey() }); setModal(null); }; selected ? update.mutate({ id: selected.id, data: payload }, { onSuccess }) : create.mutate({ data: payload }, { onSuccess }); };
  const deleting = (id: number) => { if (window.confirm('هل تريد حذف صفحة الهبوط؟')) remove.mutate({ id }, { onSuccess: () => client.invalidateQueries({ queryKey: getListLandingPagesQueryKey() }) }); };
  return <><PageHead eyebrow="أصولك التسويقية" title="صفحات الهبوط" description="أنشئ صفحات مصممة للتحويل وراقب أداءها من مكان واحد." action={<Button onClick={() => window.location.assign('/dashboard/landing-pages/new')}><Plus size={16} /> صفحة جديدة</Button>} /><section className="panel table-panel"><div className="table-toolbar"><div className="search-box"><Search size={16} /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="ابحث في الصفحات..." aria-label="البحث في الصفحات" /></div><span className="result-count">{items.length} صفحات</span></div><QueryState loading={query.isLoading} error={query.isError} empty={!query.isLoading && !query.data?.length}><div className="data-table-wrap"><table className="data-table"><thead><tr><th>الصفحة</th><th>الرابط</th><th>الحالة</th><th>المشاهدات</th><th>الطلبات</th><th>آخر تعديل</th><th /></tr></thead><tbody>{items.map((item) => <tr key={item.id} data-testid={`row-landing-page-${item.id}`}><td><div className="table-primary"><span className="table-avatar purple"><LayoutTemplate size={16} /></span><span><strong>{item.name}</strong><small>{item.title}</small></span></div></td><td className="mono">/{item.slug}</td><td><StatusPill value={item.status} /></td><td>{item.views.toLocaleString('ar-DZ')}</td><td>{item.orders.toLocaleString('ar-DZ')}</td><td>{date(item.updatedAt)}</td><td><div className="row-actions"><button className="icon-button" onClick={() => setModal(item)} aria-label={`تعديل ${item.name}`}><Pencil size={15} /></button><button className="icon-button danger" onClick={() => deleting(item.id)} aria-label={`حذف ${item.name}`}><Trash2 size={15} /></button></div></td></tr>)}</tbody></table></div></QueryState></section>{modal && <Modal title={modal === 'new' ? 'إنشاء صفحة هبوط' : 'تعديل صفحة الهبوط'} onClose={() => setModal(null)}><LandingForm initial={modal === 'new' ? undefined : modal} onSubmit={submit} pending={create.isPending || update.isPending} /></Modal>}</>;
}

function LandingForm({ initial, onSubmit, pending }: { initial?: LandingPage; onSubmit: (event: FormEvent<HTMLFormElement>) => void; pending: boolean }) {
  return <form className="dash-form" onSubmit={onSubmit}><Field name="name" label="اسم الصفحة" value={initial?.name ?? ''} /><Field name="title" label="العنوان الرئيسي" value={initial?.title ?? ''} /><Field name="slug" label="الرابط المختصر" value={initial?.slug ?? ''} /><label className="dash-field"><span>الحالة</span><select name="status" defaultValue={initial?.status ?? 'draft'}><option value="draft">مسودة</option><option value="published">منشور</option><option value="paused">متوقف</option></select></label><div className="modal-actions"><Button type="submit" disabled={pending}>{pending ? 'جارٍ الحفظ...' : 'حفظ الصفحة'}</Button></div></form>;
}

function StoresPage() {
  const query = useListStores(); const client = useQueryClient(); const create = useCreateStore(); const update = useUpdateStore(); const remove = useDeleteStore(); const [modal, setModal] = useState<Store | 'new' | null>(null);
  const submit = (event: FormEvent<HTMLFormElement>) => { event.preventDefault(); const data = Object.fromEntries(new FormData(event.currentTarget)); const payload = { name: String(data.name), slug: String(data.slug), status: String(data.status) as 'draft' | 'published' | 'paused' }; const selected = modal !== 'new' ? modal : null; const done = () => { client.invalidateQueries({ queryKey: getListStoresQueryKey() }); setModal(null); }; selected ? update.mutate({ id: selected.id, data: payload }, { onSuccess: done }) : create.mutate({ data: payload }, { onSuccess: done }); };
  return <><PageHead eyebrow="واجهة البيع" title="المتاجر" description="أدر واجهات متاجرك وحالة نشرها." action={<Button onClick={() => setModal('new')}><Plus size={16} /> متجر جديد</Button>} /><QueryState loading={query.isLoading} error={query.isError} empty={!query.isLoading && !query.data?.length}><div className="store-grid">{(query.data ?? []).map((store) => <article className="store-card" key={store.id}><div className="store-card-cover"><div className="store-cover-icon"><StoreIcon size={22} /></div><StatusPill value={store.status} /><button className="store-more icon-button" aria-label="خيارات المتجر"><MoreHorizontal size={17} /></button></div><div className="store-card-body"><h2>{store.name}</h2><span className="mono">/{store.slug}</span><div className="store-meta"><span><Package size={14} /> {store.productsCount} منتجات</span><span>{date(store.updatedAt)}</span></div><div className="store-card-actions"><Button variant="soft" onClick={() => setModal(store)}><Pencil size={14} /> تعديل</Button><button className="text-danger" onClick={() => window.confirm('حذف هذا المتجر؟') && remove.mutate({ id: store.id }, { onSuccess: () => client.invalidateQueries({ queryKey: getListStoresQueryKey() }) })}><Trash2 size={14} /> حذف</button></div></div></article>)}</div></QueryState>{modal && <Modal title={modal === 'new' ? 'إنشاء متجر' : 'تعديل المتجر'} onClose={() => setModal(null)}><StoreForm initial={modal === 'new' ? undefined : modal} onSubmit={submit} pending={create.isPending || update.isPending} /></Modal>}</>;
}

function StoreForm({ initial, onSubmit, pending }: { initial?: Store; onSubmit: (event: FormEvent<HTMLFormElement>) => void; pending: boolean }) {
  return <form className="dash-form" onSubmit={onSubmit}><Field name="name" label="اسم المتجر" value={initial?.name ?? ''} /><Field name="slug" label="الرابط المختصر" value={initial?.slug ?? ''} /><label className="dash-field"><span>الحالة</span><select name="status" defaultValue={initial?.status ?? 'draft'}><option value="draft">مسودة</option><option value="published">منشور</option><option value="paused">متوقف</option></select></label><div className="modal-actions"><Button type="submit" disabled={pending}>{pending ? 'جارٍ الحفظ...' : 'حفظ المتجر'}</Button></div></form>;
}

function ProductsPage() {
  const query = useListProducts(); const stores = useListStores(); const client = useQueryClient(); const create = useCreateProduct(); const update = useUpdateProduct(); const remove = useDeleteProduct(); const [modal, setModal] = useState<Product | 'new' | null>(null); const [search, setSearch] = useState('');
  const items = (query.data ?? []).filter((item) => item.name.toLowerCase().includes(search.toLowerCase()));
  const submit = (event: FormEvent<HTMLFormElement>) => { event.preventDefault(); const data = Object.fromEntries(new FormData(event.currentTarget)); const payload = { name: String(data.name), price: Number(data.price), inventory: Number(data.inventory), storeId: data.storeId ? Number(data.storeId) : null, status: String(data.status) as 'active' | 'draft' | 'archived', imageUrl: String(data.imageUrl || '') }; const selected = modal !== 'new' ? modal : null; const done = () => { client.invalidateQueries({ queryKey: getListProductsQueryKey() }); setModal(null); }; selected ? update.mutate({ id: selected.id, data: payload }, { onSuccess: done }) : create.mutate({ data: payload }, { onSuccess: done }); };
  return <><PageHead eyebrow="كتالوجك" title="المنتجات" description="تحكم في منتجاتك وأسعارها ومخزونها." action={<Button onClick={() => setModal('new')}><Plus size={16} /> منتج جديد</Button>} /><section className="panel table-panel"><div className="table-toolbar"><div className="search-box"><Search size={16} /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="ابحث عن منتج..." aria-label="البحث عن منتج" /></div></div><QueryState loading={query.isLoading} error={query.isError} empty={!query.isLoading && !query.data?.length}><div className="data-table-wrap"><table className="data-table"><thead><tr><th>المنتج</th><th>المتجر</th><th>السعر</th><th>المخزون</th><th>الحالة</th><th>تاريخ الإضافة</th><th /></tr></thead><tbody>{items.map((item) => <tr key={item.id}><td><div className="table-primary"><span className="table-avatar mint"><Package size={16} /></span><strong>{item.name}</strong></div></td><td>{item.storeName ?? '—'}</td><td className="strong-number">{money(item.price)}</td><td>{item.inventory}</td><td><StatusPill value={item.status} /></td><td>{date(item.createdAt)}</td><td><div className="row-actions"><button className="icon-button" onClick={() => setModal(item)} aria-label={`تعديل ${item.name}`}><Pencil size={15} /></button><button className="icon-button danger" onClick={() => window.confirm('حذف هذا المنتج؟') && remove.mutate({ id: item.id }, { onSuccess: () => client.invalidateQueries({ queryKey: getListProductsQueryKey() }) })} aria-label={`حذف ${item.name}`}><Trash2 size={15} /></button></div></td></tr>)}</tbody></table></div></QueryState></section>{modal && <Modal title={modal === 'new' ? 'إضافة منتج' : 'تعديل المنتج'} onClose={() => setModal(null)}><ProductForm initial={modal === 'new' ? undefined : modal} stores={stores.data ?? []} onSubmit={submit} pending={create.isPending || update.isPending} /></Modal>}</>;
}

function ProductForm({ initial, stores, onSubmit, pending }: { initial?: Product; stores: Store[]; onSubmit: (event: FormEvent<HTMLFormElement>) => void; pending: boolean }) {
  return <form className="dash-form" onSubmit={onSubmit}><Field name="name" label="اسم المنتج" value={initial?.name ?? ''} /><div className="field-row"><Field name="price" label="السعر بالدينار" value={initial?.price ?? ''} type="number" /><Field name="inventory" label="المخزون" value={initial?.inventory ?? ''} type="number" /></div><label className="dash-field"><span>المتجر</span><select name="storeId" defaultValue={initial?.storeId?.toString() ?? ''}><option value="">بدون متجر</option>{stores.map((store) => <option value={store.id} key={store.id}>{store.name}</option>)}</select></label><label className="dash-field"><span>الحالة</span><select name="status" defaultValue={initial?.status ?? 'active'}><option value="active">نشط</option><option value="draft">مسودة</option><option value="archived">مؤرشف</option></select></label><Field name="imageUrl" label="رابط الصورة (اختياري)" value={initial?.imageUrl ?? ''} placeholder="https://..." /><div className="modal-actions"><Button type="submit" disabled={pending}>{pending ? 'جارٍ الحفظ...' : 'حفظ المنتج'}</Button></div></form>;
}

function OrdersPage() {
  const query = useListOrders();
  return <><PageHead eyebrow="عمليات البيع" title="الطلبات" description="تابع طلبات عملائك وحالة كل عملية بيع." /><section className="panel table-panel"><div className="table-toolbar"><span className="result-count">{query.data?.length ?? 0} طلبات</span><Button variant="soft" onClick={() => query.refetch()}><ArrowDownLeft size={15} /> تحديث</Button></div><QueryState loading={query.isLoading} error={query.isError} empty={!query.isLoading && !query.data?.length}><div className="data-table-wrap"><table className="data-table"><thead><tr><th>الطلب</th><th>العميل</th><th>الهاتف</th><th>الإجمالي</th><th>المصدر</th><th>الحالة</th><th>التاريخ</th></tr></thead><tbody>{(query.data ?? []).map((order) => <tr key={order.id}><td className="mono">#{String(order.id).padStart(5, '0')}</td><td className="strong-number">{order.customerName}</td><td dir="ltr" className="phone-number">{order.phone}</td><td className="strong-number">{money(order.total)}</td><td>{order.source}</td><td><StatusPill value={order.status} /></td><td>{date(order.createdAt)}</td></tr>)}</tbody></table></div></QueryState></section></>;
}

function CustomersPage() {
  const query = useListCustomers();
  const [search, setSearch] = useState('');
  const customers = (query.data ?? []).filter((customer) => `${customer.name} ${customer.phone}`.toLowerCase().includes(search.toLowerCase()));
  return <><PageHead eyebrow="علاقات العملاء" title="العملاء" description="تعرف على عملائك وقيمة كل علاقة." /><section className="panel table-panel"><div className="table-toolbar"><div className="search-box"><Search size={16} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="ابحث بالاسم أو الهاتف..." aria-label="البحث عن العملاء" /></div><span className="result-count">{customers.length} عملاء</span></div><QueryState loading={query.isLoading} error={query.isError} empty={!query.isLoading && !query.data?.length}><div className="data-table-wrap"><table className="data-table"><thead><tr><th>العميل</th><th>الهاتف</th><th>الطلبات</th><th>إجمالي الإنفاق</th><th>آخر طلب</th><th>انضم في</th></tr></thead><tbody>{customers.map((customer: Customer) => <tr key={customer.id}><td><div className="table-primary"><span className="table-avatar coral"><UserRound size={16} /></span><strong>{customer.name}</strong></div></td><td dir="ltr" className="phone-number">{customer.phone}</td><td>{customer.ordersCount}</td><td className="strong-number">{money(customer.totalSpent)}</td><td>{date(customer.lastOrderAt)}</td><td>{date(customer.createdAt)}</td></tr>)}</tbody></table></div></QueryState></section></>;
}

function WalletPage() {
  const query = useGetWallet(); return <><PageHead eyebrow="رصيدك" title="المحفظة" description="تابع رصيدك وعمليات الشحن والخصم." action={<Button variant="soft"><CreditCard size={16} /> طرق الدفع</Button>} /><QueryState loading={query.isLoading} error={query.isError}><div className="wallet-grid"><section className="wallet-balance"><span>الرصيد المتاح</span><strong>{money(query.data?.balance)}</strong><small>يمكنك استخدام رصيدك لإنشاء صفحات ومتاجر جديدة.</small><div className="wallet-decoration"><WalletCards size={42} /></div></section><div className="wallet-mini"><span>إجمالي الإيداعات</span><strong>{money(query.data?.totalCredits)}</strong><ArrowDownLeft size={18} /></div><div className="wallet-mini debit"><span>إجمالي المصروفات</span><strong>{money(query.data?.totalDebits)}</strong><ArrowUpLeft size={18} /></div></div><section className="panel table-panel"><div className="panel-head"><div><h2>سجل العمليات</h2><p>آخر الحركات على محفظتك</p></div></div><QueryState empty={!query.data?.transactions?.length}><div className="transaction-list">{(query.data?.transactions ?? []).map((item) => <div className="transaction-row" key={item.id}><span className={`transaction-icon ${item.type}`} >{item.type === 'credit' ? <ArrowDownLeft size={16} /> : <ArrowUpLeft size={16} />}</span><div><strong>{item.description}</strong><small>{date(item.createdAt)}{item.reference ? ` · ${item.reference}` : ''}</small></div><b className={item.type === 'credit' ? 'amount-credit' : 'amount-debit'}>{item.type === 'credit' ? '+' : '-'}{money(item.amount)}</b></div>)}</div></QueryState></section></QueryState></>;
}

function AnalyticsPage() {
  const summary = useGetDashboardSummary(); return <><PageHead eyebrow="قرارات أوضح" title="التحليلات" description="افهم ما يحرك مبيعاتك، من أول زيارة إلى آخر طلب." /><div className="analytics-intro"><div><span className="dash-kicker">نظرة عامة</span><h2>أداء متجرك يتحسن</h2><p>استخدم المؤشرات الحالية لتحديد خطوتك التسويقية التالية.</p></div><div className="analytics-period"><span>الفترة</span><button className="is-selected">هذا الشهر</button><button>آخر ٣ أشهر</button></div></div><div className="analytics-grid"><article className="insight-card"><span className="insight-icon violet"><TrendingUp size={18} /></span><span>صفحات الهبوط</span><strong>{summary.data?.stats.landingPages ?? 0}</strong><small>صفحة قيد الإدارة</small></article><article className="insight-card"><span className="insight-icon blue"><StoreIcon size={18} /></span><span>المتاجر المنشورة</span><strong>{summary.data?.stats.stores ?? 0}</strong><small>واجهة بيع جاهزة</small></article><article className="insight-card"><span className="insight-icon mint"><Users size={18} /></span><span>العملاء الجدد</span><strong>{summary.data?.stats.customers ?? 0}</strong><small>قاعدة عملائك الحالية</small></article></div><section className="panel analytics-panel"><div className="panel-head"><div><h2>رحلة التحويل</h2><p>مؤشرات العمل المتاحة في حسابك</p></div><BarChart3 size={20} /></div><div className="funnel"><div><span>الزوار</span><b className="funnel-one">—</b><small>أضف Meta Pixel لرؤية الزيارات</small></div><div><span>الطلبات</span><b className="funnel-two">{summary.data?.stats.orders ?? 0}</b><small>طلبات مسجلة</small></div><div><span>العملاء</span><b className="funnel-three">{summary.data?.stats.customers ?? 0}</b><small>عملاء محفوظون</small></div></div></section></>;
}

function PixelPage() {
  const stores = useListStores();
  const [storeId, setStoreId] = useState<number | undefined>();
  const query = useGetPixel(storeId ? { storeId } : undefined);
  const client = useQueryClient();
  const update = useUpdatePixel();
  const [pixelId, setPixelId] = useState('');
  const [enabled, setEnabled] = useState(true);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (query.data && !ready) {
      setPixelId(query.data.pixelId ?? '');
      setEnabled(query.data.enabled);
      setStoreId(query.data.storeId ?? stores.data?.[0]?.id);
      setReady(true);
    }
  }, [query.data, ready, stores.data]);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    update.mutate(
      { data: { storeId: storeId ?? null, pixelId, enabled } },
      { onSuccess: () => client.invalidateQueries({ queryKey: getGetPixelQueryKey() }) },
    );
  };
  return <><PageHead eyebrow="قياس الأداء" title="TikTok Pixel" description="اربط TikTok Pixel بمتجر محدد لقياس الزيارات والطلبات على صفحاته المنشورة." /><QueryState loading={query.isLoading || stores.isLoading} error={query.isError || stores.isError}><section className="settings-layout"><div className="settings-main"><form className="panel settings-card" onSubmit={submit}><div className="settings-card-head"><div className="settings-icon"><Code2 size={20} /></div><div><h2>إعدادات TikTok Pixel</h2><p>يُحمّل فقط على الصفحات العامة المنشورة للمتجر المختار.</p></div><label className="toggle"><input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} /><span /></label></div><label className="dash-field"><span>المتجر</span><select value={storeId ?? ''} onChange={(event) => setStoreId(event.target.value ? Number(event.target.value) : undefined)} required><option value="" disabled>اختر متجراً</option>{(stores.data ?? []).map((store) => <option key={store.id} value={store.id}>{store.name}</option>)}</select></label><Field name="pixelId" label="معرّف TikTok Pixel" value={pixelId} onChange={setPixelId} placeholder="مثال: 123456789012345" /><div className="pixel-note"><Zap size={17} /><span>يُقبل معرّف TikTok فقط. لا يتم حفظ أو تشغيل أي JavaScript أو كود مخصص.</span></div><div className="modal-actions"><Button type="submit" disabled={update.isPending || !storeId || !pixelId}>{update.isPending ? 'جارٍ الحفظ...' : 'حفظ الإعدادات'}</Button></div></form></div><aside className="settings-aside"><div className="aside-check"><span className={query.data?.enabled ? 'check-dot on' : 'check-dot'} /> <strong>{query.data?.enabled ? 'البكسل مفعل' : 'البكسل غير مفعل'}</strong><p>{query.data?.enabled ? 'سيعمل على صفحات المتجر المنشورة فقط.' : 'فعّل الإعداد لتسجيل PageView و CompletePayment.'}</p></div><div className="aside-help"><CircleHelp size={18} /><strong>ما الذي يتم إرساله؟</strong><p>يتم تسجيل PageView عند فتح الصفحة وCompletePayment بعد تأكيد الطلب من الخادم، مع منع التكرار عند إعادة التحميل.</p></div></aside></section></QueryState></>;
}

function DomainsPage() {
  const query = useListDomains();
  const pages = useListLandingPages();
  const stores = useListStores();
  const client = useQueryClient();
  const create = useCreateDomain();
  const update = useUpdateDomain();
  const verify = useVerifyDomain();
  const remove = useDeleteDomain();
  const [modal, setModal] = useState(false);
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    create.mutate({ data: { name: String(data.name).trim().toLowerCase(), landingPageId: data.landingPageId ? Number(data.landingPageId) : null, storeId: data.storeId ? Number(data.storeId) : null } }, {
      onSuccess: () => { client.invalidateQueries({ queryKey: getListDomainsQueryKey() }); setModal(false); },
    });
  };
  const refresh = () => client.invalidateQueries({ queryKey: getListDomainsQueryKey() });
  return <>
    <PageHead eyebrow="حضورك الرقمي" title="النطاقات" description="اربط نطاقك الخاص بصفحاتك ومتاجرك، وتابع التحقق والنشر من مكان واحد." action={<Button onClick={() => setModal(true)}><Plus size={16} /> ربط نطاق</Button>} />
    <section className="domain-guidance"><Globe2 size={19} /><div><strong>اجعل علامتك أقرب لعملائك</strong><p>أضف نطاقك، انسخ سجل التحقق إلى مزود النطاق، ثم اضغط تحقق. تبقى صفحات الهبوط القديمة ظاهرة هنا وتعمل كما كانت.</p></div></section>
    <QueryState loading={query.isLoading} error={query.isError} empty={!query.isLoading && !query.data?.length}>
      <div className="domain-list">
        {(query.data ?? []).map((domain: Domain) => {
          const isPending = domain.status === 'pending' || domain.status === 'verified';
          const isDisabled = domain.status === 'disabled';
          return <div className="domain-row domain-row-rich" key={domain.id}>
            <span className="domain-icon"><Globe2 size={19} /></span>
            <div className="domain-main"><strong dir="ltr">{domain.name}</strong><small>تمت الإضافة في {date(domain.createdAt)}</small></div>
            <StatusPill value={domain.status} />
            <span className="domain-target">{domain.storeId ? `متجر · ${stores.data?.find((store) => store.id === domain.storeId)?.name ?? 'مرتبط'}` : domain.landingPageId ? `صفحة هبوط · ${pages.data?.find((page) => page.id === domain.landingPageId)?.name ?? 'مرتبطة'}` : 'غير مربوط'}</span>
            <div className="domain-actions">
              {isPending && domain.verificationToken && <button className="dash-button dash-button-soft" onClick={() => verify.mutate({ id: domain.id }, { onSuccess: refresh })} disabled={verify.isPending}><Check size={14} /> {verify.isPending ? 'جارٍ التحقق...' : 'تحقق الآن'}</button>}
              {domain.verificationToken && isPending && <div className="domain-verification"><span>سجل DNS TXT</span><code dir="ltr">{domain.verificationToken}</code><small>أضف TXT باسم نطاقك أو @ بالقيمة أعلاه.</small></div>}
              {(domain.status === 'active' || domain.status === 'connected') && <button className="dash-button dash-button-ghost" onClick={() => update.mutate({ id: domain.id, data: { status: 'disabled' } }, { onSuccess: refresh })} disabled={update.isPending}>تعطيل</button>}
              {isDisabled && <button className="dash-button dash-button-soft" onClick={() => update.mutate({ id: domain.id, data: { status: 'active' } }, { onSuccess: refresh })} disabled={update.isPending}>تفعيل</button>}
              <button className="icon-button danger" onClick={() => window.confirm('إزالة هذا النطاق؟') && remove.mutate({ id: domain.id }, { onSuccess: refresh })} aria-label={`حذف ${domain.name}`}><Trash2 size={16} /></button>
            </div>
          </div>;
        })}
      </div>
    </QueryState>
    {modal && <Modal title="ربط نطاق جديد" onClose={() => setModal(false)}><form className="dash-form" onSubmit={submit}><Field name="name" label="اسم النطاق" value="" placeholder="example.dz" /><label className="dash-field"><span>اربطه بصفحة هبوط</span><select name="landingPageId" defaultValue=""><option value="">بدون صفحة</option>{(pages.data ?? []).map((page) => <option value={page.id} key={page.id}>{page.name}</option>)}</select></label><label className="dash-field"><span>اربطه بمتجر</span><select name="storeId" defaultValue=""><option value="">بدون متجر</option>{(stores.data ?? []).map((store) => <option value={store.id} key={store.id}>{store.name}</option>)}</select></label><div className="modal-actions"><Button type="submit" disabled={create.isPending}>{create.isPending ? 'جارٍ الربط...' : 'ربط النطاق'}</Button></div></form></Modal>}
  </>;
}

function SettingsPage() {
  const profile = useGetMe(); const update = useUpdateMe(); const client = useQueryClient(); const [fullName, setFullName] = useState(''); const [companyName, setCompanyName] = useState(''); const [ready, setReady] = useState(false);
  useEffect(() => { if (profile.data && !ready) { setFullName(profile.data.fullName); setCompanyName(profile.data.companyName ?? ''); setReady(true); } }, [profile.data, ready]);
  const submit = (event: FormEvent) => { event.preventDefault(); update.mutate({ data: { fullName, companyName } }, { onSuccess: () => client.invalidateQueries({ queryKey: getGetMeQueryKey() }) }); };
  return <><PageHead eyebrow="حسابك" title="الإعدادات" description="حدّث معلوماتك الأساسية وتفضيلات مساحة العمل." /><QueryState loading={profile.isLoading} error={profile.isError}><section className="settings-layout"><div className="settings-main"><form className="panel settings-card" onSubmit={submit}><div className="settings-card-head"><div className="settings-icon"><UserRound size={20} /></div><div><h2>المعلومات الشخصية</h2><p>ستظهر هذه البيانات في حسابك وفواتيرك.</p></div></div><Field name="fullName" label="الاسم الكامل" value={fullName} onChange={setFullName} /><Field name="companyName" label="اسم النشاط التجاري" value={companyName} onChange={setCompanyName} /><label className="dash-field"><span>البريد الإلكتروني</span><input value={profile.data?.email ?? ''} readOnly /></label><div className="modal-actions"><Button type="submit" disabled={update.isPending}>{update.isPending ? 'جارٍ الحفظ...' : 'حفظ التغييرات'}</Button></div></form></div><aside className="settings-aside"><div className="profile-card"><span className="profile-avatar">{fullName?.[0] ?? 'ت'}</span><strong>{fullName || 'التاجر'}</strong><small>{profile.data?.email}</small><span className="verified"><span /> حساب موثق</span></div></aside></section></QueryState></>;
}

export function DashboardApp() {
  return <DashboardShell><DashboardRouter /></DashboardShell>;
}

function DashboardRouter() {
  const [location] = useLocation();
  if (location === '/dashboard' || location === '/') return <DashboardHome />;
  if (location === '/dashboard/landing-pages') return <LandingPagesPage />;
  if (location === '/dashboard/stores') return <StoresPage />;
  if (location === '/dashboard/products') return <ProductsPage />;
  if (location === '/dashboard/orders') return <OrdersPage />;
  if (location === '/dashboard/customers') return <CustomersPage />;
  if (location === '/dashboard/wallet') return <WalletPage />;
  if (location === '/dashboard/analytics') return <AnalyticsPage />;
  if (location === '/dashboard/pixel') return <PixelPage />;
  if (location === '/dashboard/domains') return <DomainsPage />;
  return <SettingsPage />;
}
