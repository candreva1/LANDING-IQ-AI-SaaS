import { useQueryClient } from '@tanstack/react-query';
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Eye,
  LayoutTemplate,
  LoaderCircle,
  Monitor,
  Palette,
  Plus,
  RotateCcw,
  Save,
  Smartphone,
  Trash2,
  WandSparkles,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useParams } from 'wouter';
import { Link } from 'wouter';
import {
  getGetPageEditorQueryKey,
  getGetPublicHostPageQueryKey,
  getGetPublicPageQueryKey,
  useGetPublicHostPage,
  useGetPublicPage,
  useGetPageEditor,
  usePublishPage,
  useUpdatePageDraft,
  useUpdateStoreTheme,
  type PageDocument,
  type PageSection,
  type PageSectionProps,
  type PageSectionType,
  type StoreTheme,
} from '@workspace/api-client-react';
import { DashboardShell, PageHead, Button } from '@/dashboard';
import { TemplateRenderer } from '@/admin';

type EditorMode = 'desktop' | 'mobile';
type SaveState = 'idle' | 'dirty' | 'saving' | 'saved' | 'publishing' | 'published' | 'error';
type EditableValue = string | number | boolean | null;
type ItemValue = Record<string, EditableValue>;

const approvedTypes: PageSectionType[] = [
  'navigation',
  'hero',
  'product',
  'benefits',
  'features',
  'gallery',
  'testimonials',
  'faq',
  'cta',
  'order-form',
  'footer',
];

const typeLabels: Record<PageSectionType, string> = {
  navigation: 'التنقل',
  hero: 'الغلاف الرئيسي',
  product: 'المنتج',
  benefits: 'المزايا',
  features: 'الخصائص',
  gallery: 'المعرض',
  testimonials: 'آراء العملاء',
  faq: 'الأسئلة الشائعة',
  cta: 'دعوة للإجراء',
  'order-form': 'نموذج الطلب',
  footer: 'التذييل',
};

const fieldLabels: Record<string, string> = {
  logo: 'اسم العلامة',
  title: 'العنوان',
  subtitle: 'النص المساند',
  eyebrow: 'الوسم العلوي',
  description: 'الوصف',
  ctaLabel: 'نص الزر',
  buttonLabel: 'نص الزر',
  image: 'رابط الصورة',
  priceLabel: 'السعر المعروض',
  brand: 'اسم العلامة',
  copyright: 'حقوق النشر',
};

const scalarFields: Partial<Record<PageSectionType, string[]>> = {
  navigation: ['logo'],
  hero: ['eyebrow', 'title', 'subtitle', 'ctaLabel', 'image'],
  product: ['title', 'priceLabel', 'description', 'buttonLabel', 'image'],
  benefits: ['title'],
  features: ['title'],
  gallery: ['title'],
  testimonials: ['title'],
  faq: ['title'],
  cta: ['title', 'subtitle', 'buttonLabel'],
  'order-form': ['title', 'buttonLabel'],
  footer: ['brand', 'description', 'copyright'],
};

type ItemSchema = { key: string; label: string; placeholder?: string };
const itemSchemas: Partial<Record<PageSectionType, ItemSchema[]>> = {
  navigation: [
    { key: 'label', label: 'اسم الرابط' },
    { key: 'href', label: 'مسار الرابط', placeholder: '#section' },
  ],
  benefits: [
    { key: 'title', label: 'عنوان الميزة' },
    { key: 'description', label: 'وصف مختصر' },
  ],
  features: [
    { key: 'title', label: 'عنوان الخاصية' },
    { key: 'description', label: 'وصف مختصر' },
  ],
  testimonials: [
    { key: 'name', label: 'اسم العميل' },
    { key: 'quote', label: 'نص الشهادة' },
  ],
  faq: [
    { key: 'question', label: 'السؤال' },
    { key: 'answer', label: 'الإجابة' },
  ],
  footer: [
    { key: 'label', label: 'اسم الرابط' },
    { key: 'href', label: 'مسار الرابط', placeholder: '#section' },
  ],
};

const listKey: Partial<Record<PageSectionType, string>> = {
  navigation: 'links',
  benefits: 'items',
  features: 'items',
  testimonials: 'items',
  faq: 'items',
  footer: 'links',
};

