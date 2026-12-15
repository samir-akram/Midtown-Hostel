import { Globe, Moon, ShieldCheck, Sun, UserCheck } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore.ts';
import { useAuth } from '../../hooks/useAuth.tsx';
import { getTranslations } from '../../i18n/translations.ts';
import { PWAInstallButton } from '../pwa/PWAInstallButton.tsx';

export function UtilityStrip() {
  const { route, locale, setLocale, theme, setTheme, currency, setCurrency, navigate } =
    useAppStore();
  const { user, isAdmin, signIn, signOut } = useAuth();
  const t = getTranslations(locale);

  const secondaryLinks = [
    { label: t.nav.gallery, route: 'gallery' as const },
    { label: t.nav.reviews, route: 'reviews' as const },
    { label: t.nav.about, route: 'about' as const },
    { label: t.nav.policies, route: 'policies' as const },
  ];

  return (
    <div className="border-b border-stone-200/70 dark:border-[#223238] bg-stone-100/70 dark:bg-[#121C20]/70">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-2 flex flex-wrap items-center justify-between gap-3 text-xs text-stone-600 dark:text-stone-300">
        <div className="flex items-center gap-3 min-w-0">
          <span className="truncate">{t.hero.kicker}</span>
          <span className="hidden lg:inline text-stone-300 dark:text-stone-700" aria-hidden="true">
            |
          </span>
          <div className="hidden lg:flex items-center gap-3">
            {secondaryLinks.map((link) => (
              <button
                key={link.route}
                type="button"
                onClick={() => navigate(link.route)}
                className={
                  route === link.route
                    ? 'font-semibold text-[#0F3D3E] dark:text-[#D4A84F] whitespace-nowrap shrink-0 cursor-pointer'
                    : 'hover:text-stone-900 dark:hover:text-white whitespace-nowrap shrink-0 cursor-pointer'
                }
              >
                {link.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <PWAInstallButton variant="strip" />

          <button
            type="button"
            onClick={() => setLocale(locale === 'en' ? 'ar' : 'en')}
            className="inline-flex items-center gap-1.5 hover:text-stone-900 dark:hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Globe className="h-3.5 w-3.5" />
            <span>{locale === 'en' ? 'العربية' : 'English'}</span>
          </button>

          <button
            type="button"
            onClick={() => setCurrency(currency === 'USD' ? 'EGP' : 'USD')}
            className="font-mono-tabular hover:text-stone-900 dark:hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            {currency === 'USD' ? 'USD ($)' : 'EGP (ج.م)'}
          </button>

          <button
            type="button"
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            aria-label="Toggle color theme"
            className="inline-flex items-center gap-1.5 hover:text-stone-900 dark:hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            {theme === 'dark' ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            <span>{theme === 'dark' ? (locale === 'ar' ? 'نهاري' : 'Light') : (locale === 'ar' ? 'ليلي' : 'Dark')}</span>
          </button>

          <span className="text-stone-300 dark:text-stone-700" aria-hidden="true">|</span>

          <button
            type="button"
            onClick={() => navigate('my-stays')}
            className="inline-flex items-center gap-1.5 hover:text-stone-900 dark:hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            <UserCheck className="h-3.5 w-3.5" />
            <span>{t.nav.myStays}</span>
          </button>

          <button
            type="button"
            onClick={() => navigate('admin')}
            className="inline-flex items-center gap-1.5 font-medium text-[#0F3D3E] dark:text-[#D4A84F] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>{isAdmin ? t.nav.admin : locale === 'ar' ? 'بوابة الإدارة' : 'Staff Portal'}</span>
          </button>

          {user ? (
            <button
              type="button"
              onClick={() => void signOut()}
              className="text-stone-500 hover:text-stone-900 dark:hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
            >
              {locale === 'ar' ? 'تسجيل خروج' : 'Sign out'}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void signIn()}
              className="font-medium text-stone-900 dark:text-stone-100 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              {locale === 'ar' ? 'تسجيل دخول' : 'Sign in'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
