import { useQueryClient } from '@tanstack/react-query';
import {
  ArrowRight,
  Check,
  ChevronLeft,
  CircleAlert,
  CircleHelp,
  Eye,
  ExternalLink,
  FileText,
  Globe2,
  LayoutTemplate,
  LoaderCircle,
  Package,
  Palette,
  Pencil,
  Plus,
  RefreshCcw,
  Save,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Store as StoreIcon,
  Trash2,
  Undo2,
  Upload,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { Link, Route, Switch, useLocation, useParams } from 'wouter';
import {
  getGetStorePreviewQueryKey,
  getGetStoreQueryKey,
  getGetStorePublishingQueryKey,
  getGetStoreThemeQueryKey,
  getListStorePagesQueryKey,
  getListStoresQueryKey,
  useCreateStoreFromTemplate,
  useCreateStorePage,
  useGetStore,
  useGetStorePreview,
  useGetStorePublishing,
  useGetStoreTheme,
  useListAvailableTemplates,
  useListOrders,
  useListProducts,
  useListStorePages,
  useListStores,
  usePublishStore,
  useUnpublishStore,
  useUpdateStore,
  useUpdateStorePage,
  useUpdateStoreTheme,
  useDeleteStorePage,
  type AvailableTemplate,
  type Store,
  type StoreDetail,
  type StorePage,
  type StoreTheme,
} from '@workspace/api-client-react';
import { DashboardShell, PageHead, QueryState, Button, StatusPill } from '@/dashboard';
import { TemplateRenderer } from '@/admin';

const date = (value?: string | null) =>
  value ? new Intl.DateTimeFormat('ar-DZ', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(value)) : '—';

const mergeTheme = (theme: StoreTheme | undefined) => ({
  colors: {
    primary: theme?.colors?.primary ?? '',
    secondary: theme?.colors?.secondary ?? '',
    background: theme?.colors?.background ?? '',
    text: theme?.colors?.text ?? '',
  },
  typography: {
    heading: theme?.typography?.heading ?? 'Tajawal',
    body: theme?.typography?.body ?? 'Tajawal',
  },
  radius: theme?.radius ?? 'medium',
  spacing: theme?.spacing ?? 'comfortable',
});

function BuilderState({ children, loading, error, empty, retry }: { children: ReactNode; loading?: boolean; error?: boolean; empty?: boolean; retry?: () => void }) {
  if (loading) return <div className="store-builder-skeleton" aria-label="جارٍ التحميل"><i /><i /><i /><i /></div>;
  if (error) return <div className="dash-state dash-error"><CircleHelp size={22} /><strong>تعذر تحميل بيانات المتجر</strong><span>تحقق من الاتصال ثم حاول مرة أخرى.</span>{retry && <Button variant="soft" onClick={retry}><RefreshCcw size={14} /> إعادة المحاولة</Button>}</div>;
  if (empty) return <div className="dash-state"><StoreIcon size={26} /><strong>لا توجد متاجر بعد</strong><span>ابدأ باختيار قالب منشور وابنِ واجهة بيعك الأولى.</span><Link href="/dashboard/stores/new" className="dash-button dash-button-primary"><Plus size={15} /> إنشاء متجر</Link></div>;
  return <>{children}</>;
}

function StorePublishingControls({ store }: { store: Store }) {
  const publishing = useGetStorePublishing(store.id, { query: { queryKey: getGetStorePublishingQueryKey(store.id) } });
  const publish = usePublishStore();
  const unpublish = useUnpublishStore();
  const client = useQueryClient();
  const data = publishing.data;
  const publicUrl = data?.publicUrl || store.publicUrl;
  const isPublished = (data?.status ?? store.status) === 'published';
  const refresh = () => {
    client.invalidateQueries({ queryKey: getGetStorePublishingQueryKey(store.id) });
    client.invalidateQueries({ queryKey: getGetStoreQueryKey(store.id) });
    client.invalidateQueries({ queryKey: getListStoresQueryKey() });
  };
  const publishNow = () => publish.mutate({ id: store.id }, { onSuccess: refresh });
  const unpublishNow = () => {
    if (window.confirm('إلغاء نشر هذا المتجر؟ سيبقى محفوظاً في لوحة التحكم.')) {
      unpublish.mutate({ id: store.id }, { onSuccess: refresh });
    }
  };
  return (
    <div className="builder-publishing-card" data-testid={`publishing-store-${store.id}`}>
      <div className="builder-publishing-head">
        <div>
          <span className="builder-section-label">الوصول العام</span>
          <strong>{isPublished ? 'متجرك منشور' : 'المتجر غير منشور'}</strong>
        </div>
        <span className={`builder-publishing-status ${isPublished ? 'is-live' : 'is-draft'}`}>
          <span /> {isPublished ? 'منشور' : 'غير منشور'}
        </span>
      </div>
      <a className="builder-public-url" href={publicUrl || undefined} target="_blank" rel="noreferrer" aria-disabled={!publicUrl} onClick={(event) => !publicUrl && event.preventDefault()}>
        <Globe2 size={14} /><span dir="ltr">{publicUrl || 'سيظهر الرابط بعد تجهيز المتجر'}</span><ExternalLink size={13} />
      </a>
      {data && !data.ready && data.validationErrors.length > 0 && (
        <div className="builder-readiness-errors" role="status">
          <CircleAlert size={15} />
          <div><strong>أكمل هذه المتطلبات قبل النشر</strong><ul>{data.validationErrors.map((error) => <li key={error}>{error}</li>)}</ul></div>
        </div>
      )}
      <div className="builder-publishing-actions">
        {isPublished ? (
          <>
            <a className="dash-button dash-button-soft" href={publicUrl || undefined} target="_blank" rel="noreferrer" aria-disabled={!publicUrl} onClick={(event) => !publicUrl && event.preventDefault()}><ExternalLink size={14} /> فتح المتجر</a>
            <button className="dash-button dash-button-ghost" onClick={unpublishNow} disabled={unpublish.isPending}><Undo2 size={14} /> {unpublish.isPending ? 'جارٍ الإلغاء...' : 'إلغاء النشر'}</button>
          </>
        ) : (
          <button className="dash-button dash-button-primary" onClick={publishNow} disabled={!data || publish.isPending || unpublish.isPending || !data.ready}><Upload size={14} /> {publish.isPending ? 'جارٍ النشر...' : 'نشر المتجر'}</button>
        )}
      </div>
    </div>
  );
}

function StoreCard({ store }: { store: Store }) {
  return <article className="builder-store-card" data-testid={`card-store-${store.id}`}>
    <div className="builder-store-visual">
      <div className="builder-visual-grid" />
      <div className="builder-visual-mark"><StoreIcon size={22} /></div>
      <StatusPill value={store.status} />
    </div>
    <div className="builder-store-card-body">
      <div className="builder-card-title"><div><h2>{store.name}</h2><span className="mono">/{store.slug}</span></div><span className="builder-card-date">{date(store.updatedAt)}</span></div>
      <div className="builder-card-meta"><span><Package size={14} /> {store.productsCount} منتجات</span><span><LayoutTemplate size={14} /> {store.templateName ?? 'قالب غير محدد'}</span></div>
       <StorePublishingControls store={store} />
      <div className="builder-card-actions">
        <Link href={`/dashboard/stores/${store.id}`} className="dash-button dash-button-primary" data-testid={`link-store-detail-${store.id}`}>فتح المتجر <ArrowRight size={14} /></Link>
        <Link href={`/preview/store/${store.id}`} className="dash-button dash-button-soft" data-testid={`link-store-preview-${store.id}`}><Eye size={14} /> معاينة</Link>
      </div>
    </div>
  </article>;
}

export function StoresBuilderPage() {
  const query = useListStores();
  return <><PageHead eyebrow="واجهة البيع" title="متاجرك" description="اختر قالباً منشوراً، ثم أدر واجهة البيع والصفحات من مكان واحد." action={<Link href="/dashboard/stores/new" className="dash-button dash-button-primary" data-testid="link-create-store"><Plus size={16} /> متجر من قالب</Link>} />
    <BuilderState loading={query.isLoading} error={query.isError} empty={!query.isLoading && !query.data?.length} retry={() => query.refetch()}>
      <div className="builder-list-intro"><div><span className="builder-section-label">مساحة البيع</span><strong>{query.data?.length ?? 0} متاجر متاحة للإدارة</strong></div><span className="builder-trust"><ShieldCheck size={15} /> قوالب منشورة وآمنة</span></div>
      <div className="builder-store-grid">{(query.data ?? []).map((store) => <StoreCard key={store.id} store={store} />)}</div>
    </BuilderState>
  </>;
}

function TemplatePreviewModal({ template, onClose }: { template: AvailableTemplate; onClose: () => void }) {
  return <div className="dash-modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
    <section className="builder-preview-modal" role="dialog" aria-modal="true" aria-label={`معاينة ${template.name}`}>
      <div className="builder-preview-head"><div><span className="dash-kicker">معاينة القالب · الإصدار {template.version}</span><h2>{template.name}</h2></div><button className="icon-button" onClick={onClose} aria-label="إغلاق المعاينة" data-testid="button-close-template-preview"><X size={18} /></button></div>
      <div className="builder-preview-frame"><TemplateRenderer manifest={template.manifest} assets={template.assets} /></div>
    </section>
  </div>;
}

function CreateStorePanel({ template, onDone, onCancel }: { template: AvailableTemplate; onDone: (id: number) => void; onCancel: () => void }) {
  const create = useCreateStoreFromTemplate();
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [error, setError] = useState('');
  const submit = (event: FormEvent) => {
    event.preventDefault();
    setError('');
    create.mutate({ data: { name: name.trim(), slug: slug.trim().toLowerCase(), templateVersionId: template.versionId } }, {
      onSuccess: (store) => onDone(store.id),
      onError: () => setError('تعذر إنشاء المتجر. جرّب اسماً ورابطاً مختلفين.'),
    });
  };
  return <form className="builder-create-panel" onSubmit={submit}>
    <div className="builder-create-heading"><div className="builder-template-thumb"><LayoutTemplate size={20} /></div><div><span className="dash-kicker">القالب المختار</span><strong>{template.name}</strong><small>الإصدار {template.version} · {template.category}</small></div></div>
    {error && <div className="builder-form-error"><CircleHelp size={16} /> {error}</div>}
    <label className="dash-field"><span>اسم المتجر</span><input value={name} onChange={(event) => setName(event.target.value)} placeholder="مثال: دار الأناقة" required maxLength={150} data-testid="input-store-name" /></label>
    <label className="dash-field"><span>الرابط المختصر</span><div className="builder-slug-field"><b>/</b><input dir="ltr" value={slug} onChange={(event) => setSlug(event.target.value.replace(/[^a-z0-9-]/g, ''))} placeholder="dar-alanaqa" pattern="[a-z0-9]+(?:-[a-z0-9]+)*" required maxLength={100} data-testid="input-store-slug" /></div><small className="field-hint">أحرف إنجليزية صغيرة وأرقام وشرطة فقط.</small></label>
    <div className="builder-form-actions"><Button variant="ghost" type="button" onClick={onCancel} data-testid="button-cancel-store">إلغاء</Button><Button type="submit" disabled={create.isPending} data-testid="button-submit-store">{create.isPending ? <><LoaderCircle size={15} className="spin" /> جارٍ الإنشاء...</> : <><Check size={15} /> إنشاء المتجر</>}</Button></div>
  </form>;
}

export function NewStorePage() {
  const query = useListAvailableTemplates();
  const [, setLocation] = useLocation();
  const [selected, setSelected] = useState<AvailableTemplate | null>(null);
  const [preview, setPreview] = useState<AvailableTemplate | null>(null);
  const [category, setCategory] = useState('الكل');
  const categories = useMemo(() => ['الكل', ...Array.from(new Set((query.data ?? []).map((item) => item.category)))], [query.data]);
  const templates = (query.data ?? []).filter((item) => category === 'الكل' || item.category === category);
  return <><PageHead eyebrow="بداية آمنة" title="اختر قالب متجرك" description="كل القوالب هنا منشورة ومراجعة مسبقاً، لتبدأ من أساس موثوق دون مفاجآت." />
    <div className="builder-path"><Link href="/dashboard/stores">المتاجر</Link><ChevronLeft size={14} /><span>قالب جديد</span></div>
    {selected ? <div className="builder-create-layout"><div><span className="builder-section-label">تفاصيل المتجر</span><h2 className="builder-subtitle">خطوة واحدة قبل النشر</h2><p className="builder-muted">سمِّ متجرك واختر رابطه. يمكنك تغيير هذه البيانات لاحقاً من الإعدادات.</p><CreateStorePanel template={selected} onCancel={() => setSelected(null)} onDone={(id) => setLocation(`/dashboard/stores/${id}`)} /></div><div className="builder-selected-template"><span className="builder-section-label">القالب المختار</span><div className="builder-template-large"><div className="builder-visual-grid" /><LayoutTemplate size={38} /></div><h3>{selected.name}</h3><p>{selected.description || 'واجهة عربية مرتبة تساعد عملاءك على الوصول إلى المنتج والطلب بثقة.'}</p><button className="dash-button dash-button-soft" onClick={() => setPreview(selected)} data-testid="button-preview-selected-template"><Eye size={15} /> عرض القالب</button></div></div> : <><div className="builder-library-toolbar"><div><span className="builder-section-label">مكتبة القوالب المنشورة</span><strong>{templates.length} قوالب جاهزة</strong></div><div className="builder-category-tabs">{categories.map((item) => <button className={category === item ? 'is-active' : ''} key={item} onClick={() => setCategory(item)} data-testid={`button-category-${item}`}>{item}</button>)}</div></div><BuilderState loading={query.isLoading} error={query.isError} empty={!query.isLoading && !templates.length} retry={() => query.refetch()}><div className="builder-template-grid">{templates.map((template) => <article className="builder-template-card" key={template.versionId} data-testid={`card-template-${template.versionId}`}><div className="builder-template-art"><div className="builder-art-window"><i /><i /><i /></div><div className="builder-template-mark"><LayoutTemplate size={25} /></div><span className="builder-template-version">v{template.version}</span></div><div className="builder-template-body"><div className="builder-template-title"><div><h2>{template.name}</h2><span>{template.category}</span></div><span className="builder-published"><span /> منشور</span></div><p>{template.description || 'قالب جاهز لعرض منتجاتك بشكل واضح ومقنع.'}</p><div className="builder-template-actions"><button className="dash-button dash-button-ghost" onClick={() => setPreview(template)} data-testid={`button-preview-template-${template.versionId}`}><Eye size={14} /> معاينة</button><button className="dash-button dash-button-primary" onClick={() => setSelected(template)} data-testid={`button-use-template-${template.versionId}`}>استخدم القالب <ArrowRight size={14} /></button></div></div></article>)}</div></BuilderState></>}</>;
}

function StoreDetailHeader({ store }: { store: StoreDetail }) {
  return <div className="builder-detail-head"><div className="builder-detail-title"><Link href="/dashboard/stores" className="builder-back" data-testid="link-back-stores"><ChevronLeft size={15} /> المتاجر</Link><div className="builder-title-row"><div className="builder-store-icon"><StoreIcon size={21} /></div><div><div className="builder-title-with-status"><h1>{store.name}</h1><StatusPill value={store.status} /></div><span className="mono">/{store.slug}</span></div></div></div><div className="builder-detail-actions"><Link href={`/preview/store/${store.id}`} className="dash-button dash-button-soft" data-testid="link-preview-store"><Eye size={15} /> معاينة المتجر</Link><Link href={`/dashboard/stores/${store.id}/settings`} className="dash-button dash-button-ghost" data-testid="link-store-settings"><Settings size={15} /> الإعدادات</Link></div></div>;
}

function PageManager({ storeId, pages }: { storeId: number; pages: StorePage[] }) {
  const client = useQueryClient();
  const create = useCreateStorePage();
  const update = useUpdateStorePage();
  const remove = useDeleteStorePage();
  const [mode, setMode] = useState<'new' | StorePage | null>(null);
  const [form, setForm] = useState({ title: '', slug: '', status: 'draft' as 'draft' | 'published' | 'archived' });
  const open = (page: StorePage | 'new') => { setMode(page); setForm({ title: page === 'new' ? '' : page.title, slug: page === 'new' ? '' : page.slug, status: page === 'new' ? 'draft' : page.status }); };
  const close = () => setMode(null);
  const refresh = () => client.invalidateQueries({ queryKey: getListStorePagesQueryKey(storeId) });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const data = { title: form.title.trim(), slug: form.slug.trim().toLowerCase(), status: form.status };
    if (mode === 'new') create.mutate({ id: storeId, data: { title: data.title, slug: data.slug } }, { onSuccess: () => { refresh(); close(); } });
    else if (mode) update.mutate({ id: mode.id, data }, { onSuccess: () => { refresh(); close(); } });
  };
  return <section className="panel builder-pages-panel"><div className="panel-head"><div><h2>صفحات المتجر</h2><p>أنشئ صفحات أساسية وأدر حالتها دون تعقيد.</p></div><Button variant="soft" onClick={() => open('new')} data-testid="button-create-store-page"><Plus size={15} /> صفحة جديدة</Button></div><div className="builder-page-list">{pages.map((page) => <div className="builder-page-row" key={page.id} data-testid={`row-store-page-${page.id}`}><span className={`builder-page-icon ${page.isHome ? 'home' : ''}`}><FileText size={17} /></span><div className="builder-page-copy"><strong>{page.title}</strong><span className="mono">/{page.slug}</span></div><span className="builder-page-type">{page.isHome ? 'الرئيسية' : 'صفحة'}</span><StatusPill value={page.status} /><div className="row-actions"><Link className="dash-button dash-button-soft !px-2 !py-1.5 !text-[10px]" href={`/dashboard/pages/${page.id}/editor`} data-testid={`link-open-page-editor-${page.id}`}><LayoutTemplate size={13} /> تحرير</Link><button className="icon-button" onClick={() => open(page)} aria-label={`تعديل ${page.title}`} data-testid={`button-edit-page-${page.id}`}><Pencil size={14} /></button>{!page.isHome && <button className="icon-button danger" onClick={() => window.confirm('هل تريد حذف هذه الصفحة؟') && remove.mutate({ id: page.id }, { onSuccess: refresh })} aria-label={`حذف ${page.title}`} data-testid={`button-delete-page-${page.id}`}><Trash2 size={14} /></button>}</div></div>)}{!pages.length && <div className="builder-inline-empty"><FileText size={23} /><span>لم تتم إضافة صفحات بعد.</span></div>}</div>
    {mode && <div className="builder-inline-form"><div className="builder-inline-form-head"><strong>{mode === 'new' ? 'صفحة جديدة' : 'تعديل الصفحة'}</strong><button className="icon-button" onClick={close} aria-label="إغلاق"><X size={15} /></button></div><form className="dash-form" onSubmit={submit}><div className="field-row"><label className="dash-field"><span>اسم الصفحة</span><input value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} required data-testid="input-page-title" /></label><label className="dash-field"><span>الرابط</span><input dir="ltr" value={form.slug} onChange={(event) => setForm({ ...form, slug: event.target.value.replace(/[^a-z0-9-]/g, '') })} required data-testid="input-page-slug" /></label></div>{mode !== 'new' && <label className="dash-field"><span>الحالة</span><select value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value as typeof form.status })} data-testid="select-page-status"><option value="draft">مسودة</option><option value="published">منشور</option><option value="archived">مؤرشف</option></select></label>}<div className="modal-actions"><Button variant="ghost" type="button" onClick={close}>إلغاء</Button><Button type="submit" disabled={create.isPending || update.isPending}>{create.isPending || update.isPending ? 'جارٍ الحفظ...' : 'حفظ الصفحة'}</Button></div></form></div>}
  </section>;
}