const defaultProps: Record<PageSectionType, PageSectionProps> = {
  navigation: {
    logo: 'متجري',
    links: [
      { label: 'الرئيسية', href: '#home' },
      { label: 'المزايا', href: '#benefits' },
      { label: 'اطلب الآن', href: '#order' },
    ],
  },
  hero: {
    eyebrow: 'اختيارك اليومي الأفضل',
    title: 'منتج يستحق أن تكتشفه',
    subtitle: 'جودة واضحة، تجربة بسيطة، ونتيجة تشعر بها من أول استخدام.',
    ctaLabel: 'اطلب الآن',
  },
  product: {
    title: 'المنتج الرئيسي',
    priceLabel: '2,490 دج',
    description: 'تفاصيل عملية صُممت لتمنحك قيمة حقيقية كل يوم.',
    buttonLabel: 'أضف إلى الطلب',
  },
  benefits: {
    title: 'لماذا يختارنا العملاء؟',
    items: [
      { title: 'جودة موثوقة', description: 'مكونات وتجربة تم اختيارها بعناية.' },
      { title: 'توصيل سريع', description: 'نصل إليك في الوقت الذي يناسبك.' },
      { title: 'دعم حقيقي', description: 'نجيب عن أسئلتك قبل وبعد الطلب.' },
    ],
  },
  features: {
    title: 'تفاصيل تصنع الفرق',
    items: [
      { title: 'مصمم للاستخدام اليومي', description: 'حل عملي ينسجم مع روتينك.' },
      { title: 'نتيجة تلاحظها', description: 'وضوح في الأداء من التجربة الأولى.' },
    ],
  },
  gallery: { title: 'شاهد المنتج عن قرب', images: ['asset://preview.webp'] },
  testimonials: {
    title: 'ماذا يقول عملاؤنا؟',
    items: [
      { name: 'سارة ب.', quote: 'تجربة مرتبة والنتيجة فاقت توقعي.' },
      { name: 'ياسين م.', quote: 'وصل الطلب بسرعة وكان كل شيء كما توقعت.' },
    ],
  },
  faq: {
    title: 'أسئلة قبل الطلب',
    items: [
      { question: 'كم يستغرق التوصيل؟', answer: 'عادةً يصل الطلب خلال ٢ إلى ٤ أيام عمل.' },
      { question: 'هل يمكنني الدفع عند الاستلام؟', answer: 'نعم، اختر الدفع عند الاستلام في نموذج الطلب.' },
    ],
  },
  cta: {
    title: 'جاهز لتجربة أفضل؟',
    subtitle: 'اتخذ الخطوة الأولى الآن وسنتكفل بالباقي.',
    buttonLabel: 'ابدأ طلبك',
  },
  'order-form': {
    title: 'أكمل طلبك',
    buttonLabel: 'تأكيد الطلب',
  },
  footer: {
    brand: 'متجري',
    description: 'منتجات مختارة بعناية وخدمة قريبة منك.',
    copyright: 'جميع الحقوق محفوظة © 2025',
    links: [{ label: 'تواصل معنا', href: '#contact' }],
  },
};

const defaultTheme: StoreTheme = {
  colors: {
    primary: '#7659dc',
    secondary: '#36b9c8',
    background: '#fbfaff',
    surface: '#ffffff',
    muted: '#eef0f8',
    border: '#e2e4ef',
    text: '#202945',
  },
  typography: { heading: 'Tajawal', body: 'Tajawal' },
  radius: 'medium',
  spacing: 'comfortable',
};

function cloneProps(props: PageSectionProps): PageSectionProps {
  return JSON.parse(JSON.stringify(props)) as PageSectionProps;
}

function createId(type: PageSectionType, sections: PageSection[]): string {
  const stem = type === 'order-form' ? 'order-form' : type;
  const existing = new Set(sections.map((section) => section.id));
  let index = 1;
  while (existing.has(`${stem}-${index}`)) index += 1;
  return `${stem}-${index}`;
}

function newSection(type: PageSectionType, sections: PageSection[]): PageSection {
  return { id: createId(type, sections), type, enabled: true, props: cloneProps(defaultProps[type]) };
}

function sectionDocument(sections: PageSection[]): PageDocument {
  return { schemaVersion: '1.0', sections };
}

function statusCopy(status: SaveState): string {
  if (status === 'saving') return 'جارٍ حفظ المسودة...';
  if (status === 'publishing') return 'جارٍ النشر...';
  if (status === 'saved') return 'تم حفظ المسودة';
  if (status === 'published') return 'تم النشر';
  if (status === 'error') return 'تعذر الحفظ';
  if (status === 'dirty') return 'تغييرات غير محفوظة';
  return 'آخر نسخة محفوظة';
}

