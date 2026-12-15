import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Menu, X } from 'lucide-react';
import { useAppStore, type AppRoute } from '../../store/useAppStore.ts';
import { getTranslations } from '../../i18n/translations.ts';
import { Button } from '../ui/button.tsx';
import { PWAInstallButton } from '../pwa/PWAInstallButton.tsx';
import { cn } from '../../lib/utils.ts';

export function Navbar() {
  const { route, locale, setLocale, theme, setTheme, currency, setCurrency, navigate } =
    useAppStore();
  const t = getTranslations(locale);
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems: { label: string; route: AppRoute }[] = [
    { label: t.nav.rooms, route: 'rooms' },
    { label: t.nav.cairoGuide, route: 'cairo-guide' },
    { label: t.nav.amenities, route: 'amenities' },
    { label: t.nav.location, route: 'location' },
    { label: t.nav.help, route: 'help' },
  ];

  const mobileNavItems: { label: string; route: AppRoute }[] = [
    { label: t.nav.rooms, route: 'rooms' },
    { label: t.nav.cairoGuide, route: 'cairo-guide' },
    { label: t.nav.amenities, route: 'amenities' },
    { label: t.nav.gallery, route: 'gallery' },
    { label: t.nav.reviews, route: 'reviews' },
    { label: t.nav.location, route: 'location' },
    { label: t.nav.help, route: 'help' },
    { label: t.nav.about, route: 'about' },
    { label: t.nav.policies, route: 'policies' },
  ];

  const handleNav = (next: AppRoute) => {
    setMobileOpen(false);
    navigate(next);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-stone-200/80 dark:border-[#223238] bg-stone-50/92 dark:bg-[#0B1215]/92 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8 h-16">
        {/* Zone 1: Single-element brand wordmark */}
        <button
          type="button"
          onClick={() => handleNav('home')}
          className="font-display text-2xl font-semibold tracking-tight text-stone-900 dark:text-stone-100 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F3D3E] rounded"
        >
          {t.brand}
        </button>

        {/* Zone 2: 5 concise single-line text nav links */}
        <nav
          aria-label="Primary"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-stone-600 dark:text-stone-300"
        >
          {navItems.map((item) => {
            const active =
              route === item.route || (item.route === 'rooms' && route === 'room-detail');
            return (
              <button
                key={item.route}
                type="button"
                onClick={() => handleNav(item.route)}
                className={cn(
                  'whitespace-nowrap shrink-0 py-1 transition-colors border-b-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F3D3E] rounded-xs',
                  active
                    ? 'border-[#0F3D3E] dark:border-[#D4A84F] text-stone-900 dark:text-stone-100'
                    : 'border-transparent hover:text-stone-900 dark:hover:text-white'
                )}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary CTA action + mobile menu button */}
        <div className="flex items-center gap-3 shrink-0">
          <Button
            type="button"
            size="sm"
            onClick={() => handleNav('book')}
            className="hidden sm:inline-flex"
          >
            {t.nav.bookStay}
          </Button>
          <button
            type="button"
            aria-label="Toggle navigation menu"
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((v) => !v)}
            className="md:hidden inline-flex items-center justify-center h-11 w-11 rounded-lg border border-stone-200 dark:border-[#223238] text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-[#18252A]"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Responsive mobile drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="md:hidden border-t border-stone-200 dark:border-[#223238] bg-stone-50 dark:bg-[#0B1215] px-4 py-4 space-y-4"
          >
            <div className="grid grid-cols-2 gap-2">
              {mobileNavItems.map((item) => (
                <button
                  key={item.route}
                  type="button"
                  onClick={() => handleNav(item.route)}
                  className={cn(
                    'min-h-[44px] px-3 rounded-lg text-start text-sm font-medium hover:bg-stone-100 dark:hover:bg-[#18252A]',
                    route === item.route
                      ? 'bg-stone-100 dark:bg-[#18252A] text-[#0F3D3E] dark:text-[#D4A84F]'
                      : 'text-stone-800 dark:text-stone-200'
                  )}
                >
                  {item.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => handleNav('my-stays')}
                className="min-h-[44px] px-3 rounded-lg text-start text-sm font-medium text-stone-800 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-[#18252A]"
              >
                {t.nav.myStays}
              </button>
              <button
                type="button"
                onClick={() => handleNav('admin')}
                className="min-h-[44px] px-3 rounded-lg text-start text-sm font-medium text-[#0F3D3E] dark:text-[#D4A84F] hover:bg-stone-100 dark:hover:bg-[#18252A]"
              >
                {t.nav.admin}
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-stone-200 dark:border-[#223238]">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setLocale(locale === 'en' ? 'ar' : 'en')}
              >
                {locale === 'en' ? 'العربية' : 'English'}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              >
                {theme === 'dark' ? 'Light Mode' : 'Dark Mode'}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setCurrency(currency === 'USD' ? 'EGP' : 'USD')}
              >
                {currency}
              </Button>
              <PWAInstallButton variant="button" />
              <Button type="button" size="sm" className="ms-auto" onClick={() => handleNav('book')}>
                {t.nav.bookStay}
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