function StoreOverview({ store }: { store: StoreDetail }) {
  const products = useListProducts();
  const orders = useListOrders();
  const productsCount = products.data?.filter((item) => item.storeId === store.id).length ?? store.productsCount;
  const ordersCount = orders.data?.filter((item) => item.source === store.slug || item.source === store.name).length ?? 0;
  return <div className="builder-overview-grid"><article className="builder-stat-card violet"><span className="builder-stat-icon"><Package size={18} /></span><div><small>منتجات المتجر</small><strong>{productsCount}</strong><Link href="/dashboard/products" data-testid="link-store-products">فتح الكتالوج <ArrowRight size={13} /></Link></div></article><article className="builder-stat-card teal"><span className="builder-stat-icon"><ShoppingBag size={18} /></span><div><small>طلبات المتجر</small><strong>{ordersCount}</strong><Link href="/dashboard/orders" data-testid="link-store-orders">عرض الطلبات <ArrowRight size={13} /></Link></div></article><article className="builder-stat-card amber"><span className="builder-stat-icon"><Palette size={18} /></span><div><small>نسخة القالب</small><strong>{store.templateVersion ? `v${store.templateVersion}` : '—'}</strong><span>{store.templateName ?? 'قالب غير محدد'}</span></div></article></div>;
}

