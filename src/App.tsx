import { lazy, Suspense, useEffect, useState } from 'react';
import { AnimatePresence, MotionConfig } from 'motion/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'sonner';
import { FirebaseProvider } from './hooks/useAuth.tsx';
import { ErrorBoundary } from './components/layout/ErrorBoundary.tsx';
import { Navbar } from './components/layout/Navbar.tsx';
import { UtilityStrip } from './components/layout/UtilityStrip.tsx';
import { Footer } from './components/layout/Footer.tsx';
import { EditorialPageTransition } from './components/ui/editorial-motion.tsx';
import { CookieConsent } from './components/privacy/CookieConsent.tsx';
import { OfflineIndicator } from './components/pwa/OfflineIndicator.tsx';
import { HomePage } from './features/public/HomePage.tsx';
import { RoomsPage } from './features/public/RoomsPage.tsx';
import { RoomDetailPage } from './features/public/RoomDetailPage.tsx';
import { BookingPage } from './features/booking/BookingPage.tsx';
import { MyStaysPage } from './features/booking/MyStaysPage.tsx';
import {
  AmenitiesPage,
  GalleryPage,
  LocationContactPage,
  ReviewsPage,
} from './features/public/SecondaryPages.tsx';
import { HelpCenterPage } from './features/public/HelpCenterPage.tsx';
import {
  AboutPage,
  CairoGuidePage,
  PoliciesPage,
} from './features/public/GuidesAndStoryPages.tsx';
import { RoomCompareModal } from './features/public/RoomCompareModal.tsx';
import { applyLocaleToDom, applyThemeToDom, useAppStore } from './store/useAppStore.ts';

// The operations dashboard is behind the #admin route and needs a signed-in admin, so it
// is split out of the first load instead of shipping to every guest.
const AdminDashboard = lazy(() =>
  import('./features/admin/AdminDashboard.tsx').then((module) => ({
    default: module.AdminDashboard,
  }))
);

// Per-route titles and descriptions. Hash routing means one document, so the head has to
// be updated on navigation; search engines and shared links read whichever page is open.
const ROUTE_META: Record<string, { title: [string, string]; description: [string, string] }> = {
  home: {
    title: ['New Midtown Cairo — Boutique Stay in Downtown Cairo', 'نيو ميدتاون القاهرة — إقامة بوتيك في وسط البلد'],
    description: [
      'Rooms with balconies, terrace breakfast and 24-hour reception at 8 Gawad Housny, Downtown Cairo, steps from Tahrir Square.',
      'غرف بشرفات وإفطار على التراس واستقبال 24 ساعة في 8 شارع جواد حسني، وسط البلد، على بعد خطوات من ميدان التحرير.',
    ],
  },
  rooms: {
    title: ['Rooms & Rates — New Midtown Cairo', 'الغرف والأسعار — نيو ميدتاون القاهرة'],
    description: [
      'Seven room types from $28 a night with balcony, fireplace and city-view options, booked direct with no platform fee.',
      'سبعة أنواع غرف تبدأ من 28 دولاراً في الليلة، بخيارات شرفة ومدفأة وإطلالة على المدينة، بالحجز المباشر بدون عمولة.',
    ],
  },
  book: {
    title: ['Book Your Stay — New Midtown Cairo', 'احجز إقامتك — نيو ميدتاون القاهرة'],
    description: [
      'Check live availability and reserve a room directly. Pay at the property on arrival, free cancellation up to 24 hours before check-in.',
      'تحقق من الإتاحة واحجز غرفتك مباشرة. الدفع في الفندق عند الوصول، وإلغاء مجاني حتى 24 ساعة قبل الوصول.',
    ],
  },
  location: {
    title: ['Location & Contact — New Midtown Cairo', 'الموقع والتواصل — نيو ميدتاون القاهرة'],
    description: [
      '8 Gawad Housny, 4th floor, Downtown Cairo. Directions from Cairo Airport, metro and Ramses station, plus direct WhatsApp contact.',
      '8 شارع جواد حسني، الطابق الرابع، وسط البلد، القاهرة. طرق الوصول من المطار والمترو ومحطة رمسيس، وتواصل مباشر على واتساب.',
    ],
  },
  amenities: {
    title: ['Amenities — New Midtown Cairo', 'المرافق — نيو ميدتاون القاهرة'],
    description: [
      'Terrace breakfast, free WiFi, air conditioning and 24-hour front desk in Downtown Cairo.',
      'إفطار على التراس، واي فاي مجاني، تكييف واستقبال 24 ساعة في وسط البلد.',
    ],
  },
  gallery: {
    title: ['Gallery — New Midtown Cairo', 'المعرض — نيو ميدتاون القاهرة'],
    description: ['Rooms, terrace and breakfast at New Midtown in Downtown Cairo.', 'الغرف والتراس والإفطار في نيو ميدتاون بوسط البلد.'],
  },
  reviews: {
    title: ['Guest Reviews — New Midtown Cairo', 'تقييمات الضيوف — نيو ميدتاون القاهرة'],
    description: ['What guests say about staying at New Midtown in Downtown Cairo.', 'ما يقوله الضيوف عن الإقامة في نيو ميدتاون بوسط البلد.'],
  },
  policies: {
    title: ['House Rules & Policies — New Midtown Cairo', 'الشروط والسياسات — نيو ميدتاون القاهرة'],
    description: [
      'Check-in 15:00, check-out 11:00, free cancellation up to 24 hours before arrival, and payment at the property.',
      'الوصول 15:00، المغادرة 11:00، إلغاء مجاني حتى 24 ساعة قبل الوصول، والدفع في الفندق.',
    ],
  },
};

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

