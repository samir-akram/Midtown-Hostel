import { motion } from 'motion/react';
import {
  ArrowRight,
  BedDouble,
  Coffee,
  Compass,
  HelpCircle,
  MessageCircle,
  ShieldCheck,
  Star,
  Sun,
  Users,
  Wifi,
} from 'lucide-react';
import { addDays, format, parseISO } from 'date-fns';
import { useAppStore } from '../../store/useAppStore.ts';
import { useApprovedReviews, useRooms, useSiteContent } from '../../hooks/useHotelData.ts';
import { DEFAULT_SITE_CONTENT, HOTEL_IMAGES } from '../../data/seedCatalog.ts';
import { getTranslations } from '../../i18n/translations.ts';
import { formatMoney } from '../../lib/utils.ts';
import { Button } from '../../components/ui/button.tsx';
import { CustomSelect } from '../../components/ui/select.tsx';
import { DatePicker } from '../../components/ui/date-picker.tsx';
import { AnimatedRoomCard } from '../../components/ui/room-card-motion.tsx';
import { EDITORIAL_EASE, EditorialCard, EditorialReveal } from '../../components/ui/editorial-motion.tsx';
import { SafeImage } from '../../components/layout/SafeImage.tsx';
import { DowntownCairoMap } from './DowntownCairoMap.tsx';
import { nightlyPriceUsd } from '../../lib/pricing.ts';
import { buildWhatsAppUrl } from '../../lib/contact.ts';