export function StoreDetailPage() {
  const params = useParams<{ storeId: string }>();
  const storeId = Number(params.storeId);
  const store = useGetStore(storeId, { query: { queryKey: getGetStoreQueryKey(storeId) } });
  const pages = useListStorePages(storeId, { query: { queryKey: getListStorePagesQueryKey(storeId) } });
  if (store.isLoading) return <BuilderState loading>{null}</BuilderState>;
  if (store.isError || !store.data) return <BuilderState error retry={() => store.refetch}>{null}</BuilderState>;
  return <><StoreDetailHeader store={store.data} /><StorePublishingControls store={store.data} /><StoreOverview store={store.data} /><div className="builder-detail-grid"><PageManager storeId={storeId} pages={pages.data ?? []} /><aside className="builder-side-stack"><section className="panel builder-template-summary"><div className="panel-head"><div><span className="builder-section-label">الهوية المرئية</span><h2>{store.data.templateName ?? 'قالب المتجر'}</h2></div><Palette size={19} /></div><p>عدّل ألوان المتجر والمسافات والخطوط الآمنة دون لمس بنية القالب.</p><Link href={`/dashboard/stores/${storeId}/theme`} className="dash-button dash-button-soft" data-testid="link-store-theme"><Palette size={15} /> تخصيص المظهر</Link></section><section className="panel builder-safety-card"><ShieldCheck size={20} /><div><strong>متجرك محمي</strong><p>تغييرات القالب والبيانات تمر عبر إعدادات آمنة ومحددة.</p></div></section></aside></div></>;
}

