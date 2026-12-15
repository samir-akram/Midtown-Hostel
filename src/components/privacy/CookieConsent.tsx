import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, Cookie, MapPin, ShieldCheck, SlidersHorizontal, Sparkles, X } from 'lucide-react';
import { toast } from 'sonner';
import { useAppStore } from '../../store/useAppStore.ts';
import { Button } from '../ui/button.tsx';
import { Switch } from '../ui/switch.tsx';

const EASE_OUT_EXPO: [number, number, number, number] = [0.22, 1, 0.36, 1];

export function CookieConsent() {
  const {
    route,
    locale,
    cookieConsentSaved,
    cookiePreferences,
    cookieDrawerOpen,
    setCookieDrawerOpen,
    saveCookiePreferences,
    acceptAllCookies,
    rejectOptionalCookies,
    navigate,
  } = useAppStore();

  const isAr = locale === 'ar';
  const [draftPrefs, setDraftPrefs] = useState({
    preferences: cookiePreferences.preferences,
    analytics: cookiePreferences.analytics,
    mapsEnhancements: cookiePreferences.mapsEnhancements,
  });

  useEffect(() => {
    if (cookieDrawerOpen) {
      setDraftPrefs({
        preferences: cookiePreferences.preferences,
        analytics: cookiePreferences.analytics,
        mapsEnhancements: cookiePreferences.mapsEnhancements,
      });
    }
  }, [cookieDrawerOpen, cookiePreferences]);

  useEffect(() => {
    if (!cookieDrawerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setCookieDrawerOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [cookieDrawerOpen, setCookieDrawerOpen]);

  if (route === 'admin') {
    return null;
  }

  const showBanner = !cookieConsentSaved && !cookieDrawerOpen;

  const handleSaveCustom = () => {
    saveCookiePreferences(draftPrefs);
    toast.success(
      isAr ? 'تم حفظ تفضيلات الخصوصية وملفات الارتباط' : 'Cookie & privacy preferences saved'
    );
  };

  const handleAcceptAll = () => {
    acceptAllCookies();
    toast.success(isAr ? 'تم تفعيل جميع تفضيلات الموقع' : 'All cookie preferences accepted');
  };

  const handleRejectOptional = () => {
    rejectOptionalCookies();
    toast.success(
      isAr ? 'تم الإبقاء على ملفات الارتباط الضرورية فقط' : 'Essential cookies only enabled'
    );
  };

  return (
    <>
      {/* Bottom-Center Cookie Consent Modal */}
      <AnimatePresence>
        {showBanner && (
          <motion.div
            key="cookie-bottom-center-modal"
            role="dialog"
            aria-modal="false"
            aria-label={isAr ? 'إشعار ملفات تعريف الارتباط' : 'Cookie Preferences Notice'}
            initial={{ opacity: 0, y: 24, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.98 }}
            transition={{ duration: 0.35, ease: EASE_OUT_EXPO }}
            className="fixed bottom-4 inset-x-4 z-40 flex justify-center pointer-events-none"
          >
            <div className="pointer-events-auto w-full max-w-2xl rounded-2xl border border-stone-200 dark:border-[#223238] bg-white/95 dark:bg-[#121C20]/95 backdrop-blur-md shadow-2xl shadow-stone-900/15 dark:shadow-black/60 p-5 sm:p-6 space-y-4">
              <div className="flex items-start gap-3.5">
                <div className="h-9 w-9 rounded-xl bg-[#0F3D3E]/10 dark:bg-[#D4A84F]/15 text-[#0F3D3E] dark:text-[#D4A84F] flex items-center justify-center shrink-0 mt-0.5">
                  <Cookie className="h-4 w-4" />
                </div>
                <div className="space-y-1.5 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="font-display text-xl font-semibold text-stone-900 dark:text-stone-100">
                      {isAr ? 'تفضيلات الخصوصية وملفات الارتباط' : 'Your Stay Privacy & Cookie Preferences'}
                    </h2>
                    <button
                      type="button"
                      onClick={() => navigate('policies')}
                      className="text-xs font-medium text-[#0F3D3E] dark:text-[#D4A84F] hover:underline cursor-pointer"
                    >
                      {isAr ? 'سياسات الفندق' : 'Privacy & Policies'}
                    </button>
                  </div>
                  <p className="text-xs sm:text-sm text-stone-600 dark:text-stone-300 leading-relaxed">
                    {isAr
                      ? 'نستخدم ملفات تعريف ارتباط أساسية لتأمين حجزك وتغيير اللغة، مع خيارات اختيارية لحفظ العملة وخرائط وسط القاهرة التفاعلية.'
                      : 'We use essential storage to keep your reservation session, language, and theme reliable, plus optional preferences for currency memory and interactive Cairo maps.'}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2 border-t border-stone-200/80 dark:border-[#223238]">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setCookieDrawerOpen(true)}
                  className="me-auto"
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  <span>{isAr ? 'تخصيص الإعدادات' : 'Customize'}</span>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleRejectOptional}
                >
                  {isAr ? 'الضرورية فقط' : 'Essential Only'}
                </Button>
                <Button type="button" size="sm" onClick={handleAcceptAll}>
                  <Check className="h-3.5 w-3.5" />
                  <span>{isAr ? 'قبول الكل' : 'Accept All'}</span>
                </Button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Customization Drawer */}
      <AnimatePresence>
        {cookieDrawerOpen && (
          <div
            className="fixed inset-0 z-50 flex justify-end"
            role="dialog"
            aria-modal="true"
            aria-label={isAr ? 'درج تخصيص ملفات الارتباط' : 'Customize Cookie Preferences'}
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25 }}
              onClick={() => setCookieDrawerOpen(false)}
              className="fixed inset-0 bg-black/55 backdrop-blur-xs"
            />

            <motion.aside
              initial={{ x: isAr ? '-100%' : '100%' }}
              animate={{ x: 0 }}
              exit={{ x: isAr ? '-100%' : '100%' }}
              transition={{ duration: 0.34, ease: EASE_OUT_EXPO }}
              className="relative z-10 w-full max-w-md h-full bg-white dark:bg-[#121C20] border-s border-stone-200 dark:border-[#223238] shadow-2xl flex flex-col"
            >
              {/* Drawer Header */}
              <div className="px-6 py-5 border-b border-stone-200 dark:border-[#223238] flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-xs font-medium text-[#0F3D3E] dark:text-[#D4A84F]">
                    <ShieldCheck className="h-4 w-4" />
                    <span>{isAr ? 'تحكم كامل بالخصوصية' : 'Granular Privacy Control'}</span>
                  </div>
                  <h2 className="font-display text-2xl font-semibold text-stone-900 dark:text-stone-100">
                    {isAr ? 'تخصيص ملفات الارتباط' : 'Cookie & Storage Settings'}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setCookieDrawerOpen(false)}
                  aria-label={isAr ? 'إغلاق' : 'Close'}
                  className="p-2 rounded-lg text-stone-500 hover:text-stone-900 dark:hover:text-white hover:bg-stone-100 dark:hover:bg-[#18252A] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Scrollable Categories */}
              <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
                <p className="text-xs sm:text-sm text-stone-600 dark:text-stone-400 leading-relaxed">
                  {isAr
                    ? 'اختر الفئات التي تفضل تفعيلها أثناء تصفح وحجز غرف نيو ميدتاون القاهرة. يمكنك تعديل اختيارك في أي وقت من أسفل الموقع.'
                    : 'Choose which storage categories enhance your New Midtown Cairo experience. You can revisit these preferences anytime from the footer.'}
                </p>

                {/* Essential (Always On) */}
                <div className="rounded-xl border border-stone-200 dark:border-[#223238] bg-stone-50/80 dark:bg-[#0B1215] p-4 space-y-2">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <ShieldCheck className="h-4 w-4 text-[#0F3D3E] dark:text-[#D4A84F] shrink-0" />
                      <span className="font-semibold text-sm text-stone-900 dark:text-stone-100">
                        {isAr ? 'الضرورية والأمان' : 'Strictly Necessary & Security'}
                      </span>
                    </div>
                    <Switch checked disabled aria-label="Essential cookies always active" />
                  </div>
                  <p className="text-xs text-stone-600 dark:text-stone-400 leading-relaxed">
                    {isAr
                      ? 'مطلوبة لتسجيل الدخول، حماية الحجوزات، حفظ وضع النهار/الليل، واتجاه اللغة العربية أو الإنجليزية.'
                      : 'Required for authentication, direct reservation state, theme selection, and bilingual EN/AR layout stability.'}
                  </p>
                  <p className="text-[11px] font-medium text-[#0F3D3E] dark:text-[#D4A84F]">
                    {isAr ? 'مفعّل دائماً' : 'Always Active'}
                  </p>
                </div>

                {/* Guest Preferences */}
                <div className="rounded-xl border border-stone-200 dark:border-[#223238] bg-white dark:bg-[#121C20] p-4 space-y-2">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <Sparkles className="h-4 w-4 text-[#B88A36] dark:text-[#D4A84F] shrink-0" />
                      <span className="font-semibold text-sm text-stone-900 dark:text-stone-100">
                        {isAr ? 'تفضيلات الإقامة والعملة' : 'Stay & Currency Preferences'}
                      </span>
                    </div>
                    <Switch
                      checked={draftPrefs.preferences}
                      onCheckedChange={(checked) =>
                        setDraftPrefs((prev) => ({ ...prev, preferences: checked }))
                      }
                      aria-label={isAr ? 'تفضيلات الإقامة والعملة' : 'Stay & Currency Preferences'}
                    />
                  </div>
                  <p className="text-xs text-stone-600 dark:text-stone-400 leading-relaxed">
                    {isAr
                      ? 'يحفظ العملة المفضلة (USD / EGP)، الغرف المختارة للمقارنة، وتواريخ البحث لتسهيل العودة للحجز.'
                      : 'Remembers your preferred display currency (USD/EGP), room comparison list, and travel date drafts across visits.'}
                  </p>
                </div>

                {/* Experience Analytics */}
                <div className="rounded-xl border border-stone-200 dark:border-[#223238] bg-white dark:bg-[#121C20] p-4 space-y-2">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <Cookie className="h-4 w-4 text-[#0F3D3E] dark:text-[#D4A84F] shrink-0" />
                      <span className="font-semibold text-sm text-stone-900 dark:text-stone-100">
                        {isAr ? 'تحليلات تحسين تجربة الضيوف' : 'Hospitality Experience Metrics'}
                      </span>
                    </div>
                    <Switch
                      checked={draftPrefs.analytics}
                      onCheckedChange={(checked) =>
                        setDraftPrefs((prev) => ({ ...prev, analytics: checked }))
                      }
                      aria-label={isAr ? 'تحليلات تحسين تجربة الضيوف' : 'Hospitality Experience Metrics'}
                    />
                  </div>
                  <p className="text-xs text-stone-600 dark:text-stone-400 leading-relaxed">
                    {isAr
                      ? 'تساعدنا على معرفة فئات الغرف وأدلة وسط القاهرة الأكثر إفادة للمسافرين بدون تتبع إعلاني خارجي.'
                      : 'Helps our reception team understand which room guides and FAQ answers assist travelers most—no ad tracking.'}
                  </p>
                </div>

                {/* Interactive Maps */}
                <div className="rounded-xl border border-stone-200 dark:border-[#223238] bg-white dark:bg-[#121C20] p-4 space-y-2">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <MapPin className="h-4 w-4 text-[#0F3D3E] dark:text-[#D4A84F] shrink-0" />
                      <span className="font-semibold text-sm text-stone-900 dark:text-stone-100">
                        {isAr ? 'خرائط وسط القاهرة التفاعلية' : 'Interactive Cairo Maps & Routes'}
                      </span>
                    </div>
                    <Switch
                      checked={draftPrefs.mapsEnhancements}
                      onCheckedChange={(checked) =>
                        setDraftPrefs((prev) => ({ ...prev, mapsEnhancements: checked }))
                      }
                      aria-label={isAr ? 'خرائط وسط القاهرة التفاعلية' : 'Interactive Cairo Maps & Routes'}
                    />
                  </div>
                  <p className="text-xs text-stone-600 dark:text-stone-400 leading-relaxed">
                    {isAr
                      ? 'يُحسّن تحميل خريطة Google Maps لموقع 8 جواد حسني ومسارات المشي إلى التحرير والمتحف المصري.'
                      : 'Enhances interactive Google Maps neighborhood pins and walking directions from 8 Gawad Housny to Cairo landmarks.'}
                  </p>
                </div>
              </div>

              {/* Drawer Footer */}
              <div className="px-6 py-4 border-t border-stone-200 dark:border-[#223238] bg-stone-50/80 dark:bg-[#0B1215] space-y-2.5">
                <div className="grid grid-cols-2 gap-2.5">
                  <Button type="button" variant="outline" size="sm" onClick={handleRejectOptional}>
                    {isAr ? 'الضرورية فقط' : 'Essential Only'}
                  </Button>
                  <Button type="button" variant="outline" size="sm" onClick={handleAcceptAll}>
                    {isAr ? 'قبول الكل' : 'Accept All'}
                  </Button>
                </div>
                <Button type="button" className="w-full" onClick={handleSaveCustom}>
                  <Check className="h-4 w-4" />
                  <span>{isAr ? 'حفظ التفضيلات المختارة' : 'Save Preferences'}</span>
                </Button>
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