export function HomePage() {
  const { locale, currency, bookingDraft, updateBookingDraft, navigate } = useAppStore();
  const { data: rooms = [] } = useRooms();
  const { data: site = DEFAULT_SITE_CONTENT } = useSiteContent();
  const { data: reviews = [] } = useApprovedReviews();
  const t = getTranslations(locale);

  const featuredRooms = rooms.filter((r) => r.featured).slice(0, 4);
  const whatsappUrl = buildWhatsAppUrl(site.whatsappNumber, 'Hello New Midtown Cairo! I would like to check room availability.');

  const handleHeroSearch = (e: React.FormEvent) => {
    e.preventDefault();
    navigate('rooms');
  };

  const guestOptions = [1, 2, 3, 4].map((count) => ({
    value: String(count),
    label: `${count} ${t.rooms.guests}`,
  }));

  const handleCheckInChange = (nextCheckIn: string) => {
    if (nextCheckIn >= bookingDraft.checkOut) {
      const nextOut = format(addDays(parseISO(nextCheckIn), 1), 'yyyy-MM-dd');
      updateBookingDraft({ checkIn: nextCheckIn, checkOut: nextOut });
    } else {
      updateBookingDraft({ checkIn: nextCheckIn });
    }
  };

  return (
    <div className="space-y-20 pb-8">
      {/* 1. Editorial Hero */}
      <section className="relative overflow-hidden border-b border-stone-200 dark:border-[#223238]">
        <div className="relative min-h-[540px] lg:min-h-[620px] flex items-end overflow-hidden">
          <motion.div
            initial={{ scale: 1.05 }}
            animate={{ scale: 1 }}
            transition={{ duration: 1.15, ease: EDITORIAL_EASE }}
            className="absolute inset-0 will-change-transform"
          >
            <SafeImage
              src={HOTEL_IMAGES.heroTerrace}
              alt="New Midtown Cairo sunlit terrace overlooking Downtown Cairo"
              className="h-full w-full object-cover"
              priority
            />
          </motion.div>
          <div
            className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/45 to-black/25"
            aria-hidden="true"
          />

          <div className="relative z-10 mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
            <div className="max-w-3xl space-y-5 text-white">
              <motion.p
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, delay: 0.05, ease: EDITORIAL_EASE }}
                className="text-xs sm:text-sm font-medium text-[#E5C17B] tracking-wide"
              >
                {locale === 'ar' ? site.addressAr : site.addressEn}
              </motion.p>

              <motion.h1
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.52, delay: 0.12, ease: EDITORIAL_EASE }}
                className="font-display font-semibold tracking-tight text-balance leading-[1.08]"
                style={{ fontSize: 'clamp(2.25rem, 4.3vw, 3.85rem)' }}
              >
                {locale === 'ar' ? site.heroTitleAr : site.heroTitleEn}
              </motion.h1>

              <motion.p
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.48, delay: 0.2, ease: EDITORIAL_EASE }}
                className="text-sm sm:text-base text-stone-200 max-w-2xl leading-relaxed"
              >
                {locale === 'ar' ? site.heroSubtitleAr : site.heroSubtitleEn}
              </motion.p>

              <motion.div
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, delay: 0.28, ease: EDITORIAL_EASE }}
                className="flex flex-wrap items-center gap-4 pt-2"
              >
                <Button
                  type="button"
                  size="lg"
                  variant="gold"
                  onClick={() => navigate('book')}
                >
                  <span>{t.hero.ctaPrimary}</span>
                  <ArrowRight className="h-4 w-4 rtl:rotate-180" />
                </Button>
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 min-h-[46px] px-5 rounded-lg border border-white/35 bg-black/30 text-white text-sm font-medium hover:bg-black/50 transition-colors"
                >
                  <MessageCircle className="h-4 w-4" />
                  <span>{t.hero.ctaSecondary}</span>
                </a>
              </motion.div>

              <motion.p
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.45, delay: 0.36 }}
                className="text-xs text-stone-300 pt-1"
              >
                {t.hero.ratingLine} <span className="mx-1.5" aria-hidden="true">·</span> {t.hero.checkTimes}
              </motion.p>
            </div>
          </div>
        </div>

        {/* Full-Width Availability Search Strip below hero */}
        <div className="bg-white dark:bg-[#121C20] border-t border-stone-200 dark:border-[#223238]">
          <form
            onSubmit={handleHeroSearch}
            className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-end"
          >
            <div>
              <label className="block text-xs font-medium text-stone-500 dark:text-stone-400 mb-1.5">
                {t.hero.checkIn}
              </label>
              <DatePicker
                value={bookingDraft.checkIn}
                onChange={handleCheckInChange}
                locale={locale}
                ariaLabel={t.hero.checkIn}
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-stone-500 dark:text-stone-400 mb-1.5">
                {t.hero.checkOut}
              </label>
              <DatePicker
                value={bookingDraft.checkOut}
                onChange={(val) => updateBookingDraft({ checkOut: val })}
                minDate={format(addDays(parseISO(bookingDraft.checkIn), 1), 'yyyy-MM-dd')}
                locale={locale}
                ariaLabel={t.hero.checkOut}
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-stone-500 dark:text-stone-400 mb-1.5">
                {t.hero.guests}
              </label>
              <CustomSelect
                value={String(bookingDraft.guestsCount)}
                onValueChange={(val) => updateBookingDraft({ guestsCount: Number(val) })}
                options={guestOptions}
                dir={locale === 'ar' ? 'rtl' : 'ltr'}
                icon={<Users className="h-4 w-4" />}
                ariaLabel={t.hero.guests}
              />
            </div>

            <Button type="submit" size="lg" className="w-full">
              {t.hero.searchAction}
            </Button>
          </form>
        </div>
      </section>

      {/* 2. Featured Rooms */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-8">
        <EditorialReveal>
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-2 max-w-2xl">
              <h2 className="font-display text-3xl sm:text-4xl font-semibold text-stone-900 dark:text-stone-100 text-balance">
                {t.sections.featuredTitle}
              </h2>
              <p className="text-sm sm:text-base text-stone-600 dark:text-stone-400">
                {t.sections.featuredSub}
              </p>
            </div>
            <Button type="button" variant="outline" onClick={() => navigate('rooms')}>
              {t.sections.viewAllRooms}
            </Button>
          </div>
        </EditorialReveal>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {featuredRooms.map((room, index) => {
            const nightly = nightlyPriceUsd(room.basePriceUsd, site.seasonalMultiplier);
            const roomTitle = locale === 'ar' ? room.nameAr : room.nameEn;
            return (
              <AnimatedRoomCard
                key={room.id}
                index={index}
                mode="scroll"
                imageSrc={room.images[0]}
                imageAlt={roomTitle}
                onImageClick={() => navigate('room-detail', room.slug)}
              >
                <div className="p-6 flex flex-col flex-1 justify-between gap-5">
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500 dark:text-stone-400 font-mono-tabular">
                      <span>{room.sizeSqm} {t.rooms.sqm}</span>
                      <span aria-hidden="true">·</span>
                      <span>{t.rooms.upTo} {room.maxGuests} {t.rooms.guests}</span>
                      {room.hasBalcony && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{locale === 'ar' ? 'شرفة خاصة' : 'Balcony'}</span>
                        </>
                      )}
                      {room.hasFireplace && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{locale === 'ar' ? 'مدفأة' : 'Fireplace'}</span>
                        </>
                      )}
                    </div>

                    <h3 className="font-display text-2xl font-semibold text-stone-900 dark:text-stone-100">
                      {roomTitle}
                    </h3>

                    <p className="text-sm text-stone-600 dark:text-stone-400 line-clamp-2 leading-relaxed">
                      {locale === 'ar' ? room.descriptionAr : room.descriptionEn}
                    </p>
                  </div>

                  <div className="pt-4 border-t border-stone-200 dark:border-[#223238] flex items-center justify-between gap-4">
                    <div>
                      <span className="text-xl font-semibold font-mono-tabular text-stone-900 dark:text-stone-100">
                        {formatMoney(nightly, currency, site.egpPerUsd, locale)}
                      </span>
                      <span className="text-xs text-stone-500 dark:text-stone-400 ms-1">
                        {t.rooms.perNight}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => navigate('room-detail', room.slug)}
                      >
                        {t.rooms.viewDetails}
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => {
                          updateBookingDraft({ roomId: room.id });
                          navigate('book');
                        }}
                      >
                        {t.rooms.bookNow}
                      </Button>
                    </div>
                  </div>
                </div>
              </AnimatedRoomCard>
            );
          })}
        </div>
      </section>

      {/* 3. Hospitality & Terrace Breakfast Split */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <EditorialReveal className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-6 group rounded-xl overflow-hidden border border-stone-200 dark:border-[#223238] min-h-[340px]">
            <SafeImage
              src={HOTEL_IMAGES.cairoBreakfast}
              alt="Fresh Egyptian breakfast on the New Midtown terrace"
              className="h-full w-full lg:h-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]"
            />
          </div>

          <div className="lg:col-span-6 flex flex-col justify-between gap-8 py-2">
            <div className="space-y-4">
              <h2 className="font-display text-3xl sm:text-4xl font-semibold text-stone-900 dark:text-stone-100 text-balance">
                {t.sections.whyTitle}
              </h2>
              <p className="text-sm sm:text-base text-stone-600 dark:text-stone-400 leading-relaxed">
                {t.sections.whySub}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-4 border-t border-stone-200 dark:border-[#223238]">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 text-sm font-semibold text-stone-900 dark:text-stone-100">
                  <Coffee className="h-4 w-4 text-[#B88A36] dark:text-[#D4A84F]" />
                  <span>{locale === 'ar' ? 'إفطار مصري طازج' : 'Complimentary Breakfast'}</span>
                </div>
                <p className="text-xs text-stone-600 dark:text-stone-400 leading-relaxed">
                  {t.sections.breakfastDesc}
                </p>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center gap-2 text-sm font-semibold text-stone-900 dark:text-stone-100">
                  <ShieldCheck className="h-4 w-4 text-[#0F3D3E] dark:text-[#D4A84F]" />
                  <span>{locale === 'ar' ? 'ضيافة المدير محمود' : 'Manager Mahmoud & Team'}</span>
                </div>
                <p className="text-xs text-stone-600 dark:text-stone-400 leading-relaxed">
                  {locale === 'ar'
                    ? 'دعم على مدار الساعة، تنسيق جولات الأهرامات، وحجز توصيلات المطار بأسعار عادلة.'
                    : '24-hour front desk support, lost-luggage help, airport pickups, and honest Giza tour planning.'}
                </p>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center gap-2 text-sm font-semibold text-stone-900 dark:text-stone-100">
                  <BedDouble className="h-4 w-4 text-[#0F3D3E] dark:text-[#D4A84F]" />
                  <span>{locale === 'ar' ? 'غرف هادئة وعازلة للصوت' : 'Restful Downtown Quiet'}</span>
                </div>
                <p className="text-xs text-stone-600 dark:text-stone-400 leading-relaxed">
                  {locale === 'ar'
                    ? 'نوافذ مزدوجة وتكييف هادئ في الطابق الرابع بعيداً عن ضوضاء الشارع.'
                    : '4th-floor acoustic comfort with individual climate control, private bathrooms, and crisp linens.'}
                </p>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center gap-2 text-sm font-semibold text-stone-900 dark:text-stone-100">
                  <Wifi className="h-4 w-4 text-[#B88A36] dark:text-[#D4A84F]" />
                  <span>{locale === 'ar' ? 'واي فاي سريع ومطعم وتراس' : 'WiFi, Restaurant & Terrace'}</span>
                </div>
                <p className="text-xs text-stone-600 dark:text-stone-400 leading-relaxed">
                  {locale === 'ar'
                    ? 'إنترنت مجاني سريع للعمل عن بُعد وتراس مشمس لشاي النعناع المسائي.'
                    : 'Reliable fiber WiFi throughout all rooms plus our sunlit Cairo terrace and dining lounge.'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-3">
              <Button type="button" variant="outline" onClick={() => navigate('amenities')}>
                {locale === 'ar' ? 'عرض جميع المرافق والخدمات' : 'Explore All Amenities'}
              </Button>
              <Button type="button" variant="ghost" onClick={() => navigate('about')}>
                {locale === 'ar' ? 'قصتنا وفريق العمل' : 'Meet Mahmoud & Our Story'}
              </Button>
              <Button type="button" variant="ghost" onClick={() => navigate('help')}>
                <HelpCircle className="h-4 w-4" />
                <span>{locale === 'ar' ? 'الأسئلة الشائعة' : 'Guest Help & FAQ'}</span>
              </Button>
            </div>
          </div>
        </EditorialReveal>
      </section>

      {/* 4. Guest Impressions (Claim-to-Proof Adjacency) */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-8">
        <EditorialReveal>
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-2">
              <h2 className="font-display text-3xl sm:text-4xl font-semibold text-stone-900 dark:text-stone-100 text-balance">
                {t.sections.reviewsTitle}
              </h2>
              <p className="text-sm sm:text-base text-stone-600 dark:text-stone-400">
                {t.sections.reviewsSub}
              </p>
            </div>
            <Button type="button" variant="outline" onClick={() => navigate('reviews')}>
              {t.sections.writeReview}
            </Button>
          </div>
        </EditorialReveal>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {reviews.slice(0, 3).map((review, index) => (
            <EditorialCard
              key={review.id}
              index={index}
              className="rounded-xl border border-stone-200 dark:border-[#223238] bg-white dark:bg-[#121C20] p-6 flex flex-col justify-between gap-5"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2 text-xs text-stone-500 dark:text-stone-400">
                  <span className="font-mono-tabular flex items-center gap-1 text-stone-900 dark:text-stone-100 font-semibold">
                    <Star className="h-3.5 w-3.5 fill-[#B88A36] text-[#B88A36] dark:fill-[#D4A84F] dark:text-[#D4A84F]" />
                    {review.rating.toFixed(1)} / 5.0
                  </span>
                  <span>{review.stayDate}</span>
                </div>

                <h3 className="font-semibold text-base text-stone-900 dark:text-stone-100">
                  {review.title}
                </h3>

                <p className="text-sm text-stone-600 dark:text-stone-400 leading-relaxed">
                  "{review.comment}"
                </p>
              </div>

              <div className="pt-4 border-t border-stone-200 dark:border-[#223238] text-xs text-stone-500 dark:text-stone-400">
                <p className="font-semibold text-stone-900 dark:text-stone-100">
                  {review.guestName} · {review.originCountry}
                </p>
                <p className="mt-0.5">{review.roomType}</p>
              </div>
            </EditorialCard>
          ))}
        </div>
      </section>

      {/* 5. Location & Landmarks */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-8">
        <EditorialReveal>
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-2 max-w-2xl">
              <h2 className="font-display text-3xl sm:text-4xl font-semibold text-stone-900 dark:text-stone-100 text-balance">
                {t.sections.locationTitle}
              </h2>
              <p className="text-sm sm:text-base text-stone-600 dark:text-stone-400">
                {t.sections.locationSub}
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Button type="button" variant="outline" onClick={() => navigate('cairo-guide')}>
                <Compass className="h-4 w-4" />
                <span>{locale === 'ar' ? 'دليل وسط القاهرة والجولات' : 'Cairo Neighborhood Guide'}</span>
              </Button>
              <Button type="button" variant="outline" onClick={() => navigate('location')}>
                <Sun className="h-4 w-4" />
                <span>{locale === 'ar' ? 'الاتجاهات والتواصل' : 'Directions & Contact'}</span>
              </Button>
            </div>
          </div>
        </EditorialReveal>

        <EditorialReveal delay={0.08}>
          <DowntownCairoMap />
        </EditorialReveal>
      </section>
    </div>
  );
}