export function StoreSettingsPage() {
  const params = useParams<{ storeId: string }>();
  const storeId = Number(params.storeId);
  const store = useGetStore(storeId, { query: { queryKey: getGetStoreQueryKey(storeId) } });
  const update = useUpdateStore();
  const client = useQueryClient();
  const [ready, setReady] = useState(false);
  const [form, setForm] = useState({ name: '', slug: '', status: 'draft' as 'draft' | 'published' | 'paused', metadataTitle: '', metadataDescription: '' });
  useEffect(() => { if (store.data && !ready) { const detail = store.data as StoreDetail & { metadataTitle?: string | null; metadataDescription?: string | null }; setForm({ name: detail.name, slug: detail.slug, status: detail.status === 'unpublished' ? 'draft' : detail.status, metadataTitle: detail.metadataTitle ?? '', metadataDescription: detail.metadataDescription ?? '' }); setReady(true); } }, [store.data, ready]);
  const submit = (event: FormEvent) => { event.preventDefault(); update.mutate({ id: storeId, data: { ...form, metadataTitle: form.metadataTitle || null, metadataDescription: form.metadataDescription || null } }, { onSuccess: () => { client.invalidateQueries({ queryKey: getGetStoreQueryKey(storeId) }); client.invalidateQueries({ queryKey: getListStoresQueryKey() }); } }); };
  return <><PageHead eyebrow="إدارة المتجر" title="إعدادات المتجر" description="حدّث بيانات المتجر الأساسية وحالة ظهوره وبياناته الوصفية." action={<Link href={`/dashboard/stores/${storeId}`} className="dash-button dash-button-ghost" data-testid="link-back-store"><ChevronLeft size={15} /> العودة للمتجر</Link>} /><BuilderState loading={store.isLoading} error={store.isError} retry={() => store.refetch()}><section className="panel builder-settings-panel"><div className="builder-settings-intro"><span className="builder-settings-icon"><Settings size={20} /></span><div><h2>بيانات المتجر</h2><p>هذه البيانات تظهر في لوحة الإدارة ورابط متجرك.</p></div></div><form className="dash-form builder-settings-form" onSubmit={submit}><div className="field-row"><label className="dash-field"><span>اسم المتجر</span><input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} required data-testid="input-settings-store-name" /></label><label className="dash-field"><span>الرابط المختصر</span><input dir="ltr" value={form.slug} onChange={(event) => setForm({ ...form, slug: event.target.value.replace(/[^a-z0-9-]/g, '') })} required data-testid="input-settings-store-slug" /></label></div><label className="dash-field"><span>الحالة</span><select value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value as typeof form.status })} data-testid="select-store-status"><option value="draft">مسودة</option><option value="published">منشور</option><option value="paused">متوقف</option></select></label><div className="builder-form-divider"><span>تحسين الظهور في محركات البحث</span></div><label className="dash-field"><span>عنوان الصفحة</span><input value={form.metadataTitle} onChange={(event) => setForm({ ...form, metadataTitle: event.target.value })} maxLength={200} placeholder={form.name || 'عنوان متجرك'} data-testid="input-metadata-title" /></label><label className="dash-field"><span>الوصف التعريفي</span><textarea value={form.metadataDescription} onChange={(event) => setForm({ ...form, metadataDescription: event.target.value })} maxLength={500} rows={4} placeholder="وصف مختصر يظهر عند مشاركة المتجر..." data-testid="input-metadata-description" /></label><div className="modal-actions"><Button type="submit" disabled={update.isPending} data-testid="button-save-store-settings">{update.isPending ? 'جارٍ الحفظ...' : <><Save size={15} /> حفظ التغييرات</>}</Button></div></form></section></BuilderState></>;
}

