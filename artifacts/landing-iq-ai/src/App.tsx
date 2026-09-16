import { type ReactNode, useEffect, useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ErrorBoundary } from '@/components/error-boundary';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import NotFound from '@/pages/not-found';
import {
  ArrowLeft,
  ArrowUpRight,
  BarChart3,
  BadgeCheck,
  BrainCircuit,
  Check,
  ChevronLeft,
  Globe2,
  ImagePlus,
  LayoutTemplate,
  LogIn,
  Menu,
  MousePointer2,
  Palette,
  Play,
  Rocket,
  ShoppingBag,
  Sparkles,
  Store,
  UserPlus,
  WalletCards,
  X,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import { Route, Switch, useLocation, Router as WouterRouter } from 'wouter';
import { ClerkProvider, SignIn, SignUp, useAuth } from '@clerk/react';
import { publishableKeyFromHost } from '@clerk/react/internal';
import { setAuthTokenGetter } from '@workspace/api-client-react';
import { DashboardApp } from '@/dashboard';
import { AdminApp } from '@/admin';
import { StoreBuilderApp, StorePreviewPage } from '@/store-builder';
import { DraftPagePreview, HostPublicStorePage, PublicStorePage, StorePageEditor } from '@/page-editor';
import { AiLandingPageWizard } from '@/ai-wizard';

const queryClient = new QueryClient();

type ModalKind = 'start' | 'login' | null;

const features: { title: string; description: string; icon: LucideIcon }[] = [
  { title: 'متاجر إلكترونية جاهزة', description: 'اختر من قوالب احترافية لمتجرك وابدأ البيع خلال دقائق.', icon: ShoppingBag },
  { title: 'صفحات هبوط احترافية', description: 'أنشئ صفحات تسويقية مميزة تزيد من مبيعات منتجك.', icon: LayoutTemplate },
  { title: 'توليد الصور بالذكاء الاصطناعي', description: 'احصل على صور احترافية لمنتجك متناسقة مع هويتك.', icon: ImagePlus },
  { title: 'أدوات تسويقية متكاملة', description: 'تابع الأداء، اربط قنوات التواصل وادفع مبيعاتك للأمام.', icon: BarChart3 },
  { title: 'دعم فني دائم', description: 'نحن هنا لمساعدتك في كل خطوة من خطوات رحلتك.', icon: BadgeCheck },
];

const steps = [
  { number: '1', title: 'اختر القالب المناسب', text: 'من مكتبتنا الواسعة للقوالب' },
  { number: '2', title: 'خصص تصميمك', text: 'عدّل الألوان والنصوص والصور' },
  { number: '3', title: 'ادفع واستلم موقعك', text: 'نقوم بنشره بشكل آمن وفوري' },
  { number: '4', title: 'ابدأ البيع', text: 'وتابع أداء متجرك من لوحة التحكم' },
];

function scrollToSection(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function Brand() {
  return (
    <button className="brand-mark" onClick={() => scrollToSection('top')} data-testid="button-brand-home" aria-label="العودة إلى البداية">
      <span className="brand-symbol">ϟ</span>
      <span className="font-latin">LANDING <b>IQ</b> <em>AI</em></span>
    </button>
  );
}

function Header({ onModal }: { onModal: (kind: ModalKind) => void }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const links = [
    ['الرئيسية', 'top'],
    ['المميزات', 'features'],
    ['القوالب', 'showcase'],
    ['الأسعار', 'pricing'],
  ];
  const go = (id: string) => {
    setMenuOpen(false);
    scrollToSection(id);
  };
  return (
    <header className="nav-line" style={{ position: 'relative', zIndex: 10 }}>
      <div className="iq-shell" style={{ height: 64, display: 'flex', alignItems: 'center', justifyContent: 'space-between', direction: 'rtl' }}>
        <Brand />
        <nav className="desktop-nav" style={{ display: 'flex', alignItems: 'center', gap: 31, fontSize: 12 }} aria-label="التنقل الرئيسي">
          {links.map(([label, id], index) => (
            <button key={id} className={`nav-link ${index === 0 ? 'active' : ''}`} onClick={() => go(id)} data-testid={`link-nav-${id}`}>{label}</button>
          ))}
        </nav>
        <div className="desktop-nav" style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          <button className="nav-login" onClick={() => onModal('login')} data-testid="button-login"><LogIn size={13} /> تسجيل الدخول</button>
          <button className="nav-signup" onClick={() => onModal('start')} data-testid="button-signup">إنشاء حساب</button>
        </div>
        <button className="mobile-menu" onClick={() => setMenuOpen((value) => !value)} data-testid="button-mobile-menu" aria-label="فتح قائمة التنقل">
          {menuOpen ? <X size={19} /> : <Menu size={19} />}
        </button>
        {menuOpen && (
          <div className="mobile-panel">
            {links.map(([label, id]) => <button key={id} onClick={() => go(id)} data-testid={`mobile-nav-${id}`}>{label}</button>)}
            <button onClick={() => { setMenuOpen(false); onModal('login'); }} data-testid="mobile-login">تسجيل الدخول</button>
            <button onClick={() => { setMenuOpen(false); onModal('start'); }} data-testid="mobile-signup">إنشاء حساب</button>
          </div>
        )}
      </div>
    </header>
  );
}

function ProductMockup() {
  return (
    <div className="product-stage" aria-label="معاينة متجر LANDING IQ AI">
      <div className="stage-orb" />
      <div className="stage-orbit" />
      <div className="stage-note">
        <div><Palette /><span>تصميم احترافي<br /><small>بلمسة إبداعية</small></span></div>
        <div><Zap /><span>نشر سريع<br /><small>في دقائق</small></span></div>
        <div><BarChart3 /><span>إحصائيات دقيقة<br /><small>لمعرفة أداء متجرك</small></span></div>
      </div>
      <div className="ai-chip">AI</div>
      <div className="mock-laptop">
        <div className="laptop-lid">
          <div className="laptop-screen">
            <div className="screen-top"><div className="screen-brand"><span className="mini-mark" /> LANDING IQ AI</div><span>الرئيسية &nbsp; المنتجات &nbsp; تواصل</span></div>
            <div className="screen-body">
              <div className="screen-copy"><b>سماعات بجودة<br />عالية</b><small>استمتع بتجربة صوت استثنائية<br />وتصميم يليق بك.</small><span className="screen-cta">اطلب الآن</span></div>
              <div className="screen-product"><div className="headphone" /></div>
            </div>
          </div>
        </div>
        <div className="laptop-base" />
      </div>
      <div className="mock-phone">
        <div className="phone-notch" />
        <div className="phone-screen"><strong>سماعات بجودة عالية</strong><div className="phone-art"><div className="headphone" style={{ transform: 'scale(.57)' }} /></div><small>صوت نقي، تصميم عصري</small><span className="phone-buy">اطلب الآن</span></div>
      </div>
    </div>
  );
}

function StatsBand() {
  const stats = [
    { number: '+500', label: 'متجر تم إنشاؤه', icon: Store },
    { number: '+1,200', label: 'صفحة هبوط ناجحة', icon: Rocket },
    { number: '+3,000', label: 'عميل سعيد', icon: UserPlus },
    { number: '4.9/5', label: 'تقييم المستخدمين', icon: Sparkles },
  ];
  return (
    <section className="stats-band" aria-label="إحصائيات المنصة">
      <div className="iq-shell stats-grid">
        <div className="stat-item"><div className="stat-title"><b>كل ما تحتاجه لنجاحك في مكان واحد</b><span>ابدأ اليوم</span></div></div>
        {stats.map(({ number, label, icon: Icon }) => <div className="stat-item" key={label}><div className="stat-icon"><Icon size={17} /></div><div><span className="stat-number">{number}</span><span className="stat-label">{label}</span></div></div>)}
      </div>
    </section>
  );
}

function Features() {
  return (
    <section className="light-section features-section" id="features">
      <div className="iq-shell">
        <div className="features-header">
          <div><span className="section-kicker"><Sparkles size={15} /> أدوات صُممت للتاجر الجزائري</span><h2 className="section-title">كل الأدوات التي تحتاجها<br />لتنمو على الإنترنت</h2></div>
          <p className="section-lede">من أول فكرة إلى أول طلبية، LANDING IQ AI يختصر عليك الطريق ويمنح مشروعك حضوراً يليق به.</p>
        </div>
        <div className="feature-grid">
          {features.map(({ title, description, icon: Icon }) => <article className="feature-card" key={title}><div className="feature-icon"><Icon size={21} /></div><h3>{title}</h3><p>{description}</p></article>)}
        </div>
      </div>
    </section>
  );
}

function Steps() {
  return (
    <section className="light-section steps-section">
      <div className="iq-shell">
        <div className="steps-panel" id="how-it-works">
          <div className="steps-panel-header"><span className="section-kicker">بسيط، سريع، وفعّال</span><h2 className="section-title">كيف تعمل المنصة؟</h2></div>
          <div className="steps-row">{steps.map((step) => <div className="step" key={step.number}><div className="step-number">{step.number}</div><h3>{step.title}</h3><p>{step.text}</p></div>)}</div>
        </div>
      </div>
    </section>
  );
}

function Showcase() {
  return (
    <section className="showcase-section" id="showcase">
      <div className="iq-shell showcase-grid">
        <div className="dashboard-art" aria-label="معاينة لوحة تحكم التاجر">
          <div className="dashboard-bar"><i /><i /><i /></div>
          <div className="dashboard-content">
            <div className="dashboard-side"><span /><span /><span /><span /><span /></div>
            <div className="dashboard-main"><h4>نظرة عامة على متجرك</h4><div className="dash-summary"><div className="dash-box"><small>الطلبات</small><b>248</b></div><div className="dash-box"><small>الزيارات</small><b>8,420</b></div><div className="dash-box"><small>التحويل</small><b>4.8%</b></div></div><div className="dash-chart"><small style={{ color: '#8991a4', fontSize: 8 }}>أداء المتجر هذا الشهر</small><div className="chart-line" /></div></div>
          </div>
        </div>
        <div className="showcase-copy"><span className="section-kicker"><BrainCircuit size={15} /> ذكاء يعمل لصالحك</span><h2 className="section-title">لا تبنِ صفحة فقط.<br /><strong style={{ color: '#a783ff' }}>ابنِ آلة مبيعات.</strong></h2><p className="section-lede">يحلل الذكاء الاصطناعي منتجك، يقترح أفضل الألوان، يكتب النصوص التي تقنع، ويرتب كل شيء في صفحة جاهزة للبيع.</p><ul className="showcase-list"><li><Check size={17} /> محتوى عربي واضح يناسب جمهورك</li><li><Check size={17} /> صفحة طلب جزائرية مهيأة للتحويل</li><li><Check size={17} /> إحصائيات تساعدك على اتخاذ القرار</li></ul><button className="ghost-button" style={{ marginTop: 25 }} onClick={() => scrollToSection('pricing')} data-testid="button-showcase-pricing">اكتشف الخطط <ArrowLeft size={16} /></button></div>
      </div>
    </section>
  );
}

function Pricing({ onStart }: { onStart: () => void }) {
  return (
    <section className="pricing-section" id="pricing">
      <div className="iq-shell">
        <div style={{ textAlign: 'center', direction: 'rtl' }}><span className="section-kicker">أسعار واضحة بلا مفاجآت</span><h2 className="section-title">ابدأ صغيراً، وانمُ بثقة</h2><p className="section-lede" style={{ margin: '10px auto 0', maxWidth: 460 }}>ادفع مقابل ما تحتاجه، واحتفظ بالتحكم الكامل في رصيدك وعملياتك.</p></div>
        <div className="pricing-layout">
          <div className="price-card featured"><h3>صفحة هبوط بالذكاء الاصطناعي</h3><p>كل ما تحتاجه لإطلاق منتج واحد بسرعة.</p><div className="price"><b>800</b><span>دج / إنشاء</span></div><ul className="price-list"><li><Check size={15} /> تحليل صور المنتج والكتابة تلقائياً</li><li><Check size={15} /> صفحة طلب جزائرية جاهزة</li><li><Check size={15} /> رابط مستقل ومشاركة فورية</li></ul><button className="primary-button full-button" onClick={onStart} data-testid="button-price-landing">ابدأ بإنشاء صفحتك <ArrowLeft size={16} /></button></div>
          <div className="price-card"><h3>متجر إلكتروني كامل</h3><p>قالب جاهز قابل للتخصيص لكل منتجاتك.</p><div className="price"><b>2,000</b><span>دج / إنشاء</span></div><ul className="price-list"><li><Check size={15} /> اختر قالباً من مكتبة متنوعة</li><li><Check size={15} /> منتجات وطلبات في لوحة واحدة</li><li><Check size={15} /> إبقاء منشور بـ 990 دج</li></ul><button className="ghost-button full-button" onClick={onStart} data-testid="button-price-store">استكشف المتاجر <ArrowLeft size={16} /></button></div>
        </div>
      </div>
    </section>
  );
}

function Home() {
  const [, setLocation] = useLocation();
  const goToAuth = (kind: ModalKind) => {
    if (kind) setLocation(kind === 'login' ? '/sign-in' : '/sign-up');
  };
  return (
    <div className="iq-page" dir="rtl" id="top">
      <div className="hero-surface">
        <Header onModal={goToAuth} />
        <main className="iq-shell hero-grid">
          <div className="hero-copy">
            <span className="eyebrow"><span className="eyebrow-dot" /> منصة صناعة المتاجر والمواقع الذكية</span>
            <h1 className="hero-title">أنشئ متجرك الإلكتروني<br />أو صفحتك التسويقية <strong>بسهولة</strong></h1>
            <p className="hero-lede">مع LANDING IQ AI، يمكنك إنشاء متجر إلكتروني أو صفحة هبوط احترافية لمنتجك، باستخدام قوالب جاهزة وأدوات ذكية، بدون خبرة تقنية.</p>
            <div className="hero-actions"><button className="primary-button" onClick={() => goToAuth('start')} data-testid="button-hero-start">ابدأ الآن <ArrowLeft size={17} /></button><button className="ghost-button" onClick={() => scrollToSection('how-it-works')} data-testid="button-hero-how"><Play size={15} /> كيف تعمل المنصة؟</button></div>
            <div className="trust-row"><span><Check size={15} /> بدون تعقيد</span><span><Check size={15} /> تصاميم عصرية</span><span><Check size={15} /> دعم مستمر</span></div>
          </div>
          <ProductMockup />
        </main>
      </div>
      <StatsBand />
      <Features />
      <Steps />
      <Showcase />
      <Pricing onStart={() => goToAuth('start')} />
      <footer className="footer"><div className="iq-shell footer-main"><div><div className="footer-brand"><span>ϟ</span> LANDING IQ AI</div><p className="footer-copy">أدوات ذكية تساعد التاجر الجزائري على البيع أكثر.</p></div><ul className="footer-links"><li><button onClick={() => scrollToSection('features')} data-testid="footer-features">المميزات</button></li><li><button onClick={() => scrollToSection('showcase')} data-testid="footer-showcase">كيف نساعدك</button></li><li><button onClick={() => goToAuth('login')} data-testid="footer-login">دخول التجار</button></li><li><button onClick={() => goToAuth('start')} data-testid="footer-contact">ابدأ الآن</button></li></ul><span className="font-latin" style={{ fontSize: 11, color: '#697891' }}>© 2025 LANDING IQ AI</span></div></footer>
    </div>
  );
}

function Router() {
  const basePath = import.meta.env.BASE_URL.replace(/\/$/, '');
  const [location, setLocation] = useLocation();
  const { isLoaded, isSignedIn } = useAuth();
  if (!isLoaded) return <div className="auth-loading"><div className="auth-loading-mark">ϟ</div><span>جارٍ تجهيز مساحة العمل...</span></div>;
  const hostname = window.location.hostname.toLowerCase();
  const configuredPublicHosts = String(import.meta.env.VITE_PUBLIC_HOSTS ?? '').split(',').map((host) => host.trim().toLowerCase()).filter(Boolean);
  const isLocalHost = hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '::1' || hostname.endsWith('.replit.dev') || hostname.endsWith('.replit.app');
  const isPublicHost = !isLocalHost && (hostname.endsWith('.landingiq.store') || configuredPublicHosts.includes(hostname) || (!hostname.includes('landingiq') && hostname !== 'www.landingiq.store'));
  const isPublicPath = location === '/' || (!location.startsWith('/dashboard') && !location.startsWith('/admin') && !location.startsWith('/sign-in') && !location.startsWith('/sign-up') && !location.startsWith('/preview'));
  if (isPublicHost) {
    return <ErrorBoundary resetKey={location}>{isPublicPath ? <HostPublicStorePage /> : <NotFound />}</ErrorBoundary>;
  }
  return <ErrorBoundary resetKey={location}><Switch>
    <Route path="/" component={() => isSignedIn ? <DashboardApp /> : <Home />} />
    <Route path="/sign-in/*?" component={() => <div className="auth-page"><SignIn routing="path" path={`${basePath}/sign-in`} signUpUrl={`${basePath}/sign-up`} forceRedirectUrl={`${basePath}/dashboard`} /></div>} />
    <Route path="/sign-up/*?" component={() => <div className="auth-page"><SignUp routing="path" path={`${basePath}/sign-up`} signInUrl={`${basePath}/sign-in`} forceRedirectUrl={`${basePath}/dashboard`} /></div>} />
    <Route path="/p/:storeSlug/:pageSlug?" component={() => <PublicStorePage />} />
    <Route path="/preview/store/:storeId" component={() => isSignedIn ? <StorePreviewPage /> : <SignInRedirect setLocation={setLocation} />} />
    <Route path="/dashboard/stores/new" component={() => isSignedIn ? <StoreBuilderApp /> : <SignInRedirect setLocation={setLocation} />} />
    <Route path="/dashboard/stores/:storeId/settings" component={() => isSignedIn ? <StoreBuilderApp /> : <SignInRedirect setLocation={setLocation} />} />
    <Route path="/dashboard/stores/:storeId/theme" component={() => isSignedIn ? <StoreBuilderApp /> : <SignInRedirect setLocation={setLocation} />} />
    <Route path="/dashboard/stores/:storeId" component={() => isSignedIn ? <StoreBuilderApp /> : <SignInRedirect setLocation={setLocation} />} />
    <Route path="/dashboard/stores" component={() => isSignedIn ? <StoreBuilderApp /> : <SignInRedirect setLocation={setLocation} />} />
     <Route path="/dashboard/landing-pages/new" component={() => isSignedIn ? <AiLandingPageWizard /> : <SignInRedirect setLocation={setLocation} />} />
    <Route path="/dashboard/pages/:pageId/preview" component={() => isSignedIn ? <DraftPagePreview /> : <SignInRedirect setLocation={setLocation} />} />
    <Route path="/dashboard/pages/:pageId/editor" component={() => isSignedIn ? <StorePageEditor /> : <SignInRedirect setLocation={setLocation} />} />
    <Route path="/dashboard" component={() => isSignedIn ? <DashboardApp /> : <SignInRedirect setLocation={setLocation} />} />
    <Route path="/dashboard/:rest*" component={() => isSignedIn ? <DashboardApp /> : <SignInRedirect setLocation={setLocation} />} />
     <Route path="/admin" component={() => isSignedIn ? <AdminApp /> : <SignInRedirect setLocation={setLocation} />} />
     <Route path="/admin/:rest*" component={() => isSignedIn ? <AdminApp /> : <SignInRedirect setLocation={setLocation} />} />
    <Route component={NotFound} />
  </Switch></ErrorBoundary>;
}

function SignInRedirect({ setLocation }: { setLocation: (to: string) => void }) {
  useEffect(() => { setLocation('/sign-in'); }, [setLocation]);
  return <div className="auth-loading"><div className="auth-loading-mark">ϟ</div><span>يتم تحويلك إلى تسجيل الدخول...</span></div>;
}

function AuthTokenBridge() {
  const { getToken } = useAuth();
  useEffect(() => {
    setAuthTokenGetter(() => getToken());
  }, [getToken]);
  return null;
}

function App() {
  const clerkPubKey = publishableKeyFromHost(window.location.hostname, import.meta.env.VITE_CLERK_PUBLISHABLE_KEY);
  const clerkProxyUrl = import.meta.env.VITE_CLERK_PROXY_URL;
  const basePath = import.meta.env.BASE_URL.replace(/\/$/, '');
  return <ClerkProvider publishableKey={clerkPubKey} proxyUrl={clerkProxyUrl} signInUrl={`${basePath}/sign-in`} signUpUrl={`${basePath}/sign-up`} appearance={{
    variables: { colorPrimary: '#7659dc', colorBackground: '#111d36', colorForeground: '#eef1ff', colorMutedForeground: '#9da9c2', colorInput: '#0b162c', colorInputForeground: '#eef1ff', colorNeutral: '#35466a', fontFamily: 'Tajawal, sans-serif', borderRadius: '0.7rem' },
    elements: { cardBox: 'bg-[#111d36] rounded-2xl w-[440px] max-w-full overflow-hidden', card: '!shadow-none !border-0 !bg-transparent', footer: '!shadow-none !border-0 !bg-transparent', headerTitle: 'text-white', headerSubtitle: 'text-[#a7b3c9]', formFieldLabel: 'text-[#cbd3e4]', footerActionLink: 'text-[#a984ff]', footerActionText: 'text-[#9da9c2]', dividerText: 'text-[#9da9c2]', formButtonPrimary: 'bg-[#7659dc] hover:bg-[#876be8]', formFieldInput: 'bg-[#0b162c] text-white border-[#35466a]', socialButtonsBlockButton: 'bg-[#182644] border-[#35466a] text-white' },
  }}><QueryClientProvider client={queryClient}><TooltipProvider><AuthTokenBridge /><WouterRouter base={basePath}><Router /></WouterRouter><Toaster /></TooltipProvider></QueryClientProvider></ClerkProvider>;
}

export default App;
