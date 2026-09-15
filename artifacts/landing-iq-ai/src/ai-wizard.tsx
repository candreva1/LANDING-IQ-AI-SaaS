import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, Check, ImagePlus, Link2, Loader2, Plus, Sparkles, Store, Upload, X } from "lucide-react";
import { useLocation } from "wouter";
import {
  useCompleteProductImageUpload,
  useCreateStoreFromTemplate,
  useExtractProductFromUrl,
  useGenerateAiLandingPage,
  useGetStore,
  getGetStoreQueryKey,
  getListAvailableTemplatesQueryKey,
  useListAvailableTemplates,
  useListStores,
  useRequestProductImageUploadUrl,
} from "@workspace/api-client-react";
import type { ProductExtraction } from "@workspace/api-client-react";
import { Button, PageHead, DashboardShell } from "@/dashboard";

type SourceMode = "url" | "manual";
type ImageAsset = { id: number; url: string; name: string };

export function AiLandingPageWizard() {
  const [, setLocation] = useLocation();
  const [step, setStep] = useState(1);
  const [sourceMode, setSourceMode] = useState<SourceMode>("url");
  const [url, setUrl] = useState("");
  const [source, setSource] = useState<ProductExtraction | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [currency, setCurrency] = useState<"DZD" | "USD" | "EUR">("DZD");
  const [category, setCategory] = useState("");
  const [sku, setSku] = useState("");
  const [benefits, setBenefits] = useState("");
  const [images, setImages] = useState<ImageAsset[]>([]);
  const [storeId, setStoreId] = useState<number | null>(null);
  const [pageId, setPageId] = useState<number | null>(null);
  const [tone, setTone] = useState<"trustworthy" | "energetic" | "premium" | "friendly">("trustworthy");
  const [language, setLanguage] = useState<"ar" | "fr" | "en">("ar");
  const [targetAudience, setTargetAudience] = useState("عملاء يبحثون عن منتج عملي وموثوق");
  const [ctaStyle, setCtaStyle] = useState<"direct" | "soft" | "urgent">("direct");
  const [storeName, setStoreName] = useState("");
  const [storeSlug, setStoreSlug] = useState("");
  const [templateVersionId, setTemplateVersionId] = useState<number | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const stores = useListStores();
  const templates = useListAvailableTemplates({ query: { enabled: (stores.data?.length ?? 0) === 0, queryKey: getListAvailableTemplatesQueryKey() } });
  const storeDetail = useGetStore(storeId ?? 0, { query: { enabled: Boolean(storeId), queryKey: getGetStoreQueryKey(storeId ?? 0) } });
  const extract = useExtractProductFromUrl();
  const requestUpload = useRequestProductImageUploadUrl();
  const completeUpload = useCompleteProductImageUpload();
  const createStore = useCreateStoreFromTemplate();
  const generate = useGenerateAiLandingPage();

  useEffect(() => {
    if (storeId || !stores.data?.length) return;
    setStoreId(stores.data[0].id);
    setPageId(null);
  }, [storeId, stores.data]);

  useEffect(() => {
    if (storeDetail.data) setPageId(storeDetail.data.pages.find((page) => page.isHome)?.id ?? storeDetail.data.pages[0]?.id ?? null);
  }, [storeDetail.data]);

  useEffect(() => {
    const first = templates.data?.[0];
    if (first && !templateVersionId) setTemplateVersionId(first.versionId);
  }, [templateVersionId, templates.data]);

  function applyExtraction(value: ProductExtraction) {
    setSource(value);
    if (value.name) setName(value.name);
    if (value.description) setDescription(value.description);
    if (value.price !== null) setPrice(String(value.price));
    if (value.currency && ["DZD", "USD", "EUR"].includes(value.currency)) setCurrency(value.currency as typeof currency);
  }

  async function extractUrl() {
    if (!url.trim()) return;
    setNotice(null);
    try {
      const result = await extract.mutateAsync({ data: { url: url.trim() } });
      applyExtraction(result);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "تعذر قراءة الرابط. أدخل بيانات المنتج يدوياً.");
    }
  }

  async function uploadImages(event: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    for (const file of files) {
      try {
        const requested = await requestUpload.mutateAsync({ data: { name: file.name, size: file.size, contentType: file.type as "image/png" | "image/jpeg" | "image/webp" } });
        const uploadResponse = await fetch(requested.uploadURL, { method: "PUT", headers: { "Content-Type": file.type }, body: file });
        if (!uploadResponse.ok) throw new Error("تعذر رفع الصورة");
        const asset = await completeUpload.mutateAsync({ data: { objectPath: requested.objectPath, originalName: file.name, contentType: file.type as "image/png" | "image/jpeg" | "image/webp", size: file.size, storeId } });
        setImages((current) => [...current, { id: asset.id, url: asset.url, name: asset.originalName }]);
      } catch (error) {
        setNotice(error instanceof Error ? error.message : "تعذر رفع الصورة");
      }
    }
    event.target.value = "";
  }

  async function createStoreInline() {
    if (!storeName.trim() || !storeSlug.trim() || !templateVersionId) return;
    setNotice(null);
    try {
      const created = await createStore.mutateAsync({ data: { name: storeName.trim(), slug: storeSlug.trim().toLowerCase(), templateVersionId } });
      setStoreId(created.id);
      setPageId(created.pages?.find((page) => page.isHome)?.id ?? created.pages?.[0]?.id ?? null);
      setNotice("تم إنشاء المتجر. يمكنك الآن إنشاء الصفحة.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "تعذر إنشاء المتجر");
    }
  }

  async function generatePage() {
    if (!storeId || !name.trim() || !price || !pageId) return;
    setNotice(null);
    try {
      const result = await generate.mutateAsync({
        data: {
          storeId,
          pageId,
          sourceUrl: url.trim() || null,
          product: {
            name: name.trim(),
            description: description.trim() || null,
            price: Number(price),
            currency,
            sku: sku.trim() || null,
            category: category.trim() || null,
            benefits: benefits.split("\n").map((item) => item.trim()).filter(Boolean).slice(0, 12),
            imageAssetIds: images.map((image) => image.id),
          },
          language,
          tone,
          targetAudience: targetAudience.trim(),
          ctaStyle,
          idempotencyKey: crypto.randomUUID(),
        },
      });
      setLocation(result.editorPath);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "تعذر إنشاء الصفحة. حاول مرة أخرى.");
    }
  }

  const busy = extract.isPending || requestUpload.isPending || completeUpload.isPending || createStore.isPending || generate.isPending;
  const canContinue = step === 1 || (step === 2 && Boolean(name.trim() && price && Number(price) >= 0)) || (step === 3 && Boolean(storeId && pageId));
  const selectedStore = useMemo(() => stores.data?.find((store) => store.id === storeId), [storeId, stores.data]);

  return (
    <DashboardShell>
      <PageHead eyebrow="صفحة هبوط ذكية" title="أنشئ صفحة تبيع لمنتجك" description="أدخل معلومات المنتج، أضف صورك، وسننشئ مسودة قابلة للمراجعة قبل النشر." action={<Button variant="ghost" onClick={() => setLocation("/dashboard/landing-pages")}><X size={15} /> إلغاء</Button>} />
      <div className="ai-wizard">
        <div className="ai-wizard-steps" aria-label="مراحل إنشاء الصفحة">
          {["مصدر المنتج", "تفاصيل المنتج", "المتجر والأسلوب"].map((label, index) => <div className={`ai-wizard-step ${step === index + 1 ? "is-active" : step > index + 1 ? "is-done" : ""}`} key={label}><span>{step > index + 1 ? <Check size={14} /> : index + 1}</span><b>{label}</b></div>)}
        </div>
        {notice && <div className="ai-wizard-notice" role="status">{notice}</div>}
        {step === 1 && <section className="ai-wizard-card">
          <div className="ai-wizard-intro"><span className="ai-wizard-icon"><Sparkles size={22} /></span><div><h2>كيف نبدأ؟</h2><p>استخدم رابط صفحة المنتج لاستخراج المعلومات العامة، أو أدخلها يدوياً.</p></div></div>
          <div className="ai-source-grid">
            <button type="button" className={`ai-source-card ${sourceMode === "url" ? "is-selected" : ""}`} onClick={() => setSourceMode("url")}><Link2 size={20} /><strong>من رابط المنتج</strong><span>نقرأ العنوان والوصف والسعر المتاحين علناً.</span></button>
            <button type="button" className={`ai-source-card ${sourceMode === "manual" ? "is-selected" : ""}`} onClick={() => setSourceMode("manual")}><Plus size={20} /><strong>إدخال يدوي</strong><span>أدخل بيانات المنتج بنفسك دون زيارة أي رابط.</span></button>
          </div>
          {sourceMode === "url" && <div className="ai-url-row"><input value={url} onChange={(event) => setUrl(event.target.value)} placeholder="https://example.com/product" type="url" /><Button type="button" onClick={extractUrl} disabled={extract.isPending || !url.trim()}>{extract.isPending ? <Loader2 className="animate-spin" size={15} /> : <Link2 size={15} />} استخراج البيانات</Button></div>}
          {source && <div className="ai-extraction-result"><Check size={16} /><span>تم العثور على بيانات عامة من الرابط. يمكنك مراجعتها في الخطوة التالية.</span></div>}
        </section>}
        {step === 2 && <section className="ai-wizard-card">
          <div className="ai-card-heading"><div><h2>بيانات المنتج</h2><p>هذه المعلومات ستُحفظ في المنتج وتُستخدم لإنشاء المحتوى.</p></div><span className="ai-required">* مطلوب</span></div>
          <div className="ai-form-grid">
            <label><span>اسم المنتج *</span><input value={name} onChange={(event) => setName(event.target.value)} placeholder="مثال: حقيبة ظهر عملية" /></label>
            <label><span>السعر *</span><input value={price} onChange={(event) => setPrice(event.target.value)} type="number" min="0" step="0.01" placeholder="0.00" /></label>
            <label><span>العملة</span><select value={currency} onChange={(event) => setCurrency(event.target.value as typeof currency)}><option value="DZD">DZD — دينار جزائري</option><option value="USD">USD — دولار</option><option value="EUR">EUR — يورو</option></select></label>
            <label><span>الفئة</span><input value={category} onChange={(event) => setCategory(event.target.value)} placeholder="إكسسوارات، عناية..." /></label>
            <label><span>SKU</span><input value={sku} onChange={(event) => setSku(event.target.value)} placeholder="اختياري" /></label>
            <label className="ai-field-wide"><span>الوصف</span><textarea value={description} onChange={(event) => setDescription(event.target.value)} rows={4} placeholder="صف المنتج بما تعرفه عنه. لن نخترع مواصفات غير موجودة." /></label>
            <label className="ai-field-wide"><span>المزايا المعروفة، ميزة في كل سطر</span><textarea value={benefits} onChange={(event) => setBenefits(event.target.value)} rows={4} placeholder={"خفيف وسهل الحمل\nخامة عملية"} /></label>
          </div>
          <div className="ai-upload-box"><div><ImagePlus size={20} /><strong>صور المنتج</strong><p>PNG أو JPEG أو WebP، بحد أقصى 8MB للصورة.</p></div><label className="ai-upload-button"><Upload size={15} /> رفع صور<input type="file" accept="image/png,image/jpeg,image/webp" multiple onChange={uploadImages} hidden /></label></div>
          {images.length > 0 && <div className="ai-image-grid">{images.map((image) => <div className="ai-image-thumb" key={image.id}><img src={image.url} alt={image.name} /><button type="button" onClick={() => setImages((current) => current.filter((item) => item.id !== image.id))} aria-label="حذف الصورة"><X size={14} /></button></div>)}</div>}
        </section>}
        {step === 3 && <section className="ai-wizard-card">
          <div className="ai-card-heading"><div><h2>المتجر والأسلوب</h2><p>الصفحة ستُحفظ كمسودة ولن تظهر للعامة حتى تنشرها بنفسك.</p></div></div>
          {/* Store pages are loaded by the detail query after a store is selected. */}
          {/* @ts-expect-error generated Store list types do not include detail pages. */}
          {stores.data?.length ? <label className="ai-store-select"><span><Store size={16} /> المتجر</span><select value={storeId ?? ""} onChange={(event) => { const value = Number(event.target.value); const store = stores.data?.find((item) => item.id === value); setStoreId(value); setPageId(store?.pages?.find((page) => page.isHome)?.id ?? store?.pages?.[0]?.id ?? null); }}><option value="" disabled>اختر متجراً</option>{stores.data.map((store) => <option value={store.id} key={store.id}>{store.name}</option>)}</select>{selectedStore && <small>الصفحة المستهدفة: {selectedStore.pages?.find((page) => page.id === pageId)?.title ?? "الصفحة الرئيسية"}</small>}</label> : <div className="ai-create-store"><div><strong>أنشئ متجرك الأول</strong><p>اختر قالباً وأنشئ متجراً جديداً قبل توليد الصفحة.</p></div><div className="ai-form-grid"><label><span>اسم المتجر</span><input value={storeName} onChange={(event) => setStoreName(event.target.value)} placeholder="متجري" /></label><label><span>الرابط المختصر</span><input value={storeSlug} onChange={(event) => setStoreSlug(event.target.value)} placeholder="my-store" dir="ltr" /></label><label><span>القالب</span><select value={templateVersionId ?? ""} onChange={(event) => setTemplateVersionId(Number(event.target.value))}><option value="" disabled>اختر قالباً</option>{templates.data?.map((template) => <option key={template.versionId} value={template.versionId}>{template.name} — {template.version}</option>)}</select></label></div><Button type="button" onClick={createStoreInline} disabled={createStore.isPending || !storeName || !storeSlug || !templateVersionId}>{createStore.isPending ? <Loader2 className="animate-spin" size={15} /> : <Store size={15} />} إنشاء المتجر</Button></div>}
          <div className="ai-form-grid ai-style-grid"><label><span>لغة الصفحة</span><select value={language} onChange={(event) => setLanguage(event.target.value as typeof language)}><option value="ar">العربية</option><option value="fr">Français</option><option value="en">English</option></select></label><label><span>نبرة المحتوى</span><select value={tone} onChange={(event) => setTone(event.target.value as typeof tone)}><option value="trustworthy">موثوقة</option><option value="energetic">حماسية</option><option value="premium">راقية</option><option value="friendly">ودودة</option></select></label><label><span>طريقة الدعوة للطلب</span><select value={ctaStyle} onChange={(event) => setCtaStyle(event.target.value as typeof ctaStyle)}><option value="direct">مباشرة</option><option value="soft">ناعمة</option><option value="urgent">عاجلة</option></select></label><label className="ai-field-wide"><span>الجمهور المستهدف</span><input value={targetAudience} onChange={(event) => setTargetAudience(event.target.value)} /></label></div>
        </section>}
        <div className="ai-wizard-actions"><Button variant="outline" type="button" onClick={() => step > 1 ? setStep(step - 1) : setLocation("/dashboard/landing-pages")}><ArrowRight size={15} /> السابق</Button>{step < 3 ? <Button type="button" disabled={!canContinue} onClick={() => setStep(step + 1)}>التالي <ArrowLeft size={15} /></Button> : <Button type="button" disabled={!canContinue || busy} onClick={generatePage}>{generate.isPending ? <Loader2 className="animate-spin" size={15} /> : <Sparkles size={15} />} إنشاء مسودة الصفحة</Button>}</div>
      </div>
    </DashboardShell>
  );
}