export function StoreThemePage() {
  const params = useParams<{ storeId: string }>();
  const storeId = Number(params.storeId);
  const theme = useGetStoreTheme(storeId, { query: { queryKey: getGetStoreThemeQueryKey(storeId) } });
  const update = useUpdateStoreTheme();
  const client = useQueryClient();
  const [form, setForm] = useState(mergeTheme(undefined));
  const [ready, setReady] = useState(false);
  useEffect(() => { if (theme.data && !ready) { setForm(mergeTheme(theme.data)); setReady(true); } }, [theme.data, ready]);
  const save = (event: FormEvent) => { event.preventDefault(); update.mutate({ id: storeId, data: { colors: Object.fromEntries(Object.entries(form.colors).filter(([, value]) => value)) as StoreTheme['colors'], typography: form.typography, radius: form.radius, spacing: form.spacing } }, { onSuccess: (next) => { setForm(mergeTheme(next)); client.invalidateQueries({ queryKey: getGetStoreThemeQueryKey(storeId) }); client.invalidateQueries({ queryKey: getGetStorePreviewQueryKey(storeId) }); client.invalidateQueries({ queryKey: getGetStoreQueryKey(storeId) }); } }); };
  return <><PageHead eyebrow="هوية المتجر" title="المظهر الآمن" description="عدّل رموز المظهر المسموحة فقط، مع بقاء بنية القالب ومحتواه محميين." action={<Link href={`/dashboard/stores/${storeId}`} className="dash-button dash-button-ghost" data-testid="link-back-theme-store"><ChevronLeft size={15} /> العودة للمتجر</Link>} /><BuilderState loading={theme.isLoading} error={theme.isError} retry={() => theme.refetch()}><div className="builder-theme-layout"><section className="panel builder-theme-panel"><div className="builder-settings-intro"><span className="builder-settings-icon"><Palette size={20} /></span><div><h2>رموز المظهر</h2><p>تغييرات محدودة وآمنة تحفظ تجربة القالب كما صممها فريقنا.</p></div></div><form className="dash-form" onSubmit={save}><div className="builder-color-grid">{(['primary', 'secondary', 'background', 'text'] as const).map((key) => <label className="builder-color-field" key={key}><span>{key === 'primary' ? 'اللون الأساسي' : key === 'secondary' ? 'اللون الثانوي' : key === 'background' ? 'الخلفية' : 'النص'}</span><div><input type="color" value={form.colors[key] || '#7659dc'} onChange={(event) => setForm({ ...form, colors: { ...form.colors, [key]: event.target.value } })} data-testid={`input-theme-color-${key}`} /><input dir="ltr" value={form.colors[key]} onChange={(event) => setForm({ ...form, colors: { ...form.colors, [key]: event.target.value } })} pattern="^#[0-9a-fA-F]{6}$" required={false} /></div></label>)}</div><div className="field-row"><label className="dash-field"><span>خط العناوين</span><select value={form.typography.heading} onChange={(event) => setForm({ ...form, typography: { ...form.typography, heading: event.target.value as typeof form.typography.heading } })}><option value="Tajawal">Tajawal</option><option value="Cairo">Cairo</option><option value="Arial">Arial</option><option value="sans-serif">Sans Serif</option></select></label><label className="dash-field"><span>المسافات</span><select value={form.spacing} onChange={(event) => setForm({ ...form, spacing: event.target.value as typeof form.spacing })}><option value="compact">مضغوطة</option><option value="comfortable">مريحة</option><option value="spacious">واسعة</option></select></label></div><label className="dash-field"><span>استدارة الزوايا</span><select value={form.radius} onChange={(event) => setForm({ ...form, radius: event.target.value as typeof form.radius })}><option value="none">بدون استدارة</option><option value="small">خفيفة</option><option value="medium">متوسطة</option><option value="large">كبيرة</option></select></label><div className="modal-actions"><Button type="submit" disabled={update.isPending} data-testid="button-save-theme">{update.isPending ? 'جارٍ الحفظ...' : <><Save size={15} /> حفظ المظهر</>}</Button></div></form></section><aside className="builder-theme-preview"><span className="builder-section-label">معاينة الرموز</span><div className="theme-swatch" style={{ background: form.colors.background || '#faf9ff', color: form.colors.text || '#202945' }}><div className="theme-swatch-bar" style={{ background: form.colors.primary || '#7659dc' }} /><strong style={{ color: form.colors.primary || '#7659dc' }}>واجهة متجرك</strong><h3>مظهر واضح يترك انطباعاً</h3><p>الألوان والمسافات التي اخترتها، على قالبك المنشور.</p><button type="button" style={{ background: form.colors.primary || '#7659dc' }}>اطلب الآن</button></div><div className="builder-safe-note"><ShieldCheck size={17} /><span>لا يسمح هذا المحرر بتغيير HTML أو JavaScript.</span></div></aside></div></BuilderState></>;
}

