import { useState } from 'react';
import { addDays, format, parseISO } from 'date-fns';
import {
  ArrowLeft,
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Columns3,
  Expand,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { useAppStore } from '../../store/useAppStore.ts';
import { useAvailability, useRooms, useSiteContent } from '../../hooks/useHotelData.ts';
import { DEFAULT_SITE_CONTENT } from '../../data/seedCatalog.ts';
import { getTranslations } from '../../i18n/translations.ts';
import { calculateNights, formatMoney, isRoomAvailableForRange } from '../../lib/utils.ts';
import { Button } from '../../components/ui/button.tsx';
import { CustomSelect } from '../../components/ui/select.tsx';
import { DatePicker } from '../../components/ui/date-picker.tsx';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../../components/ui/dialog.tsx';
import { EditorialCard, EditorialReveal } from '../../components/ui/editorial-motion.tsx';
import { SafeImage } from '../../components/layout/SafeImage.tsx';
import { nightlyPriceUsd } from '../../lib/pricing.ts';

export function RoomDetailPage() {
  const {
    locale,
    currency,
    selectedRoomSlug,
    bookingDraft,
    updateBookingDraft,
    setCompareRoomIds,
    setCompareModalOpen,
    navigate,
  } = useAppStore();
  const { data: rooms = [] } = useRooms();
  const { data: slots = [] } = useAvailability();
  const { data: site = DEFAULT_SITE_CONTENT } = useSiteContent();
  const t = getTranslations(locale);
  const isAr = locale === 'ar';

  const room = rooms.find((r) => r.slug === selectedRoomSlug) ?? rooms[0];
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  if (!room) {
    // A stale or mistyped room link (or a room the owner just deleted) used to render a
    // completely blank page: no message, no way back. Say what happened and offer a route.
    return (
      <div className="mx-auto max-w-2xl px-4 sm:px-6 py-20 text-center space-y-4">
        <h1 className="font-display text-3xl font-semibold text-stone-900 dark:text-stone-100">
          {isAr ? 'هذه الغرفة غير متاحة' : 'This room is no longer available'}
        </h1>
        <p className="text-sm text-stone-600 dark:text-stone-400">
          {isAr
            ? 'ربما تم حذف الغرفة أو تغيّر رابطها. يمكنك تصفح باقي الغرف من صفحة الغرف.'
            : 'It may have been removed or the link has changed. You can browse the other rooms instead.'}
        </p>
        <button
          type="button"
          onClick={() => navigate('rooms')}
          className="inline-flex items-center rounded-lg bg-[#0F3D3E] px-4 py-2 text-sm font-medium text-white hover:bg-[#0b2f30] cursor-pointer"
        >
          {isAr ? 'عرض كل الغرف' : 'View all rooms'}
        </button>
      </div>
    );
  }

  const nightly = nightlyPriceUsd(room.basePriceUsd, site.seasonalMultiplier);
  const nights = Math.max(1, calculateNights(bookingDraft.checkIn, bookingDraft.checkOut));
  const stayEstimateUsd = nightly * nights;
  const roomSlots = slots.filter((s) => s.roomId === room.id);
  const available =
    room.status !== 'maintenance' &&
    isRoomAvailableForRange(room.id, bookingDraft.checkIn, bookingDraft.checkOut, slots);

  const otherRooms = rooms.filter((r) => r.id !== room.id).slice(0, 3);
  const safeIdx = Math.min(activeImageIdx, Math.max(0, room.images.length - 1));

  const stepPhoto = (delta: number) => {
    if (room.images.length <= 1) return;
    setActiveImageIdx((prev) => (prev + delta + room.images.length) % room.images.length);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 space-y-14">
      <button
        type="button"
        onClick={() => navigate('rooms')}
        className="inline-flex items-center gap-2 text-sm font-medium text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-white cursor-pointer"
      >
        <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
        <span>{isAr ? 'العودة إلى الغرف' : 'Back to all rooms'}</span>
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        {/* Photo gallery & description */}
        <div className="lg:col-span-7 space-y-5">
          <div className="relative group aspect-[4/3] rounded-xl overflow-hidden border border-stone-200 dark:border-[#223238] bg-stone-200 dark:bg-[#18252A]">
            <SafeImage
              src={room.images[safeIdx] ?? room.images[0]}
              alt={isAr ? room.nameAr : room.nameEn}
              className="h-full w-full object-cover"
            />
            <button
              type="button"
              onClick={() => setLightboxOpen(true)}
              aria-label={isAr ? 'تكبير الصورة' : 'Expand room photo'}
              className="absolute bottom-3 end-3 inline-flex items-center gap-1.5 rounded-lg bg-black/65 text-white px-3 py-1.5 text-xs font-medium hover:bg-black/80 cursor-pointer"
            >
              <Expand className="h-3.5 w-3.5" />
              <span>
                {safeIdx + 1} / {room.images.length}
              </span>
            </button>
          </div>

          {room.images.length > 1 && (
            <div className="flex gap-3">
              {room.images.map((img, idx) => (
                <button
                  key={img + idx}
                  type="button"
                  onClick={() => setActiveImageIdx(idx)}
                  className={`w-24 aspect-[4/3] rounded-lg overflow-hidden border-2 cursor-pointer ${
                    safeIdx === idx
                      ? 'border-[#0F3D3E] dark:border-[#D4A84F]'
                      : 'border-transparent opacity-75 hover:opacity-100'
                  }`}
                >
                  <SafeImage src={img} alt="" className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          )}

          <div className="space-y-4 pt-4">
            <div className="flex flex-wrap items-center gap-2 text-xs font-mono-tabular text-stone-500 dark:text-stone-400">
              <span>{isAr ? `الطابق ${room.floor}` : `Floor ${room.floor}`}</span>
              <span aria-hidden="true">·</span>
              <span>{isAr ? `غرفة ${room.roomNumber}` : `Unit ${room.roomNumber}`}</span>
              <span aria-hidden="true">·</span>
              <span>{room.sizeSqm} {t.rooms.sqm}</span>
              <span aria-hidden="true">·</span>
              <span>{isAr ? room.bedConfigAr : room.bedConfigEn}</span>
            </div>

            <h1 className="font-display text-3xl sm:text-4xl font-semibold text-stone-900 dark:text-stone-100 text-balance">
              {isAr ? room.nameAr : room.nameEn}
            </h1>

            <p className="text-base text-stone-700 dark:text-stone-300 leading-relaxed">
              {isAr ? room.descriptionAr : room.descriptionEn}
            </p>
          </div>

          <div className="pt-6 border-t border-stone-200 dark:border-[#223238] space-y-4">
            <h2 className="font-semibold text-base text-stone-900 dark:text-stone-100">
              {isAr ? 'المميزات والمرافق المشمولة' : 'Room Amenities & Features'}
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {room.amenities.map((item) => (
                <div
                  key={item}
                  className="flex items-center gap-2 text-sm text-stone-700 dark:text-stone-300"
                >
                  <Check className="h-4 w-4 text-[#0F3D3E] dark:text-[#D4A84F] shrink-0" />
                  <span>{item}</span>
                </div>
              ))}
            </div>
          </div>

          {/* House Rules & Stay Inclusions */}
          <div className="pt-6 border-t border-stone-200 dark:border-[#223238] space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-semibold text-base text-stone-900 dark:text-stone-100">
                {isAr ? 'مزايا الحجز المباشر والقواعد' : 'Direct Stay Inclusions & House Rules'}
              </h2>
              <button
                type="button"
                onClick={() => navigate('policies')}
                className="text-xs font-medium text-[#0F3D3E] dark:text-[#D4A84F] hover:underline cursor-pointer"
              >
                {isAr ? 'جميع السياسات' : 'Full Policies'}
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm text-stone-600 dark:text-stone-300">
              <div className="flex items-start gap-2.5">
                <Clock className="h-4 w-4 mt-0.5 text-[#0F3D3E] dark:text-[#D4A84F] shrink-0" />
                <span>
                  {isAr
                    ? `الدخول ${site.checkInTime} · المغادرة ${site.checkOutTime} · استقبال 24 ساعة`
                    : `Check-in ${site.checkInTime} · Check-out ${site.checkOutTime} · 24h desk`}
                </span>
              </div>
              <div className="flex items-start gap-2.5">
                <ShieldCheck className="h-4 w-4 mt-0.5 text-[#0F3D3E] dark:text-[#D4A84F] shrink-0" />
                <span>
                  {isAr
                    ? 'إفطار مصري طازج + حفظ أمتعة مجاني + إلغاء مرن'
                    : 'Free Egyptian breakfast, bag storage & 24h free cancellation'}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Booking sidebar */}
        <div className="lg:col-span-5 rounded-xl border border-stone-200 dark:border-[#223238] bg-white dark:bg-[#121C20] p-6 space-y-6 lg:sticky lg:top-24">
          <div className="flex items-baseline justify-between border-b border-stone-200 dark:border-[#223238] pb-4">
            <div>
              <span className="text-3xl font-semibold font-mono-tabular text-stone-900 dark:text-stone-100">
                {formatMoney(nightly, currency, site.egpPerUsd, locale)}
              </span>
              <span className="text-sm text-stone-500 dark:text-stone-400 ms-1.5">
                {t.rooms.perNight}
              </span>
            </div>
            <span className="text-xs text-stone-500 dark:text-stone-400">
              {isAr ? 'شامل الإفطار والواي فاي' : 'Breakfast & WiFi included'}
            </span>
          </div>

          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-stone-500 dark:text-stone-400 mb-1">
                  {t.hero.checkIn}
                </label>
                <DatePicker
                  value={bookingDraft.checkIn}
                  onChange={(nextCheckIn) => {
                    if (nextCheckIn >= bookingDraft.checkOut) {
                      updateBookingDraft({
                        checkIn: nextCheckIn,
                        checkOut: format(addDays(parseISO(nextCheckIn), 1), 'yyyy-MM-dd'),
                      });
                    } else {
                      updateBookingDraft({ checkIn: nextCheckIn });
                    }
                  }}
                  locale={locale}
                  ariaLabel={t.hero.checkIn}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-stone-500 dark:text-stone-400 mb-1">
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
            </div>

            <div>
              <label className="block text-xs font-medium text-stone-500 dark:text-stone-400 mb-1">
                {t.hero.guests}
              </label>
              <CustomSelect
                value={String(Math.min(bookingDraft.guestsCount, room.maxGuests))}
                onValueChange={(val) => updateBookingDraft({ guestsCount: Number(val) })}
                options={Array.from({ length: room.maxGuests }, (_, i) => i + 1).map((n) => ({
                  value: String(n),
                  label: `${n} ${t.rooms.guests}`,
                }))}
                dir={isAr ? 'rtl' : 'ltr'}
                icon={<Users className="h-4 w-4" />}
                ariaLabel={t.hero.guests}
              />
            </div>

            {/* Live Stay Rate Breakdown */}
            <div className="rounded-lg border border-stone-200 dark:border-[#223238] bg-stone-50 dark:bg-[#0B1215] p-3.5 space-y-2 text-xs">
              <div className="flex items-center justify-between text-stone-600 dark:text-stone-300">
                <span>
                  {nights} {t.booking.nights} × {formatMoney(nightly, currency, site.egpPerUsd, locale)}
                </span>
                <span className="font-mono-tabular font-semibold text-stone-900 dark:text-stone-100">
                  {formatMoney(stayEstimateUsd, currency, site.egpPerUsd, locale)}
                </span>
              </div>
              <div className="flex items-center justify-between text-stone-500 dark:text-stone-400">
                <span>{isAr ? 'الضرائب والرسوم + الإفطار' : 'Taxes & Egyptian Breakfast'}</span>
                <span>{isAr ? 'مشمول' : 'Included'}</span>
              </div>
            </div>

            <div className="text-xs text-stone-600 dark:text-stone-400 flex items-center gap-2 pt-1">
              <Calendar className="h-4 w-4 text-[#0F3D3E] dark:text-[#D4A84F]" />
              <span>
                {available
                  ? isAr
                    ? 'متاحة للحجز الفوري في هذه التواريخ'
                    : 'Available for immediate reservation on your selected dates'
                  : t.rooms.bookedDates}
              </span>
            </div>

            <Button
              type="button"
              size="lg"
              className="w-full"
              disabled={!available}
              onClick={() => {
                updateBookingDraft({
                  roomId: room.id,
                  guestsCount: Math.min(bookingDraft.guestsCount, room.maxGuests),
                });
                navigate('book');
              }}
            >
              {t.rooms.bookNow}
            </Button>

            <Button
              type="button"
              variant="outline"
              className="w-full"
              onClick={() => {
                const peers = rooms
                  .filter((r) => r.id !== room.id)
                  .slice(0, 2)
                  .map((r) => r.id);
                setCompareRoomIds([room.id, ...peers]);
                setCompareModalOpen(true);
              }}
            >
              <Columns3 className="h-4 w-4" />
              <span>{isAr ? 'مقارنة مع الغرف الأخرى' : 'Compare with Other Categories'}</span>
            </Button>

            <p className="text-xs text-center text-stone-500 dark:text-stone-400">
              {isAr
                ? 'لا يُطلب الدفع المسبق — الدفع عند الوصول في الفندق'
                : 'No online prepayment required · Pay at property'}
            </p>

            {roomSlots.length > 0 && (
              <div className="pt-4 border-t border-stone-200 dark:border-[#223238] space-y-2">
                <p className="text-xs font-medium text-stone-500 dark:text-stone-400">
                  {isAr ? 'التواريخ المحجوزة حالياً:' : 'Upcoming booked dates:'}
                </p>
                <div className="space-y-1 text-xs font-mono-tabular text-stone-600 dark:text-stone-300">
                  {roomSlots.slice(0, 5).map((slot) => (
                    <div key={slot.id}>
                      {slot.checkIn} → {slot.checkOut}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Other Rooms */}
      {otherRooms.length > 0 && (
        <EditorialReveal className="pt-8 border-t border-stone-200 dark:border-[#223238] space-y-6">
          <div className="flex items-center justify-between gap-4">
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-stone-900 dark:text-stone-100">
              {isAr ? 'خيارات غرف أخرى في نيو ميدتاون' : 'Explore Other Room Types'}
            </h2>
            <Button type="button" variant="outline" size="sm" onClick={() => navigate('rooms')}>
              {isAr ? 'عرض الكل' : 'All Rooms'}
            </Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {otherRooms.map((alt, index) => {
              const altRate = nightlyPriceUsd(alt.basePriceUsd, site.seasonalMultiplier);
              return (
                <EditorialCard
                  key={alt.id}
                  index={index}
                  className="rounded-xl border border-stone-200 dark:border-[#223238] bg-white dark:bg-[#121C20] overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setActiveImageIdx(0);
                      navigate('room-detail', alt.slug);
                    }}
                    className="w-full text-start group cursor-pointer"
                  >
                    <div className="aspect-[4/3] overflow-hidden">
                      <SafeImage
                        src={alt.images[0]}
                        alt={isAr ? alt.nameAr : alt.nameEn}
                        className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.06]"
                      />
                    </div>
                    <div className="p-4 space-y-1.5">
                      <p className="text-xs font-mono-tabular text-stone-500 dark:text-stone-400">
                        {alt.sizeSqm} {t.rooms.sqm} · {t.rooms.upTo} {alt.maxGuests} {t.rooms.guests}
                      </p>
                      <p className="font-display text-lg font-semibold text-stone-900 dark:text-stone-100">
                        {isAr ? alt.nameAr : alt.nameEn}
                      </p>
                      <p className="font-mono-tabular text-sm font-semibold text-[#0F3D3E] dark:text-[#D4A84F]">
                        {formatMoney(altRate, currency, site.egpPerUsd, locale)} {t.rooms.perNight}
                      </p>
                    </div>
                  </button>
                </EditorialCard>
              );
            })}
          </div>
        </EditorialReveal>
      )}

      {/* Lightbox Dialog */}
      <Dialog open={lightboxOpen} onOpenChange={setLightboxOpen}>
        <DialogContent className="max-w-4xl">
          <DialogHeader>
            <DialogTitle>{isAr ? room.nameAr : room.nameEn}</DialogTitle>
          </DialogHeader>
          <div className="relative rounded-lg overflow-hidden">
            <SafeImage
              src={room.images[safeIdx] ?? room.images[0]}
              alt={isAr ? room.nameAr : room.nameEn}
              className="w-full max-h-[70vh] object-cover"
            />
            {room.images.length > 1 && (
              <div className="flex items-center justify-between pt-3">
                <Button type="button" variant="outline" size="sm" onClick={() => stepPhoto(-1)}>
                  <ChevronLeft className="h-4 w-4 rtl:rotate-180" />
                  <span>{isAr ? 'السابق' : 'Previous'}</span>
                </Button>
                <span className="text-xs font-mono-tabular text-stone-500">
                  {safeIdx + 1} / {room.images.length}
                </span>
                <Button type="button" variant="outline" size="sm" onClick={() => stepPhoto(1)}>
                  <span>{isAr ? 'التالي' : 'Next'}</span>
                  <ChevronRight className="h-4 w-4 rtl:rotate-180" />
                </Button>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
