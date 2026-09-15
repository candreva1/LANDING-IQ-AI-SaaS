import { useLocation, Route, Switch, Link } from 'wouter';
import { 
  useGetAdminAuthStatus,
  getGetAdminAuthStatusQueryKey,
  useListAdminTemplates,
  useCreateAdminTemplate,
  useRequestTemplateUploadUrl,
  useGetAdminTemplate,
  useUpdateAdminTemplate,
  useDeleteAdminTemplate,
  useCreateAdminTemplateVersion,
  useValidateAdminTemplateVersion,
  usePublishAdminTemplateVersion,
  useUnpublishAdminTemplateVersion,
  usePreviewAdminTemplateVersion,
  type AdminTemplate,
  type AdminTemplateDetail,
   type AdminTemplateVersion,
   type TemplateAsset,
   type StoreTheme,
   type PublicPixel,
   type Order
} from '@workspace/api-client-react';
import { useEffect, useState, useMemo, type FormEvent, type CSSProperties, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { templateManifestSchema } from '@workspace/template-system';
import {
  AdminAuditLogsPage,
  AdminCustomersPage,
  AdminCustomerDetailPage,
  AdminDashboardHome,
  AdminAiUsagePage,
  AdminPagesPage,
  AdminOrderDetailPage,
  AdminOrdersPage,
  AdminPageDetailPage,
  AdminProductDetailPage,
  AdminProductsPage,
  AdminSettingsPage,
  AdminStoreDetailPage,
  AdminStoresPage,
  AdminSubscriptionsPage,
  AdminUserDetailPage,
  AdminUsersPage,
  AdminWalletPage,
} from './adminDashboard';
import { 
  AlertTriangle,
  Archive,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  Boxes,
  Check,
  CheckCircle2,
  ChevronRight,
  CircleHelp,
  Copy,
  Eye,
  FileArchive,
  FileCode2,
  FileJson,
  FolderArchive,
  Globe,
  Home,
  LayoutTemplate,
  LogOut,
  MoreHorizontal,
  PackageSearch,
  Pencil,
  Play,
  Plus,
  RefreshCcw,
  Rocket,
  Search,
  Settings2,
  ShieldAlert,
  ShoppingCart,
  Star,
  Trash2,
  UserRound,
  Menu,
  UploadCloud,
  X,
  XCircle
} from 'lucide-react';


export function AdminApp() {
  const auth = useGetAdminAuthStatus({ query: { retry: false, queryKey: getGetAdminAuthStatusQueryKey() } });
  const [location] = useLocation();

  if (auth.isLoading) {
    return <div className="admin-screen loading">
      <div className="admin-spinner"></div>
      <p>جارٍ التحقق من الصلاحيات...</p>
    </div>;
  }

  if (auth.isError) {
    return <div className="admin-screen denied">
      <ShieldAlert size={48} className="text-danger mb-4" />
      <h1>صلاحيات غير كافية</h1>
      <p>هذه الصفحة مخصصة لمديري النظام فقط. حسابك الحالي لا يملك الصلاحيات اللازمة للوصول إلى إدارة القوالب.</p>
      <Link href="/dashboard" className="admin-btn mt-6">العودة للوحة التحكم</Link>
    </div>;
  }

  return <div className="admin-layout" dir="rtl">
    <aside className="admin-sidebar">
      <div className="admin-brand">
        <span className="admin-brand-mark">ϟ</span>
        <span className="admin-brand-text">LANDING <b>IQ</b> <em>ADMIN</em></span>
      </div>
      <nav className="admin-nav">
        <div className="admin-nav-group">
          <span>النظام</span>
          <Link href="/admin" className={location === '/admin' ? 'active' : ''}><Home size={16} /> نظرة عامة</Link>
          <Link href="/admin/users" className={location.startsWith('/admin/users') ? 'active' : ''}><UserRound size={16} /> المستخدمون</Link>
          <Link href="/admin/subscriptions" className={location.startsWith('/admin/subscriptions') ? 'active' : ''}><CheckCircle2 size={16} /> الاشتراكات والتجارب</Link>
          <Link href="/admin/wallet" className={location.startsWith('/admin/wallet') ? 'active' : ''}><ShoppingCart size={16} /> المحفظة والأرصدة</Link>
          <Link href="/admin/stores" className={location.startsWith('/admin/stores') ? 'active' : ''}><Boxes size={16} /> المتاجر</Link>
          <Link href="/admin/landing-pages" className={location.startsWith('/admin/landing-pages') ? 'active' : ''}><FileCode2 size={16} /> صفحات الهبوط</Link>
          <Link href="/admin/products" className={location.startsWith('/admin/products') ? 'active' : ''}><PackageSearch size={16} /> المنتجات</Link>
          <Link href="/admin/orders" className={location.startsWith('/admin/orders') ? 'active' : ''}><ShoppingCart size={16} /> الطلبات</Link>
          <Link href="/admin/customers" className={location.startsWith('/admin/customers') ? 'active' : ''}><UserRound size={16} /> العملاء</Link>
          <Link href="/admin/templates" className={location.startsWith('/admin/templates') ? 'active' : ''}><LayoutTemplate size={16} /> القوالب</Link>
          <Link href="/admin/ai-usage" className={location.startsWith('/admin/ai-usage') ? 'active' : ''}><BarChart3 size={16} /> استخدام AI</Link>
          <Link href="/admin/settings" className={location.startsWith('/admin/settings') ? 'active' : ''}><Settings2 size={16} /> إعدادات المنصة</Link>
          <Link href="/admin/audit-logs" className={location.startsWith('/admin/audit-logs') ? 'active' : ''}><ShieldAlert size={16} /> سجل التدقيق</Link>
        </div>
      </nav>
      <div className="admin-sidebar-footer">
        <Link href="/dashboard" className="admin-nav-link text-muted">
          <LogOut size={16} /> خروج من لوحة الإدارة
        </Link>
      </div>
    </aside>
    <main className="admin-main">
      <Switch>
        <Route path="/admin" component={AdminDashboardHome} />
        <Route path="/admin/users" component={AdminUsersPage} />
        <Route path="/admin/users/:id" component={({ params }: { params: { id: string } }) => <AdminUserDetailPage id={Number(params.id)} />} />
        <Route path="/admin/subscriptions" component={AdminSubscriptionsPage} />
        <Route path="/admin/wallet" component={AdminWalletPage} />
        <Route path="/admin/stores" component={AdminStoresPage} />
        <Route path="/admin/stores/:id" component={({ params }: { params: { id: string } }) => <AdminStoreDetailPage id={Number(params.id)} />} />
        <Route path="/admin/landing-pages" component={AdminPagesPage} />
        <Route path="/admin/landing-pages/:id" component={({ params }: { params: { id: string } }) => <AdminPageDetailPage id={Number(params.id)} />} />
        <Route path="/admin/products" component={AdminProductsPage} />
        <Route path="/admin/products/:id" component={({ params }: { params: { id: string } }) => <AdminProductDetailPage id={Number(params.id)} />} />
        <Route path="/admin/orders" component={AdminOrdersPage} />
        <Route path="/admin/orders/:id" component={({ params }: { params: { id: string } }) => <AdminOrderDetailPage id={Number(params.id)} />} />
        <Route path="/admin/customers" component={AdminCustomersPage} />
        <Route path="/admin/customers/:id" component={({ params }: { params: { id: string } }) => <AdminCustomerDetailPage id={Number(params.id)} />} />
        <Route path="/admin/ai-usage" component={AdminAiUsagePage} />
        <Route path="/admin/settings" component={AdminSettingsPage} />
        <Route path="/admin/audit-logs" component={AdminAuditLogsPage} />
        <Route path="/admin/templates" component={TemplatesList} />
        <Route path="/admin/templates/:id" component={TemplateDetailsWrapper} />
      </Switch>
    </main>
  </div>;
}

function TemplateDetailsWrapper({ params }: { params: { id: string } }) {
  return <TemplateDetails id={Number(params.id)} />;
}

function TemplatesList() {
  const query = useListAdminTemplates();
  const [, setLocation] = useLocation();
  const [search, setSearch] = useState('');
  const [uploadModal, setUploadModal] = useState(false);

  const items = useMemo(() => {
    return (query.data || []).filter(t => 
      t.name.toLowerCase().includes(search.toLowerCase()) || 
      t.slug.toLowerCase().includes(search.toLowerCase())
    );
  }, [query.data, search]);

  return <div className="admin-page">
    <div className="admin-page-head">
      <div>
        <h1>مكتبة القوالب</h1>
        <p>إدارة قوالب المتاجر وصفحات الهبوط للمنصة.</p>
      </div>
      <button className="admin-btn primary" onClick={() => setUploadModal(true)}>
        <UploadCloud size={16} /> رفع قالب جديد
      </button>
    </div>

    <div className="admin-card">
      <div className="admin-toolbar">
        <div className="admin-search">
          <Search size={16} />
          <input 
            value={search} 
            onChange={(e) => setSearch(e.target.value)} 
            placeholder="ابحث باسم القالب أو الرابط..." 
          />
        </div>
        <div className="admin-toolbar-stats">
          {items.length} قوالب
        </div>
      </div>

      {query.isLoading ? (
        <div className="admin-loading-state">
          <div className="admin-spinner" />
        </div>
      ) : query.isError ? (
        <div className="admin-error-state">
          <AlertTriangle size={24} />
          <span>خطأ في تحميل القوالب</span>
          <button onClick={() => query.refetch()} className="admin-btn sm">إعادة المحاولة</button>
        </div>
      ) : items.length === 0 ? (
        <div className="admin-empty-state">
          <FolderArchive size={48} />
          <h3>لا توجد قوالب</h3>
          <p>لم يتم العثور على أي قوالب مطابقة. قم برفع أول قالب للمنصة.</p>
        </div>
      ) : (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>القالب</th>
                <th>الرابط (Slug)</th>
                <th>التصنيف</th>
                <th>الإصدارات</th>
                <th>الحالة</th>
                <th>تاريخ الإضافة</th>
                <th>إجراءات</th>
              </tr>
            </thead>
            <tbody>
              {items.map(t => (
                <tr key={t.id}>
                  <td>
                    <div className="admin-td-primary">
                      <div className="admin-td-icon"><LayoutTemplate size={16} /></div>
                      <div>
                        <strong>{t.name}</strong>
                        {t.description && <small className="truncate-text">{t.description}</small>}
                      </div>
                    </div>
                  </td>
                  <td className="ltr-text text-right font-mono">{t.slug}</td>
                  <td><span className="admin-badge gray">{t.category}</span></td>
                  <td>{t.versionsCount} {t.latestVersion ? `(الأحدث v${t.latestVersion})` : ''}</td>
                  <td><StatusBadge status={t.status} /></td>
                  <td>{new Date(t.createdAt).toLocaleDateString('ar-DZ')}</td>
                  <td>
                    <Link href={`/admin/templates/${t.id}`} className="admin-btn icon" title="عرض التفاصيل">
                      <ChevronRight size={16} />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>

    {uploadModal && (
      <UploadModal 
        onClose={() => setUploadModal(false)} 
        onSuccess={(template) => {
          query.refetch();
          setLocation(`/admin/templates/${template.id}`);
        }} 
      />
    )}
  </div>;
}

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, { label: string, color: string }> = {
    'draft': { label: 'مسودة', color: 'gray' },
    'published': { label: 'منشور', color: 'green' },
    'archived': { label: 'مؤرشف', color: 'orange' },
  };
  const s = map[status] || { label: status, color: 'gray' };
  return <span className={`admin-badge ${s.color}`}>{s.label}</span>;
}

function UploadModal({ onClose, onSuccess }: { onClose: () => void, onSuccess: (t: AdminTemplate) => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [step, setStep] = useState(1);
  
  const requestUrl = useRequestTemplateUploadUrl();
  const createTemplate = useCreateAdminTemplate();

  const handleUpload = async () => {
    if (!file) return;
    setUploading(true);
    setError(null);

    try {
      setStep(1);
      const ct = file.type === 'application/x-zip-compressed' ? 'application/x-zip-compressed' : 'application/zip';
      // 1. Request URL
      const urlRes = await requestUrl.mutateAsync({
        data: {
          name: file.name,
          size: file.size,
          contentType: ct
        }
      });

      setStep(2);
      // 2. Upload to S3/Storage
      const res = await fetch(urlRes.uploadURL, {
        method: 'PUT',
        body: file,
        headers: {
          'Content-Type': ct
        }
      });
      
      if (!res.ok) throw new Error('فشل في رفع الملف. تأكد من جودة الاتصال.');

      setStep(3);
      // 3. Create Admin Template
      const template = await createTemplate.mutateAsync({
        data: { objectPath: urlRes.objectPath }
      });

      onSuccess(template);
    } catch (e: any) {
      setError(e.message || 'حدث خطأ غير متوقع');
      setUploading(false);
    }
  };

  return <div className="admin-modal-overlay">
    <div className="admin-modal">
      <div className="admin-modal-header">
        <h3>رفع قالب جديد</h3>
        <button className="admin-btn icon" onClick={onClose}><X size={18} /></button>
      </div>
      <div className="admin-modal-body">
        {error && <div className="admin-alert error"><AlertTriangle size={16} /> {error}</div>}
        
        <div className="admin-upload-zone" onClick={() => document.getElementById('template-upload')?.click()}>
          <input 
            type="file" 
            id="template-upload" 
            accept=".zip,application/zip,application/x-zip-compressed" 
            hidden 
            onChange={(e) => setFile(e.target.files?.[0] || null)}
          />
          <FileArchive size={40} className="mb-3 text-primary" />
          {file ? (
            <div className="admin-upload-file-info">
              <strong>{file.name}</strong>
              <span>{(file.size / 1024 / 1024).toFixed(2)} MB</span>
            </div>
          ) : (
            <>
              <strong>اضغط لاختيار ملف (ZIP)</strong>
              <span>أو قم بسحب وإسقاط الملف هنا</span>
            </>
          )}
        </div>

        <div className="admin-modal-actions mt-6">
          <button className="admin-btn" onClick={onClose} disabled={uploading}>إلغاء</button>
          <button className="admin-btn primary" onClick={handleUpload} disabled={!file || uploading}>
            {uploading ? (
              <>
                <div className="admin-spinner sm" />
                {step === 1 ? 'جاري التحضير...' : step === 2 ? 'جاري الرفع...' : 'جاري المعالجة...'}
              </>
            ) : (
              'رفع القالب'
            )}
          </button>
        </div>
      </div>
    </div>
  </div>;
}

function TemplateDetails({ id }: { id: number }) {
  const query = useGetAdminTemplate(id);
  const update = useUpdateAdminTemplate();
  const remove = useDeleteAdminTemplate();
  const queryClient = useQueryClient();
  const [, setLocation] = useLocation();

  const [editMode, setEditMode] = useState(false);
  const [formData, setFormData] = useState<any>({});
  
  if (query.isLoading) return <div className="admin-screen loading"><div className="admin-spinner"/></div>;
  if (query.isError || !query.data) return <div className="admin-screen error">خطأ في تحميل القالب</div>;

  const t = query.data;

  const handleUpdate = async (e: FormEvent) => {
    e.preventDefault();
    await update.mutateAsync({ id, data: formData });
    query.refetch();
    setEditMode(false);
  };

  const handleDelete = async () => {
    if (confirm('هل أنت متأكد من حذف هذا القالب نهائياً؟ لا يمكن التراجع عن هذا الإجراء.')) {
      await remove.mutateAsync({ id });
      queryClient.invalidateQueries({ queryKey: ['/api/admin/templates'] });
      setLocation('/admin/templates');
    }
  };

  return <div className="admin-page">
    <div className="admin-breadcrumb">
      <Link href="/admin/templates">القوالب</Link>
      <ChevronRight size={14} />
      <span>{t.name}</span>
    </div>

    <div className="admin-page-head">
      <div>
        <div className="flex items-center gap-3">
          <h1>{t.name}</h1>
          <StatusBadge status={t.status} />
        </div>
        <p className="font-mono mt-1 text-muted">/{t.slug}</p>
      </div>
      <div className="flex gap-2">
        <button className="admin-btn" onClick={() => { setFormData({ name: t.name, category: t.category, description: t.description, status: t.status }); setEditMode(true); }}>
          <Pencil size={16} /> تعديل البيانات
        </button>
      </div>
    </div>

    <div className="admin-details-grid">
      <div className="admin-main-col">
        <div className="admin-card mb-6">
          <div className="admin-card-header">
            <h3>إصدارات القالب</h3>
            <UploadNewVersion id={id} onUploaded={() => query.refetch()} />
          </div>
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>الإصدار</th>
                  <th>مخطط البيانات (Schema)</th>
                  <th>الحالة</th>
                  <th>تاريخ الإضافة</th>
                  <th>الإجراءات</th>
                </tr>
              </thead>
              <tbody>
                {t.versions.map(v => (
                  <tr key={v.id}>
                    <td><strong>v{v.version}</strong></td>
                    <td className="font-mono text-sm">{v.schemaVersion}</td>
                    <td><StatusBadge status={v.status} /></td>
                    <td>{new Date(v.createdAt).toLocaleDateString('ar-DZ')}</td>
                    <td>
                      <VersionActions templateId={id} version={v} onUpdated={() => query.refetch()} />
                    </td>
                  </tr>
                ))}
                {t.versions.length === 0 && (
                  <tr>
                    <td colSpan={5} className="text-center text-muted py-6">لا توجد إصدارات مسجلة</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div className="admin-side-col">
        <div className="admin-card mb-6">
          <h3>معلومات القالب</h3>
          <div className="admin-info-list mt-4">
            <div className="admin-info-item">
              <span>التصنيف</span>
              <strong>{t.category}</strong>
            </div>
            <div className="admin-info-item">
              <span>تاريخ الإنشاء</span>
              <strong>{new Date(t.createdAt).toLocaleDateString('ar-DZ')}</strong>
            </div>
            <div className="admin-info-item">
              <span>آخر تحديث</span>
              <strong>{new Date(t.updatedAt).toLocaleDateString('ar-DZ')}</strong>
            </div>
            <div className="admin-info-item vertical">
              <span>الوصف</span>
              <p>{t.description || 'لا يوجد وصف'}</p>
            </div>
          </div>
        </div>

        {t.status === 'archived' && (
          <div className="admin-card danger-zone">
            <h3>منطقة الخطر</h3>
            <p>يمكن حذف القالب نهائياً لأنه مؤرشف.</p>
            <button className="admin-btn danger w-full mt-3" onClick={handleDelete}>
              <Trash2 size={16} /> حذف القالب نهائياً
            </button>
          </div>
        )}
      </div>
    </div>

    {editMode && (
      <div className="admin-modal-overlay">
        <div className="admin-modal">
          <div className="admin-modal-header">
            <h3>تعديل بيانات القالب</h3>
            <button className="admin-btn icon" onClick={() => setEditMode(false)}><X size={18} /></button>
          </div>
          <form className="admin-modal-body" onSubmit={handleUpdate}>
            <div className="admin-form-group">
              <label>الاسم</label>
              <input type="text" value={formData.name || ''} onChange={e => setFormData({...formData, name: e.target.value})} required />
            </div>
            <div className="admin-form-group">
              <label>التصنيف</label>
              <input type="text" value={formData.category || ''} onChange={e => setFormData({...formData, category: e.target.value})} required />
            </div>
            <div className="admin-form-group">
              <label>الوصف</label>
              <textarea value={formData.description || ''} onChange={e => setFormData({...formData, description: e.target.value})} rows={3}></textarea>
            </div>
            <div className="admin-form-group">
              <label>الحالة</label>
              <select value={formData.status || 'draft'} onChange={e => setFormData({...formData, status: e.target.value})}>
                <option value="draft">مسودة</option>
                <option value="archived">مؤرشف</option>
              </select>
            </div>
            <div className="admin-modal-actions mt-6">
              <button type="button" className="admin-btn" onClick={() => setEditMode(false)}>إلغاء</button>
              <button type="submit" className="admin-btn primary" disabled={update.isPending}>حفظ التغييرات</button>
            </div>
          </form>
        </div>
      </div>
    )}
  </div>;
}

function UploadNewVersion({ id, onUploaded }: { id: number, onUploaded: () => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  
  const requestUrl = useRequestTemplateUploadUrl();
  const createVersion = useCreateAdminTemplateVersion();

  const handleUpload = async () => {
    if (!file) return;
    setUploading(true);
    try {
      const ct = file.type === 'application/x-zip-compressed' ? 'application/x-zip-compressed' : 'application/zip';
      const urlRes = await requestUrl.mutateAsync({
        data: {
          name: file.name,
          size: file.size,
          contentType: ct
        }
      });

      const res = await fetch(urlRes.uploadURL, {
        method: 'PUT',
        body: file,
        headers: { 'Content-Type': ct }
      });
      
      if (!res.ok) throw new Error('فشل الرفع');

      await createVersion.mutateAsync({
        id,
        data: { objectPath: urlRes.objectPath }
      });

      onUploaded();
      setFile(null);
    } catch (e: any) {
      alert(e.message || 'خطأ في الرفع');
    } finally {
      setUploading(false);
    }
  };

  return <div className="flex gap-2">
    <input type="file" id={`v-upload-${id}`} hidden accept=".zip" onChange={e => setFile(e.target.files?.[0] || null)} />
    {!file ? (
      <button className="admin-btn sm" onClick={() => document.getElementById(`v-upload-${id}`)?.click()}>
        <Plus size={14} /> إصدار جديد (ZIP)
      </button>
    ) : (
      <div className="flex items-center gap-2">
        <span className="text-sm font-mono truncate max-w-[100px]">{file.name}</span>
        <button className="admin-btn sm primary" onClick={handleUpload} disabled={uploading}>
          {uploading ? 'جاري الرفع...' : 'تأكيد'}
        </button>
        <button className="admin-btn sm icon" onClick={() => setFile(null)} disabled={uploading}><X size={14}/></button>
      </div>
    )}
  </div>;
}

function VersionActions({ templateId, version, onUpdated }: { templateId: number, version: AdminTemplateVersion, onUpdated: () => void }) {
  const validate = useValidateAdminTemplateVersion();
  const publish = usePublishAdminTemplateVersion();
  const unpublish = useUnpublishAdminTemplateVersion();
  const [previewOpen, setPreviewOpen] = useState(false);

  const doValidate = async () => {
    try {
      const res = await validate.mutateAsync({ id: version.id });
      if (res.valid) {
        alert('القالب صالح وصحيح.');
      } else {
        alert('أخطاء في القالب:\n' + res.errors.join('\n'));
      }
    } catch (e) {
      alert('فشل الفحص');
    }
  };

  const doPublish = async () => {
    if (confirm('تأكيد نشر هذا الإصدار؟')) {
      await publish.mutateAsync({ id: version.id });
      onUpdated();
    }
  };

  const doUnpublish = async () => {
    if (confirm('تأكيد إلغاء نشر هذا الإصدار؟')) {
      await unpublish.mutateAsync({ id: version.id });
      onUpdated();
    }
  };

  return <div className="flex gap-2">
    <button className="admin-btn icon" title="معاينة" onClick={() => setPreviewOpen(true)}>
      <Eye size={15} />
    </button>
    <button className="admin-btn icon" title="فحص المخطط" onClick={doValidate} disabled={validate.isPending}>
      <CheckCircle2 size={15} />
    </button>
    {version.status === 'draft' && (
      <button className="admin-btn icon text-green" title="نشر" onClick={doPublish} disabled={publish.isPending}>
        <Globe size={15} />
      </button>
    )}
    {version.status === 'published' && (
      <button className="admin-btn icon text-orange" title="إلغاء النشر" onClick={doUnpublish} disabled={unpublish.isPending}>
        <Archive size={15} />
      </button>
    )}

    {previewOpen && (
      <PreviewModal templateId={templateId} versionId={version.id} onClose={() => setPreviewOpen(false)} />
    )}
  </div>;
}

function PreviewModal({ templateId, versionId, onClose }: { templateId: number, versionId: number, onClose: () => void }) {
  const query = usePreviewAdminTemplateVersion(versionId);

  return <div className="admin-modal-overlay fullscreen">
    <div className="admin-modal fullscreen-modal">
      <div className="admin-modal-header">
        <h3>معاينة القالب (v{versionId})</h3>
        <button className="admin-btn icon" onClick={onClose}><X size={18} /></button>
      </div>
      <div className="admin-modal-body p-0 overflow-y-auto bg-gray-50 h-full">
        {query.isLoading ? (
          <div className="admin-loading-state h-full"><div className="admin-spinner" /></div>
        ) : query.isError || !query.data ? (
          <div className="admin-error-state h-full"><AlertTriangle size={24}/> خطأ في التحميل</div>
        ) : (
          <div className="preview-canvas">
            <TemplateRenderer manifest={query.data.manifest as any} assets={query.data.assets} />
          </div>
        )}
      </div>
    </div>
  </div>;
}

// ----- TEMPLATE RENDERER -----

function sectionAnchor(section: any): string | undefined {
  if (section.type === 'hero') return 'home';
  if (section.type === 'product') return 'products';
  if (section.type === 'features' && (section.props?.variant === 'categories' || section.id.includes('categor'))) return 'categories';
  if (section.type === 'features' && (section.props?.variant === 'brands' || section.id.includes('brand'))) return 'brands';
  return section.id;
}

function productCopy(data: any) {
  const label = typeof data.priceLabel === 'string' ? data.priceLabel : '';
  const oldPriceMatch = label.match(/(?:—|-)\s*(?:بدلاً|بدلا)\s+من\s+(.+)$/i);
  const description = typeof data.description === 'string' ? data.description : '';
  const ratingMatch = description.match(/([0-5](?:\.\d)?)\s*من\s*5/);
  return {
    price: oldPriceMatch?.index !== undefined ? label.slice(0, oldPriceMatch.index).trim() : label,
    oldPrice: data.oldPriceLabel || oldPriceMatch?.[1],
    rating: typeof data.rating === 'number' ? data.rating : ratingMatch ? Number(ratingMatch[1]) : undefined,
    description: description.replace(/\s*[•·]\s*[0-5](?:\.\d+)?\s*من\s*5\s*$/, '').trim(),
  };
}

function ActionLink({ label, href, className = 't-btn' }: { label?: string; href?: string; className?: string }) {
  if (!label) return null;
  return href ? <a href={href} className={className}>{label}</a> : <button type="button" className={className}>{label}</button>;
}

function TikTokPixel({ pixel, publicMode }: { pixel?: PublicPixel | null; publicMode: boolean }) {
  useEffect(() => {
    if (!publicMode || !pixel?.enabled || !pixel.pixelId) return;
    const win = window as typeof window & {
      ttq?: {
        push: (...args: unknown[]) => number;
        load: (id: string) => void;
        page: () => void;
        track: (event: string, data?: Record<string, unknown>) => void;
      };
    };
    const existingScript = document.querySelector<HTMLScriptElement>('script[data-tiktok-pixel="true"]');
    if (!win.ttq) {
      const queue = [] as unknown as {
        push: (...args: unknown[]) => number;
        load: (id: string) => void;
        page: () => void;
        track: (event: string, data?: Record<string, unknown>) => void;
      };
      queue.push = Array.prototype.push.bind(queue) as unknown as (...args: unknown[]) => number;
      win.ttq = {
        push: queue.push,
        load: (id) => { queue.push(['load', id]); },
        page: () => { queue.push(['page']); },
        track: (event, data) => { queue.push(['track', event, data]); },
      };
    }
    win.ttq.load(pixel.pixelId);
    win.ttq.page();
    if (!existingScript) {
      const script = document.createElement('script');
      script.async = true;
      script.src = `https://analytics.tiktok.com/i18n/pixel/events.js?sdkid=${encodeURIComponent(pixel.pixelId)}&lib=ttq`;
      script.dataset.tiktokPixel = 'true';
      document.head.appendChild(script);
    }
    return () => {
      document.querySelector<HTMLScriptElement>('script[data-tiktok-pixel="true"]')?.remove();
      delete win.ttq;
    };
  }, [pixel, publicMode]);
  return null;
}

export function trackTikTokCompletePayment(pixel: PublicPixel | null | undefined, order: Pick<Order, 'id' | 'total' | 'currency' | 'productId' | 'quantity'>) {
  if (!pixel?.enabled || !pixel.pixelId || typeof window === 'undefined') return;
  const key = `tiktok-complete-payment:${pixel.pixelId}:${order.id}`;
  if (window.sessionStorage.getItem(key)) return;
  const win = window as typeof window & {
    ttq?: { track: (event: string, data?: Record<string, unknown>) => void };
  };
  win.ttq?.track('CompletePayment', {
    value: order.total,
    currency: order.currency,
    content_id: order.productId ? String(order.productId) : undefined,
    quantity: order.quantity,
    payment_method: 'cash_on_delivery',
  });
  window.sessionStorage.setItem(key, '1');
}

export function TemplateRenderer({ manifest, assets, themeOverrides, publicMode = false, pageId, pixel }: { manifest: unknown, assets: TemplateAsset[], themeOverrides?: StoreTheme; publicMode?: boolean; pageId?: number; pixel?: PublicPixel | null }) {
  const parsed = templateManifestSchema.safeParse(manifest);
  if (!parsed.success) return <div className="p-8 text-center text-gray-500">بيانات القالب غير صالحة للمعاينة.</div>;
  const validatedManifest = parsed.data;

  const resolveAsset = (url: string) => {
    if (!url) return '';
    if (url.startsWith('media://')) {
      const mediaId = url.slice('media://'.length);
      return `${publicMode ? '/api/public/media' : '/api/media'}/${mediaId}`;
    }
    if (url.startsWith('asset://')) {
      const fileName = url.replace('asset://', '');
      const asset = assets.find(a => a.path === fileName);
      return asset?.url ?? '';
    }
    return url;
  };

  const theme = {
    ...validatedManifest.theme,
    colors: { ...validatedManifest.theme.colors, ...themeOverrides?.colors },
    typography: { ...validatedManifest.theme.typography, ...themeOverrides?.typography },
  };
  const radius = themeOverrides?.radius ?? validatedManifest.theme.radius;
  const spacing = themeOverrides?.spacing ?? 'comfortable';
  const rootStyle = {
    '--t-primary': theme.colors?.primary || '#3b82f6',
    '--t-secondary': theme.colors?.secondary || '#1e40af',
    '--t-background': theme.colors?.background || '#ffffff',
    '--t-surface': theme.colors?.surface || '#ffffff',
    '--t-muted': theme.colors?.muted || '#f3f4f6',
    '--t-border': theme.colors?.border || '#e5e7eb',
    '--t-text': theme.colors?.text || '#111827',
    '--t-heading-font': theme.typography.heading,
    '--t-section-space': spacing === 'compact' ? '56px' : spacing === 'spacious' ? '104px' : '80px',
    '--t-card-radius': radius === 'none' ? '0px' : radius === 'small' ? '6px' : radius === 'large' ? '20px' : '12px',
    '--t-control-radius': radius === 'none' ? '0px' : radius === 'small' ? '4px' : radius === 'large' ? '12px' : '8px',
    'fontFamily': theme.typography.body
  } as CSSProperties;

  const sections = validatedManifest.sections.filter((sec) => sec.enabled);
  const isCommerce = sections.some((section) => section.type === 'product');
  const renderedSections: ReactNode[] = [];
  for (let index = 0; index < sections.length; index += 1) {
    const section = sections[index];
    if (section.type === 'product') {
      const products = [section];
      while (sections[index + 1]?.type === 'product') products.push(sections[++index] as typeof section);
      renderedSections.push(<TProductGrid key={section.id} sections={products} resolve={resolveAsset} />);
      continue;
    }
    const data = section.props;
    const id = sectionAnchor(section);
    switch (section.type) {
      case 'navigation': renderedSections.push(<TNavigation key={section.id} id={id} data={data} isCommerce={isCommerce} />); break;
      case 'hero': renderedSections.push(<THero key={section.id} id={id} data={data} resolve={resolveAsset} />); break;
      case 'benefits': renderedSections.push(<TBenefits key={section.id} id={id} data={data} resolve={resolveAsset} />); break;
      case 'features': renderedSections.push(<TFeatures key={section.id} id={id} sectionId={section.id} data={data} resolve={resolveAsset} />); break;
      case 'gallery': renderedSections.push(<TGallery key={section.id} id={id} data={data} resolve={resolveAsset} />); break;
      case 'testimonials': renderedSections.push(<TTestimonials key={section.id} id={id} data={data} />); break;
      case 'faq': renderedSections.push(<TFAQ key={section.id} id={id} data={data} />); break;
      case 'cta': renderedSections.push(<TCTA key={section.id} id={id} data={data} />); break;
       case 'order-form': renderedSections.push(<TOrderForm key={section.id} id={id} data={data} publicMode={publicMode} pageId={pageId} pixel={pixel} />); break;
      case 'footer': renderedSections.push(<TFooter key={section.id} id={id} data={data} />); break;
      default: break;
    }
  }
  return <div className="t-renderer-root" style={rootStyle} dir="rtl">
    {publicMode && <TikTokPixel pixel={pixel} publicMode={publicMode} />}
    {renderedSections}
  </div>;
}

const TNavigation = ({ id, data, isCommerce }: any) => {
  const showSearch = data.showSearch ?? isCommerce;
  const showAccount = data.showAccount ?? isCommerce;
  const showCart = data.showCart ?? isCommerce;
  return <header className="t-nav" id={id}>
    {data.announcement && <div className="t-announcement">{data.announcement}</div>}
    <div className="t-container t-nav-main">
      <div className="t-logo-text">{data.logo || 'المتجر'}</div>
      <div className="t-nav-tools">
        {showSearch && <label className="t-search"><Search size={16} /><input readOnly placeholder={data.searchPlaceholder || 'ابحث عن منتج...'} aria-label="البحث عن منتج" /></label>}
        <nav className="t-nav-links">
          {(data.links || []).map((l:any, i:number) => <a key={i} href={l.href}>{l.label}</a>)}
        </nav>
        <div className="t-nav-actions">
          {showAccount && <button type="button" className="t-nav-icon" aria-label="الحساب"><UserRound size={18} /></button>}
          {showCart && <button type="button" className="t-nav-icon" aria-label="السلة"><ShoppingCart size={18} /><span className="t-cart-count">0</span></button>}
          <button type="button" className="t-nav-icon t-mobile-menu" aria-label="القائمة"><Menu size={20} /></button>
        </div>
      </div>
    </div>
  </header>;
};

const THero = ({ id, data, resolve }: any) => (
  <section className="t-hero" id={id}>
    <div className="t-container t-hero-content">
      {data.eyebrow && <span>{data.eyebrow}</span>}
      <h1>{data.title}</h1>
      <p>{data.subtitle}</p>
      <ActionLink label={data.ctaLabel} href={data.ctaHref} />
    </div>
    {data.image && resolve(data.image) && <div className="t-hero-img"><img src={resolve(data.image)} alt="Hero" /></div>}
  </section>
);

const TProductGrid = ({ sections, resolve }: any) => (
  <section className="t-section t-products" id="products">
    <div className="t-container">
      <div className="t-section-heading-row">
        <h2 className="t-section-title">منتجات مميزة</h2>
        <a href="#products" className="t-section-link">عرض الكل</a>
      </div>
      <div className="t-product-cards">
        {sections.map((section: any) => {
          const data = section.props;
          const copy = productCopy(data);
          return <article className="t-product-card" key={section.id}>
            <div className="t-product-card-media">
              {data.badge && <span className="t-product-badge">{data.badge}</span>}
              {data.image && resolve(data.image) && <img src={resolve(data.image)} alt={data.imageAlt || data.title || 'Product'} className="t-product-main-img" />}
            </div>
            <div className="t-product-card-body">
              {data.categoryLabel && <span className="t-product-category">{data.categoryLabel}</span>}
              <h3>{data.title}</h3>
              {copy.rating !== undefined && <div className="t-product-rating" aria-label={`${copy.rating} من 5`}>
                <span>{copy.rating.toFixed(1)}</span>
                <span className="t-stars-inline">{[0, 1, 2, 3, 4].map((star) => <Star key={star} size={14} fill={star + 1 <= Math.round(copy.rating) ? 'currentColor' : 'none'} />)}</span>
              </div>}
              <p>{copy.description}</p>
              <div className="t-product-price"><span className="t-price">{copy.price}</span>{copy.oldPrice && <span className="t-price-old">{copy.oldPrice}</span>}</div>
              {data.stockLabel && <span className="t-product-stock">{data.stockLabel}</span>}
              <ActionLink label={data.buttonLabel || 'اطلب الآن'} className="t-btn t-product-action" />
            </div>
          </article>;
        })}
      </div>
    </div>
  </section>
);

const TBenefits = ({ id, data, resolve }: any) => (
  <section className="t-section t-benefits bg-gray-50" id={id}>
    <div className="t-container">
      <h2 className="t-section-title">{data.title}</h2>
      <div className="t-grid t-grid-3">
        {(data.items || []).map((b:any, i:number) => (
          <div key={i} className="t-benefit-card">
            {b.image && resolve(b.image) && <img src={resolve(b.image)} alt="" className="t-item-image" />}
            <h3>{b.title}</h3>
            <p>{b.description}</p>
          </div>
        ))}
      </div>
    </div>
  </section>
);

const TFeatures = ({ id, sectionId, data, resolve }: any) => {
  const variant = data.variant || (sectionId.includes('categor') ? 'categories' : sectionId.includes('brand') ? 'brands' : 'default');
  return <section className={`t-section t-features t-features-${variant}`} id={id}>
    <div className="t-container">
      <h2 className="t-section-title">{data.title}</h2>
      <div className="t-grid t-grid-2">
        {(data.items || []).map((f:any, i:number) => (
          <div key={i} className="t-feature-row">
            {f.image && resolve(f.image) && <img src={resolve(f.image)} alt="" className="t-feature-img" />}
            <div className="t-feature-content">
              <h3>{f.title}</h3>
              <p>{f.description}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  </section>;
};

const TGallery = ({ id, data, resolve }: any) => (
  <section className="t-section t-gallery" id={id}>
    <div className="t-container">
      <h2 className="t-section-title">{data.title}</h2>
      <div className="t-grid t-grid-auto">
        {(data.images || []).map((img:string, i:number) => {
          const src = resolve(img);
          return src ? <img key={i} src={src} alt="Gallery" className="t-gallery-img" /> : null;
        })}
      </div>
    </div>
  </section>
);

const TTestimonials = ({ id, data }: any) => (
  <section className="t-section t-testimonials bg-gray-50" id={id}>
    <div className="t-container">
      <h2 className="t-section-title">{data.title}</h2>
      <div className="t-grid t-grid-3">
        {(data.items || []).map((t:any, i:number) => (
          <div key={i} className="t-testim-card">
            <div className="t-stars">
              <Star size={16} fill="currentColor" />
              <Star size={16} fill="currentColor" />
              <Star size={16} fill="currentColor" />
              <Star size={16} fill="currentColor" />
              <Star size={16} fill="currentColor" />
            </div>
            <p>"{t.quote}"</p>
            <div className="t-testim-author">
              <strong>{t.name}</strong>
            </div>
          </div>
        ))}
      </div>
    </div>
  </section>
);

const TFAQ = ({ id, data }: any) => (
  <section className="t-section t-faq" id={id}>
    <div className="t-container max-w-2xl">
      <h2 className="t-section-title">{data.title}</h2>
      <div className="t-faq-list">
        {(data.items || []).map((q:any, i:number) => (
          <details key={i} className="t-faq-item">
            <summary>{q.question}</summary>
            <p>{q.answer}</p>
          </details>
        ))}
      </div>
    </div>
  </section>
);

const TCTA = ({ id, data }: any) => (
  <section className="t-section t-cta" id={id}>
    <div className="t-container text-center">
      <h2>{data.title}</h2>
      <p>{data.subtitle}</p>
      <ActionLink label={data.buttonLabel} href={data.buttonHref} className="t-btn mt-6" />
    </div>
  </section>
);

const TOrderForm = ({ id, data, publicMode, pageId, pixel }: any) => {
  const [form, setForm] = useState({ customerName: '', phone: '', wilaya: '', commune: '', address: '', notes: '' });
  const [state, setState] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle');
  const [message, setMessage] = useState('');
  const productId = Number(data?.productId ?? data?.bindings?.productId ?? 0);
  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!publicMode || !pageId || !productId) return;
    setState('submitting');
    setMessage('');
    try {
      const response = await fetch('/api/public/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, pageId, productId, quantity: 1, paymentMethod: 'cash_on_delivery', idempotencyKey: crypto.randomUUID() }),
      });
      const body = await response.json().catch(() => ({}));
       if (!response.ok) throw new Error(body.message || body.error || 'تعذر إرسال الطلب');
       if (!body.order) throw new Error('تعذر تأكيد الطلب');
       trackTikTokCompletePayment(pixel, body.order);
      setState('success');
      setMessage('تم استلام طلبك. سنتواصل معك لتأكيده.');
      setForm({ customerName: '', phone: '', wilaya: '', commune: '', address: '', notes: '' });
    } catch (error) {
      setState('error');
      setMessage(error instanceof Error ? error.message : 'تعذر إرسال الطلب');
    }
  };
  return (
    <section className="t-section t-order bg-gray-50" id={id}>
      <div className="t-container max-w-xl">
        <div className="t-order-box">
          <h2 className="t-section-title !mb-2">{data.title || 'اطلب الآن'}</h2>
          <p className="text-center mb-6 text-gray-600">الرجاء إدخال معلوماتك وسنتصل بك لتأكيد الطلب</p>
          <form className="t-form" onSubmit={submit}>
            <input required minLength={2} type="text" placeholder="الاسم الكامل" value={form.customerName} onChange={(event) => setForm({ ...form, customerName: event.target.value })} disabled={!publicMode || state === 'submitting'} className="t-input" />
            <input required minLength={5} type="tel" placeholder="رقم الهاتف" value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} disabled={!publicMode || state === 'submitting'} className="t-input" />
            <input type="text" placeholder="الولاية" value={form.wilaya} onChange={(event) => setForm({ ...form, wilaya: event.target.value })} disabled={!publicMode || state === 'submitting'} className="t-input" />
            <input type="text" placeholder="البلدية" value={form.commune} onChange={(event) => setForm({ ...form, commune: event.target.value })} disabled={!publicMode || state === 'submitting'} className="t-input" />
            <input type="text" placeholder="العنوان" value={form.address} onChange={(event) => setForm({ ...form, address: event.target.value })} disabled={!publicMode || state === 'submitting'} className="t-input" />
            <textarea placeholder="ملاحظات (اختياري)" value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} disabled={!publicMode || state === 'submitting'} className="t-input" rows={3} />
            <button type={publicMode ? 'submit' : 'button'} disabled={!publicMode || state === 'submitting' || !productId} className="t-btn w-full mt-4">{state === 'submitting' ? 'جارٍ إرسال الطلب...' : data.buttonLabel || 'تأكيد الطلب'}</button>
          </form>
          {state === 'success' && <div className="text-center mt-4 text-sm text-emerald-600">{message}</div>}
          {state === 'error' && <div className="text-center mt-4 text-sm text-red-600">{message}</div>}
          {!publicMode && <div className="text-center mt-4 text-sm text-gray-500">معاينة فقط - لا يمكن إرسال طلبات</div>}
        </div>
      </div>
    </section>
  );
};

const TFooter = ({ id, data }: any) => (
  <footer className="t-footer" id={id}>
    <div className="t-container">
      <div className="t-footer-grid">
        <div>
          <h3>{data.brand || 'المتجر'}</h3>
          <p>{data.description}</p>
        </div>
        <div>
          <h4>روابط سريعة</h4>
          <ul>
            {(data.links || []).map((l:any, i:number) => <li key={i}><a href={l.href}>{l.label}</a></li>)}
          </ul>
        </div>
      </div>
      <div className="t-footer-bottom">
        <p>{data.copyright || 'جميع الحقوق محفوظة © 2025'}</p>
      </div>
    </div>
  </footer>
);