export function StorePreviewPage() {
  const params = useParams<{ storeId: string }>();
  const storeId = Number(params.storeId);
  const preview = useGetStorePreview(storeId, { query: { queryKey: getGetStorePreviewQueryKey(storeId) } });
  return <div className="store-preview-page" dir="rtl"><header className="store-preview-bar"><Link href={`/dashboard/stores/${storeId}`} className="store-preview-back" data-testid="link-preview-back"><ChevronLeft size={16} /> لوحة المتجر</Link><div><span>معاينة المتجر</span><strong>{preview.data?.store.name ?? 'جارٍ التحميل...'}</strong></div><span className="store-preview-safe"><ShieldCheck size={15} /> وضع آمن</span></header><BuilderState loading={preview.isLoading} error={preview.isError} retry={() => preview.refetch()}><div className="store-preview-canvas">{preview.data && <TemplateRenderer manifest={preview.data.manifest} assets={preview.data.assets} themeOverrides={preview.data.theme} />}</div></BuilderState></div>;
}

export function StoreBuilderApp() {
  return <DashboardShell><Switch><Route path="/dashboard/stores/new" component={NewStorePage} /><Route path="/dashboard/stores/:storeId/settings" component={StoreSettingsPage} /><Route path="/dashboard/stores/:storeId/theme" component={StoreThemePage} /><Route path="/dashboard/stores/:storeId" component={StoreDetailPage} /><Route path="/dashboard/stores" component={StoresBuilderPage} /></Switch></DashboardShell>;
}