function SectionIcon({ type }: { type: PageSectionType }) {
  return <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-[#2a2351] text-[#bba7ff]"><LayoutTemplate size={15} /></span>;
}

function SafeTextField({
  label,
  value,
  onChange,
  placeholder,
  testId,
  multiline = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  testId: string;
  multiline?: boolean;
}) {
  return (
    <label className="grid gap-1.5 text-right text-xs text-[#a7aec8]">
      <span>{label}</span>
      {multiline ? (
        <textarea
          rows={3}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          className="min-h-20 resize-y rounded-lg border border-[#303052] bg-[#121329] px-3 py-2 text-sm text-[#f2f1ff] outline-none transition focus:border-[#9276f7]"
          data-testid={testId}
        />
      ) : (
        <input
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          className="h-9 rounded-lg border border-[#303052] bg-[#121329] px-3 text-sm text-[#f2f1ff] outline-none transition focus:border-[#9276f7]"
          data-testid={testId}
        />
      )}
    </label>
  );
}

function ItemEditor({
  type,
  props,
  onChange,
}: {
  type: PageSectionType;
  props: PageSectionProps;
  onChange: (key: string, value: unknown) => void;
}) {
  const key = listKey[type];
  const schema = itemSchemas[type];
  if (!key || !schema) {
    if (type === 'gallery') {
      const images = Array.isArray(props.images) ? props.images.filter((image): image is string => typeof image === 'string') : [];
      return (
        <div className="mt-5 border-t border-[#292844] pt-4">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-xs font-bold text-[#e3defc]">صور المعرض</span>
            <button type="button" className="dash-button dash-button-soft !px-2.5 !py-1.5 !text-xs" onClick={() => onChange('images', [...images, ''])} data-testid="button-add-gallery-image"><Plus size={13} /> إضافة صورة</button>
          </div>
          <div className="grid gap-2">
            {images.map((image, index) => (
              <div className="flex gap-2" key={`${index}-${image}`}>
                <input dir="ltr" value={image} placeholder="رابط صورة آمن" onChange={(event) => onChange('images', images.map((item, itemIndex) => itemIndex === index ? event.target.value : item))} className="h-9 min-w-0 flex-1 rounded-lg border border-[#303052] bg-[#121329] px-3 text-xs text-[#f2f1ff] outline-none focus:border-[#9276f7]" data-testid={`input-gallery-image-${index}`} />
                <button type="button" className="icon-button danger" onClick={() => onChange('images', images.filter((_, itemIndex) => itemIndex !== index))} aria-label={`حذف الصورة ${index + 1}`} data-testid={`button-delete-gallery-image-${index}`}><Trash2 size={14} /></button>
              </div>
            ))}
            {!images.length && <p className="rounded-lg border border-dashed border-[#34335b] px-3 py-4 text-center text-xs text-[#8188a8]">أضف صوراً من روابط الأصول المعتمدة.</p>}
          </div>
        </div>
      );
    }
    return null;
  }
  const items = Array.isArray(props[key]) ? props[key].filter((item): item is ItemValue => typeof item === 'object' && item !== null && !Array.isArray(item)) : [];
  return (
    <div className="mt-5 border-t border-[#292844] pt-4">
      <div className="mb-3 flex items-center justify-between">
        <span className="text-xs font-bold text-[#e3defc]">{type === 'navigation' || type === 'footer' ? 'الروابط' : 'العناصر'}</span>
        <button type="button" className="dash-button dash-button-soft !px-2.5 !py-1.5 !text-xs" onClick={() => onChange(key, [...items, Object.fromEntries(schema.map((field) => [field.key, '']))])} data-testid={`button-add-${type}-item`}><Plus size={13} /> إضافة</button>
      </div>
      <div className="grid gap-3">
        {items.map((item, index) => (
          <div key={`${index}-${String(item[schema[0].key] ?? '')}`} className="rounded-xl border border-[#2a2947] bg-[#151631] p-3">
            <div className="mb-2 flex items-center justify-between text-[11px] text-[#777e9e]"><span>العنصر {index + 1}</span><button type="button" className="text-[#ee8298] transition hover:text-[#ffb0bd]" onClick={() => onChange(key, items.filter((_, itemIndex) => itemIndex !== index))} aria-label={`حذف العنصر ${index + 1}`} data-testid={`button-delete-${type}-item-${index}`}><Trash2 size={13} /></button></div>
            <div className="grid gap-2">
              {schema.map((field) => (
                <SafeTextField
                  key={field.key}
                  label={field.label}
                  value={typeof item[field.key] === 'string' ? String(item[field.key]) : ''}
                  placeholder={field.placeholder}
                  onChange={(value) => onChange(key, items.map((current, itemIndex) => itemIndex === index ? { ...current, [field.key]: value } : current))}
                  testId={`input-${type}-${field.key}-${index}`}
                  multiline={field.key === 'description' || field.key === 'quote' || field.key === 'answer'}
                />
              ))}
            </div>
          </div>
        ))}
        {!items.length && <p className="rounded-lg border border-dashed border-[#34335b] px-3 py-4 text-center text-xs text-[#8188a8]">لا توجد عناصر. أضف عنصراً لعرضه في الصفحة.</p>}
      </div>
    </div>
  );
}

function SectionEditor({
  section,
  onUpdate,
}: {
  section: PageSection;
  onUpdate: (props: PageSectionProps) => void;
}) {
  const fields = scalarFields[section.type] ?? [];
  const props = section.props;
  const setProp = (key: string, value: unknown) => {
    if ((key === 'image' || key === 'images') && value === '') {
      const next = { ...props };
      delete next[key];
      onUpdate(next);
      return;
    }
    onUpdate({ ...props, [key]: value });
  };
  return (
    <div className="p-4" data-testid={`panel-section-editor-${section.id}`}>
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <span className="font-latin text-[10px] uppercase tracking-[0.18em] text-[#7c82a5]">{section.type}</span>
          <h2 className="mt-1 text-base font-bold text-[#f1efff]">{typeLabels[section.type]}</h2>
        </div>
        <span className="rounded-full border border-[#3b3564] bg-[#211b42] px-2 py-1 text-[10px] text-[#c9baff]">آمن</span>
      </div>
      <div className="grid gap-3">
        {fields.map((key) => {
          const value = props[key];
          return (
            <SafeTextField
              key={key}
              label={fieldLabels[key] ?? key}
              value={typeof value === 'string' ? value : ''}
              onChange={(next) => setProp(key, next)}
              testId={`input-section-${section.id}-${key}`}
              multiline={key === 'description' || key === 'subtitle'}
            />
          );
        })}
      </div>
      <ItemEditor type={section.type} props={props} onChange={setProp} />
      <p className="mt-4 flex items-center gap-2 text-[11px] leading-5 text-[#777e9e]"><WandSparkles size={13} className="text-[#ae91ff]" /> الحقول هنا محددة مسبقاً لحماية بنية الصفحة.</p>
    </div>
  );
}

function ThemeEditor({
  theme,
  onChange,
  onSave,
  pending,
}: {
  theme: StoreTheme;
  onChange: (theme: StoreTheme) => void;
  onSave: () => void;
  pending: boolean;
}) {
  const colorFields = [
    ['primary', 'اللون الأساسي'],
    ['secondary', 'اللون الثانوي'],
    ['background', 'الخلفية'],
    ['surface', 'السطح'],
    ['muted', 'الخافت'],
    ['border', 'الحدود'],
    ['text', 'النص'],
  ] as const;
  const setColor = (key: (typeof colorFields)[number][0], value: string) => onChange({ ...theme, colors: { ...theme.colors, [key]: value } });
  return (
    <div className="grid gap-4 p-4" data-testid="panel-theme-editor">
      <div><span className="font-latin text-[10px] uppercase tracking-[0.18em] text-[#7c82a5]">Theme tokens</span><h2 className="mt-1 text-base font-bold text-[#f1efff]">رموز المظهر</h2><p className="mt-1 text-xs leading-5 text-[#858ca9]">تعديل محدود للألوان والخطوط والمسافات، دون HTML أو JavaScript.</p></div>
      <div className="grid grid-cols-2 gap-2">
        {colorFields.map(([key, label]) => (
          <label key={key} className="grid gap-1 text-[11px] text-[#a7aec8]">
            <span>{label}</span>
            <div className="flex h-9 overflow-hidden rounded-lg border border-[#303052] bg-[#121329]">
              <input type="color" value={theme.colors?.[key] ?? '#7659dc'} onChange={(event) => setColor(key, event.target.value)} className="h-full w-10 cursor-pointer border-0 bg-transparent p-1" data-testid={`input-theme-color-${key}`} />
              <input dir="ltr" value={theme.colors?.[key] ?? ''} onChange={(event) => setColor(key, event.target.value)} className="min-w-0 flex-1 bg-transparent px-1 text-xs text-[#f2f1ff] outline-none" data-testid={`input-theme-hex-${key}`} />
            </div>
          </label>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <label className="grid gap-1 text-[11px] text-[#a7aec8]"><span>خط العناوين</span><select value={theme.typography?.heading ?? 'Tajawal'} onChange={(event) => onChange({ ...theme, typography: { ...theme.typography, heading: event.target.value as NonNullable<StoreTheme['typography']>['heading'] } })} className="h-9 rounded-lg border border-[#303052] bg-[#121329] px-2 text-xs text-[#f2f1ff] outline-none" data-testid="select-theme-heading-font"><option value="Tajawal">Tajawal</option><option value="Cairo">Cairo</option><option value="Arial">Arial</option><option value="sans-serif">Sans Serif</option></select></label>
        <label className="grid gap-1 text-[11px] text-[#a7aec8]"><span>المسافات</span><select value={theme.spacing ?? 'comfortable'} onChange={(event) => onChange({ ...theme, spacing: event.target.value as StoreTheme['spacing'] })} className="h-9 rounded-lg border border-[#303052] bg-[#121329] px-2 text-xs text-[#f2f1ff] outline-none" data-testid="select-theme-spacing"><option value="compact">مضغوطة</option><option value="comfortable">مريحة</option><option value="spacious">واسعة</option></select></label>
      </div>
      <label className="grid gap-1 text-[11px] text-[#a7aec8]"><span>استدارة الزوايا</span><select value={theme.radius ?? 'medium'} onChange={(event) => onChange({ ...theme, radius: event.target.value as StoreTheme['radius'] })} className="h-9 rounded-lg border border-[#303052] bg-[#121329] px-2 text-xs text-[#f2f1ff] outline-none" data-testid="select-theme-radius"><option value="none">بدون استدارة</option><option value="small">خفيفة</option><option value="medium">متوسطة</option><option value="large">كبيرة</option></select></label>
      <Button type="button" onClick={onSave} disabled={pending} data-testid="button-save-theme">{pending ? <LoaderCircle size={15} className="animate-spin" /> : <Save size={15} />} حفظ رموز المظهر</Button>
    </div>
  );
}

export function StorePageEditor({ pageId: providedPageId }: { pageId?: number } = {}) {
  const params = useParams<{ pageId?: string; id?: string }>();
  const routePageId = providedPageId ?? Number(params.pageId ?? params.id);
  const pageId = Number.isFinite(routePageId) ? routePageId : 0;
  const queryClient = useQueryClient();
  const editor = useGetPageEditor(pageId, { query: { enabled: pageId > 0, queryKey: getGetPageEditorQueryKey(pageId) } });
  const saveDraft = useUpdatePageDraft();
  const publishPage = usePublishPage();
  const saveTheme = useUpdateStoreTheme();
  const [document, setDocument] = useState<PageDocument>(() => sectionDocument([]));
  const [theme, setTheme] = useState<StoreTheme>(defaultTheme);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mode, setMode] = useState<EditorMode>('desktop');
  const [tab, setTab] = useState<'sections' | 'theme'>('sections');
  const [status, setStatus] = useState<SaveState>('idle');
  const initializedForId = useRef<number | null>(null);

  useEffect(() => {
    if (!editor.data || initializedForId.current === pageId) return;
    const source = editor.data.draft?.document ?? editor.data.published?.document;
    const next = source ?? sectionDocument([newSection('hero', [])]);
    setDocument(next);
    setTheme({ ...defaultTheme, ...editor.data.theme, colors: { ...defaultTheme.colors, ...editor.data.theme?.colors }, typography: { ...defaultTheme.typography, ...editor.data.theme?.typography } });
    setSelectedId(next.sections[0]?.id ?? null);
    setStatus('idle');
    initializedForId.current = pageId;
  }, [editor.data, pageId]);

  const selectedSection = useMemo(() => document.sections.find((section) => section.id === selectedId) ?? null, [document.sections, selectedId]);
  const previewManifest = useMemo(() => ({ ...(editor.data?.manifest ?? {}), sections: document.sections }), [document.sections, editor.data?.manifest]);

  const markDirty = () => setStatus((current) => current === 'saving' || current === 'publishing' ? current : 'dirty');
  const updateSections = (sections: PageSection[]) => {
    setDocument(sectionDocument(sections));
    markDirty();
  };
  const updateSelectedProps = (props: PageSectionProps) => {
    if (!selectedId) return;
    updateSections(document.sections.map((section) => section.id === selectedId ? { ...section, props } : section));
  };
  const addSection = (type: PageSectionType) => {
    const section = newSection(type, document.sections);
    updateSections([...document.sections, section]);
    setSelectedId(section.id);
  };
  const duplicateSection = () => {
    if (!selectedSection) return;
    const copy: PageSection = { ...selectedSection, id: createId(selectedSection.type, document.sections), props: cloneProps(selectedSection.props) };
    const index = document.sections.findIndex((section) => section.id === selectedSection.id);
    updateSections([...document.sections.slice(0, index + 1), copy, ...document.sections.slice(index + 1)]);
    setSelectedId(copy.id);
  };
  const deleteSection = () => {
    if (!selectedSection || document.sections.length <= 1) return;
    const index = document.sections.findIndex((section) => section.id === selectedSection.id);
    const next = document.sections.filter((section) => section.id !== selectedSection.id);
    updateSections(next);
    setSelectedId(next[Math.max(0, index - 1)]?.id ?? null);
  };
  const moveSection = (direction: -1 | 1) => {
    if (!selectedSection) return;
    const index = document.sections.findIndex((section) => section.id === selectedSection.id);
    const nextIndex = index + direction;
    if (nextIndex < 0 || nextIndex >= document.sections.length) return;
    const next = [...document.sections];
    [next[index], next[nextIndex]] = [next[nextIndex], next[index]];
    updateSections(next);
  };
  const toggleSection = (section: PageSection) => updateSections(document.sections.map((item) => item.id === section.id ? { ...item, enabled: !item.enabled } : item));

  const save = () => {
    if (!pageId || saveDraft.isPending) return;
    setStatus('saving');
    saveDraft.mutate({ pageId, data: { document } }, {
      onSuccess: (revision) => {
        setDocument(revision.document);
        setStatus('saved');
        queryClient.invalidateQueries({ queryKey: getGetPageEditorQueryKey(pageId) });
      },
      onError: () => setStatus('error'),
    });
  };
  const publish = () => {
    if (!pageId || saveDraft.isPending || publishPage.isPending) return;
    setStatus('publishing');
    saveDraft.mutate({ pageId, data: { document } }, {
      onSuccess: () => publishPage.mutate({ pageId }, {
        onSuccess: () => {
          setStatus('published');
          queryClient.invalidateQueries({ queryKey: getGetPageEditorQueryKey(pageId) });
        },
        onError: () => setStatus('error'),
      }),
      onError: () => setStatus('error'),
    });
  };
  const saveThemeTokens = () => {
    if (!editor.data?.store.id || saveTheme.isPending) return;
    saveTheme.mutate({ id: editor.data.store.id, data: theme }, {
      onSuccess: (next) => {
        setTheme({ ...defaultTheme, ...next, colors: { ...defaultTheme.colors, ...next.colors }, typography: { ...defaultTheme.typography, ...next.typography } });
        queryClient.invalidateQueries({ queryKey: getGetPageEditorQueryKey(pageId) });
      },
    });
  };

  const editorState = editor.isLoading ? (
    <div className="grid gap-3 p-6" aria-label="جارٍ تحميل محرر الصفحة" data-testid="state-page-editor-loading"><i className="h-16 animate-pulse rounded-xl bg-[#211d3a]" /><i className="h-32 animate-pulse rounded-xl bg-[#211d3a]" /><i className="h-24 animate-pulse rounded-xl bg-[#211d3a]" /></div>
  ) : editor.isError || !editor.data ? (
    <div className="m-6 grid place-items-center rounded-2xl border border-[#45315b] bg-[#17132c] px-6 py-16 text-center" data-testid="state-page-editor-error"><RotateCcw size={26} className="mb-3 text-[#ba95ff]" /><strong className="text-[#f3efff]">تعذر تحميل محرر الصفحة</strong><span className="mt-2 text-sm text-[#9b9bb9]">تحقق من الاتصال ثم أعد المحاولة.</span><Button variant="soft" onClick={() => editor.refetch()} className="mt-5" data-testid="button-retry-page-editor">إعادة المحاولة</Button></div>
  ) : (
    <div className="grid min-h-[calc(100dvh-170px)] gap-4 xl:grid-cols-[340px_minmax(0,1fr)]" data-testid="page-editor-workspace">
      <aside className="order-2 flex min-h-0 flex-col overflow-hidden rounded-2xl border border-[#2b2948] bg-[#111229] xl:order-1" aria-label="أدوات محرر الصفحة">
        <div className="flex border-b border-[#2b2948] p-2">
          <button type="button" className={`flex flex-1 items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-bold transition ${tab === 'sections' ? 'bg-[#292052] text-[#e6ddff]' : 'text-[#8d91ae] hover:bg-[#1a1a35]'}`} onClick={() => setTab('sections')} data-testid="tab-page-sections"><LayoutTemplate size={14} /> الأقسام</button>
          <button type="button" className={`flex flex-1 items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-bold transition ${tab === 'theme' ? 'bg-[#292052] text-[#e6ddff]' : 'text-[#8d91ae] hover:bg-[#1a1a35]'}`} onClick={() => setTab('theme')} data-testid="tab-page-theme"><Palette size={14} /> المظهر</button>
        </div>
        {tab === 'theme' ? <ThemeEditor theme={theme} onChange={setTheme} onSave={saveThemeTokens} pending={saveTheme.isPending} /> : (
          <>
            <div className="flex items-center justify-between border-b border-[#292844] px-4 py-3"><div><span className="text-[10px] text-[#7f86a8]">بنية الصفحة</span><strong className="mt-1 block text-sm text-[#eeeaff]">{document.sections.length} أقسام</strong></div><span className="rounded-full bg-[#192f36] px-2 py-1 text-[10px] text-[#83d7cd]">محمي</span></div>
            <div className="min-h-0 flex-1 overflow-y-auto p-2">
              {document.sections.map((section, index) => (
                <div key={section.id} className={`mb-1 flex items-center gap-2 rounded-xl border px-2 py-2 transition ${selectedId === section.id ? 'border-[#7055c7] bg-[#211a43]' : 'border-transparent hover:border-[#302c50] hover:bg-[#17172f]'}`} data-testid={`row-editor-section-${section.id}`}>
                  <button type="button" className="flex min-w-0 flex-1 items-center gap-2 text-right" onClick={() => setSelectedId(section.id)} data-testid={`button-select-section-${section.id}`}><SectionIcon type={section.type} /><span className="min-w-0"><strong className="block truncate text-xs text-[#e9e6fa]">{index + 1}. {typeLabels[section.type]}</strong><small className="font-latin text-[9px] text-[#7e84a5]">{section.id}</small></span></button>
                  <button type="button" className={`h-5 w-5 rounded text-[10px] ${section.enabled ? 'text-[#73d8c6]' : 'text-[#777b98]'}`} onClick={() => toggleSection(section)} aria-label={section.enabled ? `إخفاء ${typeLabels[section.type]}` : `إظهار ${typeLabels[section.type]}`} data-testid={`button-toggle-section-${section.id}`}>{section.enabled ? <Check size={13} /> : <Eye size={13} />}</button>
                  <ChevronLeft size={13} className="text-[#666c8e]" />
                </div>
              ))}
              {!document.sections.length && <div className="p-8 text-center text-xs text-[#8187a5]" data-testid="state-editor-empty-sections">أضف أول قسم إلى صفحتك.</div>}
            </div>
            {selectedSection && <div className="border-t border-[#292844]"><SectionEditor section={selectedSection} onUpdate={updateSelectedProps} /><div className="flex flex-wrap gap-2 border-t border-[#292844] p-3"><Button variant="soft" type="button" onClick={moveSection.bind(null, -1)} disabled={document.sections.findIndex((item) => item.id === selectedId) === 0} data-testid="button-move-section-up"><ArrowUp size={14} /> أعلى</Button><Button variant="soft" type="button" onClick={moveSection.bind(null, 1)} disabled={document.sections.findIndex((item) => item.id === selectedId) === document.sections.length - 1} data-testid="button-move-section-down"><ArrowDown size={14} /> أسفل</Button><Button variant="soft" type="button" onClick={duplicateSection} data-testid="button-duplicate-section"><Copy size={14} /> تكرار</Button><Button variant="danger" type="button" onClick={deleteSection} disabled={document.sections.length <= 1} data-testid="button-delete-section"><Trash2 size={14} /> حذف</Button></div></div>}
            <div className="border-t border-[#292844] p-3"><span className="mb-2 block text-xs font-bold text-[#d8d4ed]">إضافة قسم آمن</span><div className="grid grid-cols-2 gap-1.5">{approvedTypes.map((type) => <button key={type} type="button" className="flex items-center gap-1.5 rounded-lg border border-[#302e51] bg-[#17172f] px-2 py-2 text-right text-[10px] text-[#aeb1c7] transition hover:border-[#755bd0] hover:bg-[#211b42] hover:text-[#f0eaff]" onClick={() => addSection(type)} data-testid={`button-add-section-${type}`}><Plus size={12} className="shrink-0 text-[#ae91ff]" />{typeLabels[type]}</button>)}</div></div>
          </>
        )}
      </aside>
      <section className="order-1 flex min-w-0 flex-col overflow-hidden rounded-2xl border border-[#2b2948] bg-[#e8e9f3] xl:order-2" aria-label="معاينة الصفحة">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#d4d5e2] bg-[#f8f8fc] px-3 py-2.5" dir="rtl">
          <div className="flex items-center gap-2 text-xs text-[#565a75]"><Eye size={15} className="text-[#7659dc]" /><strong data-testid="text-preview-title">المعاينة الحية</strong><span className="rounded-full bg-[#e8e4ff] px-2 py-1 text-[10px] text-[#6545c4]">مسودة</span></div>
          <div className="flex items-center gap-1 rounded-lg border border-[#dedfea] bg-white p-1">
            <button type="button" className={`flex items-center gap-1 rounded-md px-2.5 py-1.5 text-[11px] ${mode === 'desktop' ? 'bg-[#292052] text-white' : 'text-[#696d84]'}`} onClick={() => setMode('desktop')} data-testid="button-preview-desktop"><Monitor size={13} /> سطح المكتب</button>
            <button type="button" className={`flex items-center gap-1 rounded-md px-2.5 py-1.5 text-[11px] ${mode === 'mobile' ? 'bg-[#292052] text-white' : 'text-[#696d84]'}`} onClick={() => setMode('mobile')} data-testid="button-preview-mobile"><Smartphone size={13} /> الهاتف</button>
          </div>
        </div>
        <div className="min-h-[620px] flex-1 overflow-auto bg-[#dfe1eb] p-4 sm:p-7" data-testid="preview-canvas">
          <div className={`mx-auto min-h-full overflow-hidden bg-white shadow-[0_18px_50px_rgba(35,31,70,.16)] transition-all ${mode === 'mobile' ? 'w-[375px] max-w-full rounded-[25px] border-[7px] border-[#25243a]' : 'w-full rounded-xl'}`}>
            <TemplateRenderer manifest={previewManifest} assets={editor.data.assets} themeOverrides={theme} />
          </div>
        </div>
      </section>
    </div>
  );

  return (
    <DashboardShell>
      <div dir="rtl">
        <PageHead
          eyebrow="استوديو الصفحات"
          title={editor.data?.page.title ?? 'محرر الصفحة'}
          description="حرّر الأقسام والمظهر ضمن مساحة آمنة، ثم عاين التغييرات قبل النشر."
          action={
            <div className="flex flex-wrap items-center gap-2">
              <span className={`flex items-center gap-1.5 px-2 text-xs ${status === 'error' ? 'text-[#db647d]' : 'text-[#777d9b]'}`} data-testid="status-page-save">{status === 'saved' || status === 'published' ? <Check size={14} className="text-[#54bea9]" /> : status === 'saving' || status === 'publishing' ? <LoaderCircle size={14} className="animate-spin text-[#ae91ff]" /> : <span className="h-1.5 w-1.5 rounded-full bg-[#ae91ff]" />}{statusCopy(status)}</span>
              <Link href={`/dashboard/pages/${pageId}/preview`} className="dash-button dash-button-soft" data-testid="link-preview-page-draft"><Eye size={15} /> معاينة</Link>
              <Button variant="soft" onClick={save} disabled={saveDraft.isPending || publishPage.isPending || !editor.data} data-testid="button-save-page-draft">{saveDraft.isPending ? <LoaderCircle size={15} className="animate-spin" /> : <Save size={15} />} حفظ المسودة</Button>
              <Button onClick={publish} disabled={saveDraft.isPending || publishPage.isPending || !editor.data} data-testid="button-publish-page">{publishPage.isPending ? <LoaderCircle size={15} className="animate-spin" /> : <Check size={15} />} نشر الصفحة</Button>
            </div>
          }
        />
        {editor.data?.page && <div className="mb-4 flex items-center gap-2 text-xs text-[#787d98]" data-testid="text-page-path"><ChevronRight size={14} /><span>الصفحات</span><ChevronLeft size={13} /><span className="font-latin">/{editor.data.page.slug}</span></div>}
        {editorState}
      </div>
    </DashboardShell>
  );
}

export function PublicStorePage() {
  const params = useParams<{ storeSlug?: string; pageSlug?: string }>();
  const storeSlug = params.storeSlug ?? '';
  const pageSlug = params.pageSlug ?? 'home';
  const page = useGetPublicPage(storeSlug, pageSlug, { query: { retry: false, queryKey: getGetPublicPageQueryKey(storeSlug, pageSlug) } });

  if (page.isLoading) return <div className="min-h-screen bg-white p-10 text-center text-sm text-slate-500" dir="rtl">جارٍ تحميل الصفحة...</div>;
  if (page.isError || !page.data) return <div className="min-h-screen bg-white p-10 text-center text-sm text-slate-500" dir="rtl">هذه الصفحة غير متاحة حالياً.</div>;
  return (
    <main className="min-h-screen bg-white" dir="rtl" data-testid="public-page">
        <PublicPageSeo seo={page.data.seo} />
        <TemplateRenderer manifest={page.data.manifest} assets={page.data.assets} themeOverrides={page.data.theme} publicMode pageId={page.data.page.id} pixel={page.data.pixel} />
    </main>
  );
}

function safeUrl(value: string | null | undefined): string | null {
  if (!value) return null;
  try {
    const url = new URL(value, window.location.origin);
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.toString() : null;
  } catch {
    return null;
  }
}

function setMeta(attribute: 'name' | 'property', key: string, content: string) {
  let element = document.head.querySelector<HTMLMetaElement>(`meta[${attribute}="${key}"]`);
  if (!element) {
    element = document.createElement('meta');
    element.setAttribute(attribute, key);
    document.head.appendChild(element);
  }
  element.content = content;
}

function PublicPageSeo({ seo }: { seo?: NonNullable<import('@workspace/api-client-react').PublicPage['seo']> }) {
  useEffect(() => {
    if (!seo) return;
    document.title = seo.title;
    setMeta('name', 'description', seo.description);
    setMeta('name', 'robots', seo.robots);
    setMeta('property', 'og:title', seo.ogTitle);
    setMeta('property', 'og:description', seo.ogDescription);
    setMeta('property', 'og:type', 'website');
    setMeta('property', 'og:url', safeUrl(seo.canonicalUrl) ?? window.location.href);
    if (seo.ogImageUrl) setMeta('property', 'og:image', safeUrl(seo.ogImageUrl) ?? '');
    setMeta('name', 'twitter:card', seo.twitterCard);
    setMeta('name', 'twitter:title', seo.ogTitle);
    setMeta('name', 'twitter:description', seo.ogDescription);
    if (seo.ogImageUrl) setMeta('name', 'twitter:image', safeUrl(seo.ogImageUrl) ?? '');

    let canonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.rel = 'canonical';
      document.head.appendChild(canonical);
    }
    canonical.href = safeUrl(seo.canonicalUrl) ?? window.location.href;

    let structuredData = document.head.querySelector<HTMLScriptElement>('script[data-public-seo="true"]');
    if (!structuredData) {
      structuredData = document.createElement('script');
      structuredData.type = 'application/ld+json';
      structuredData.dataset.publicSeo = 'true';
      document.head.appendChild(structuredData);
    }
    structuredData.textContent = JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      name: seo.title,
      description: seo.description,
      url: safeUrl(seo.canonicalUrl) ?? window.location.href,
    });

    if (seo.faviconUrl) {
      let favicon = document.head.querySelector<HTMLLinkElement>('link[data-public-favicon="true"]');
      if (!favicon) {
        favicon = document.createElement('link');
        favicon.rel = 'icon';
        favicon.dataset.publicFavicon = 'true';
        document.head.appendChild(favicon);
      }
      favicon.href = safeUrl(seo.faviconUrl) ?? '';
    }
  }, [seo]);
  return null;
}

export function HostPublicStorePage() {
  const pageSlug = window.location.pathname.replace(/^\/+|\/+$/g, '') || 'home';
  const page = useGetPublicHostPage(pageSlug, { query: { retry: false, queryKey: getGetPublicHostPageQueryKey(pageSlug) } });

  if (page.isLoading) return <div className="min-h-screen bg-white p-10 text-center text-sm text-slate-500" dir="rtl">جارٍ تحميل الصفحة...</div>;
  if (page.isError || !page.data) return <div className="min-h-screen bg-white p-10 text-center text-sm text-slate-500" dir="rtl">هذه الصفحة غير متاحة حالياً.</div>;
  return (
    <main className="min-h-screen bg-white" dir="rtl" data-testid="public-host-page">
      <PublicPageSeo seo={page.data.seo} />
      <TemplateRenderer manifest={page.data.manifest} assets={page.data.assets} themeOverrides={page.data.theme} publicMode pageId={page.data.page.id} pixel={page.data.pixel} />
    </main>
  );
}

export function DraftPagePreview() {
  const params = useParams<{ pageId?: string }>();
  const pageId = Number(params.pageId);
  const editor = useGetPageEditor(pageId, { query: { enabled: pageId > 0, queryKey: getGetPageEditorQueryKey(pageId) } });
  const document = editor.data?.draft?.document ?? editor.data?.published?.document;
  const manifest = editor.data && document ? { ...editor.data.manifest, sections: document.sections } : null;

  if (editor.isLoading) return <div className="min-h-screen bg-white p-10 text-center text-sm text-slate-500" dir="rtl">جارٍ تحميل المعاينة...</div>;
  if (editor.isError || !editor.data || !manifest) return <div className="min-h-screen bg-white p-10 text-center text-sm text-slate-500" dir="rtl">تعذر تحميل معاينة المسودة.</div>;
  return (
    <div className="store-preview-page" dir="rtl">
      <header className="store-preview-bar">
        <Link href={`/dashboard/pages/${pageId}/editor`} className="store-preview-back" data-testid="link-preview-back-to-editor"><ChevronLeft size={16} /> العودة للمحرر</Link>
        <div><span>معاينة المسودة</span><strong>{editor.data.page.title}</strong></div>
        <span className="store-preview-safe"><Eye size={15} /> لا تظهر للعامة</span>
      </header>
      <div className="store-preview-canvas"><TemplateRenderer manifest={manifest} assets={editor.data.assets} themeOverrides={editor.data.theme} /></div>
    </div>
  );
}