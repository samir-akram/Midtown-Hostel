import { MessageCircle, Phone, MapPin, Clock, Cookie } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore.ts';
import { useSiteContent } from '../../hooks/useHotelData.ts';
import { DEFAULT_SITE_CONTENT } from '../../data/seedCatalog.ts';
import { getTranslations } from '../../i18n/translations.ts';
import { PWAInstallButton } from '../pwa/PWAInstallButton.tsx';

export function Footer() {
  const {
    locale,
    setLocale,
    theme,
    setTheme,
    currency,
    setCurrency,
    setCookieDrawerOpen,
    navigate,
  } = useAppStore();
  const { data: site = DEFAULT_SITE_CONTENT } = useSiteContent();
  const t = getTranslations(locale);

  const whatsappUrl = `https://wa.me/${site.whatsappNumber.replace(/[^0-9]/g, '')}?text=${encodeURIComponent(
    'Hello New Midtown Cairo! I would like to inquire about a room stay.'
  )}`;

  return (
    <footer className="border-t border-stone-200 dark:border-[#223238] bg-stone-100/80 dark:bg-[#0B1215] text-stone-700 dark:text-stone-300 mt-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10">
          <div className="md:col-span-4 space-y-4">
            <h2 className="font-display text-3xl font-semibold text-stone-900 dark:text-stone-100">
              {t.brand}
            </h2>
            <p className="text-sm text-stone-600 dark:text-stone-400 max-w-md leading-relaxed">
              {t.footer.tagline}
            </p>
            <div className="space-y-2 text-sm pt-2">
              <div className="flex items-start gap-2.5">
                <MapPin className="h-4 w-4 mt-0.5 text-[#0F3D3E] dark:text-[#D4A84F] shrink-0" />
                <span>{locale === 'ar' ? site.addressAr : site.addressEn}</span>
              </div>
              <div className="flex items-center gap-2.5">
                <Clock className="h-4 w-4 text-[#0F3D3E] dark:text-[#D4A84F] shrink-0" />
                <span>{t.footer.hours}</span>
              </div>
            </div>
          </div>

          <div className="md:col-span-2 space-y-3">
            <h3 className="text-sm font-semibold text-stone-900 dark:text-stone-100">
              {locale === 'ar' ? 'استكشف الفندق' : 'Explore'}
            </h3>
            <ul className="space-y-2 text-sm">
              <li>
                <button type="button" onClick={() => navigate('rooms')} className="hover:underline cursor-pointer">
                  {t.nav.rooms}
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('amenities')} className="hover:underline cursor-pointer">
                  {t.nav.amenities}
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('gallery')} className="hover:underline cursor-pointer">
                  {t.nav.gallery}
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('cairo-guide')} className="hover:underline cursor-pointer">
                  {t.nav.cairoGuide}
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('reviews')} className="hover:underline cursor-pointer">
                  {t.nav.reviews}
                </button>
              </li>
            </ul>
          </div>

          <div className="md:col-span-2 space-y-3">
            <h3 className="text-sm font-semibold text-stone-900 dark:text-stone-100">
              {locale === 'ar' ? 'معلومات الضيوف' : 'Guest Info'}
            </h3>
            <ul className="space-y-2 text-sm">
              <li>
                <button type="button" onClick={() => navigate('help')} className="hover:underline cursor-pointer">
                  {t.nav.help}
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('location')} className="hover:underline cursor-pointer">
                  {t.nav.location}
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('about')} className="hover:underline cursor-pointer">
                  {t.nav.about}
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('policies')} className="hover:underline cursor-pointer">
                  {t.nav.policies}
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('my-stays')} className="hover:underline cursor-pointer">
                  {t.nav.myStays}
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('admin')} className="hover:underline text-[#0F3D3E] dark:text-[#D4A84F] cursor-pointer">
                  {t.nav.admin}
                </button>
              </li>
            </ul>
          </div>

          <div className="md:col-span-4 space-y-3">
            <h3 className="text-sm font-semibold text-stone-900 dark:text-stone-100">
              {t.footer.contact}
            </h3>
            <div className="space-y-2 text-sm font-mono-tabular">
              <div className="flex items-center gap-2">
                <Phone className="h-4 w-4 text-[#0F3D3E] dark:text-[#D4A84F]" />
                <a href={`tel:${site.phonePrimary.replace(/\s+/g, '')}`} className="hover:underline">
                  {site.phonePrimary}
                </a>
              </div>
              <div className="flex items-center gap-2">
                <Phone className="h-4 w-4 text-[#0F3D3E] dark:text-[#D4A84F]" />
                <a href={`tel:${site.phoneSecondary.replace(/\s+/g, '')}`} className="hover:underline">
                  {site.phoneSecondary}
                </a>
              </div>
            </div>
            <div className="pt-2 flex flex-wrap gap-2">
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-lg bg-[#0F3D3E] dark:bg-[#1A6365] text-white px-4 py-2 text-xs font-medium hover:opacity-95"
              >
                <MessageCircle className="h-4 w-4" />
                <span>{locale === 'ar' ? 'واتساب الاستقبال' : 'WhatsApp Reception'}</span>
              </a>
            </div>
            <div className="pt-3 flex flex-wrap items-center gap-3 text-xs text-stone-500 dark:text-stone-400">
              <button type="button" onClick={() => setLocale(locale === 'en' ? 'ar' : 'en')} className="hover:underline cursor-pointer">
                {locale === 'en' ? 'العربية' : 'English'}
              </button>
              <span aria-hidden="true">·</span>
              <button type="button" onClick={() => setCurrency(currency === 'USD' ? 'EGP' : 'USD')} className="hover:underline cursor-pointer">
                {currency}
              </button>
              <span aria-hidden="true">·</span>
              <button type="button" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} className="hover:underline cursor-pointer">
                {theme === 'dark' ? 'Light Theme' : 'Dark Theme'}
              </button>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => setCookieDrawerOpen(true)}
                className="inline-flex items-center gap-1 hover:underline cursor-pointer"
              >
                <Cookie className="h-3.5 w-3.5" />
                <span>{locale === 'ar' ? 'إعدادات الخصوصية' : 'Cookie Settings'}</span>
              </button>
              <PWAInstallButton variant="footer" />
            </div>
          </div>
        </div>

        <div className="mt-12 pt-6 border-t border-stone-200 dark:border-[#223238] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-stone-500 dark:text-stone-400">
          <p>{t.footer.copyright}</p>
          {import.meta.env.DEV && (
            <a href="/api/docs" target="_blank" rel="noopener noreferrer" className="hover:underline">
              API Reference (dev)
            </a>
          )}
        </div>
      </div>
    </footer>
  );
}
