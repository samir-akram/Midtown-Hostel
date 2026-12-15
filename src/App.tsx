import { useEffect, useState } from 'react';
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
import { AdminDashboard } from './features/admin/AdminDashboard.tsx';
import { applyLocaleToDom, applyThemeToDom, useAppStore } from './store/useAppStore.ts';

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

  if (route === 'admin') {
    return (
      <ErrorBoundary>
        <AdminDashboard />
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