function AppShell() {
  const { route, selectedRoomSlug, theme, locale } = useAppStore();

  useEffect(() => {
    applyThemeToDom(theme);
  }, [theme]);

  useEffect(() => {
    applyLocaleToDom(locale);
  }, [locale]);

  useEffect(() => {
    const meta = ROUTE_META[route];
    if (!meta) return;
    const index = locale === 'ar' ? 1 : 0;
    document.title = meta.title[index];
    const setMeta = (selector: string, attr: string, value: string) => {
      const el = document.head.querySelector(selector);
      if (el) el.setAttribute(attr, value);
    };
    setMeta('meta[name="description"]', 'content', meta.description[index]);
    setMeta('meta[property="og:title"]', 'content', meta.title[index]);
    setMeta('meta[property="og:description"]', 'content', meta.description[index]);
    setMeta('meta[name="twitter:title"]', 'content', meta.title[index]);
    setMeta('meta[name="twitter:description"]', 'content', meta.description[index]);
  }, [route, locale]);

  if (route === 'admin') {
    return (
      <ErrorBoundary>
        <Suspense
          fallback={
            <div className="p-10 text-sm text-stone-500 dark:text-stone-400">
              Loading operations…
            </div>
          }
        >
          <AdminDashboard />
        </Suspense>
      </ErrorBoundary>
    );
  }

  const pageKey = route === 'room-detail' ? `${route}:${selectedRoomSlug ?? ''}` : route;

  return (
    <div className="min-h-screen flex flex-col bg-stone-50 dark:bg-[#0B1215] text-stone-900 dark:text-stone-100 transition-colors duration-200">
      <Navbar />
      <UtilityStrip />
      <main className="flex-1">
        <ErrorBoundary>
          <AnimatePresence mode="wait">
            <EditorialPageTransition routeKey={pageKey}>
              {route === 'home' && <HomePage />}
              {route === 'rooms' && <RoomsPage />}
              {route === 'room-detail' && <RoomDetailPage />}
              {route === 'book' && <BookingPage />}
              {route === 'amenities' && <AmenitiesPage />}
              {route === 'gallery' && <GalleryPage />}
              {route === 'reviews' && <ReviewsPage />}
              {route === 'location' && <LocationContactPage />}
              {route === 'help' && <HelpCenterPage />}
              {route === 'cairo-guide' && <CairoGuidePage />}
              {route === 'about' && <AboutPage />}
              {route === 'policies' && <PoliciesPage />}
              {route === 'my-stays' && <MyStaysPage />}
            </EditorialPageTransition>
          </AnimatePresence>
        </ErrorBoundary>
      </main>
      <RoomCompareModal />
      <Footer />
    </div>
  );
}

export default function App() {
  const [quotaExceeded, setQuotaExceeded] = useState(false);

  useEffect(() => {
    const handleQuota = () => setQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handleQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', handleQuota);
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <FirebaseProvider>
        {quotaExceeded && (
          <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
            <span>
              Google Maps Platform quota reached. If you are the app owner, visit{' '}
              <a
                href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
                target="_blank"
                rel="noopener noreferrer"
                className="underline font-semibold text-amber-950 hover:text-amber-800"
              >
                maps developer site
              </a>{' '}
              for instructions to update your account.
            </span>
          </div>
        )}
        <MotionConfig reducedMotion="user">
          <AppShell />
          <CookieConsent />
          <OfflineIndicator />
        </MotionConfig>
        <Toaster position="bottom-right" richColors />
      </FirebaseProvider>
    </QueryClientProvider>
  );
}
