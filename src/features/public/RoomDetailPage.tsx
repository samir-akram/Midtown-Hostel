import { useState } from 'react';
import { addDays, format, parseISO } from 'date-fns';
import { ArrowLeft, Calendar, Check, Users } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore.ts';
import { useAvailability, useRooms, useSiteContent } from '../../hooks/useHotelData.ts';
import { DEFAULT_SITE_CONTENT } from '../../data/seedCatalog.ts';
import { getTranslations } from '../../i18n/translations.ts';
import { formatMoney, isRoomAvailableForRange } from '../../lib/utils.ts';
import { Button } from '../../components/ui/button.tsx';
import { CustomSelect } from '../../components/ui/select.tsx';
import { DatePicker } from '../../components/ui/date-picker.tsx';
import { SafeImage } from '../../components/layout/SafeImage.tsx';

export function RoomDetailPage() {
  const { locale, currency, selectedRoomSlug, bookingDraft, updateBookingDraft, navigate } =
    useAppStore();
  const { data: rooms = [] } = useRooms();
  const { data: slots = [] } = useAvailability();
  const { data: site = DEFAULT_SITE_CONTENT } = useSiteContent();
  const t = getTranslations(locale);

  const room = rooms.find((r) => r.slug === selectedRoomSlug) ?? rooms[0];
  const [activeImageIdx, setActiveImageIdx] = useState(0);

  if (!room) return null;

  const nightly = room.basePriceUsd * (site.seasonalMultiplier || 1);
  const roomSlots = slots.filter((s) => s.roomId === room.id);
  const available =
    room.status !== 'maintenance' &&
    isRoomAvailableForRange(room.id, bookingDraft.checkIn, bookingDraft.checkOut, slots);

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 space-y-10">
      <button
        type="button"
        onClick={() => navigate('rooms')}
        className="inline-flex items-center gap-2 text-sm font-medium text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-white cursor-pointer"
      >
        <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
        <span>{locale === 'ar' ? 'العودة إلى الغرف' : 'Back to all rooms'}</span>
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        {/* Photo gallery & description */}
        <div className="lg:col-span-7 space-y-5">
          <div className="aspect-[4/3] rounded-xl overflow-hidden border border-stone-200 dark:border-[#223238] bg-stone-200 dark:bg-[#18252A]">
            <SafeImage
              src={room.images[activeImageIdx] ?? room.images[0]}
              alt={locale === 'ar' ? room.nameAr : room.nameEn}
              className="h-full w-full object-cover"
            />
          </div>

          {room.images.length > 1 && (
            <div className="flex gap-3">
              {room.images.map((img, idx) => (
                <button
                  key={img + idx}
                  type="button"
                  onClick={() => setActiveImageIdx(idx)}
                  className={`w-24 aspect-[4/3] rounded-lg overflow-hidden border-2 cursor-pointer ${
                    activeImageIdx === idx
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
              <span>{locale === 'ar' ? `الطابق ${room.floor}` : `Floor ${room.floor}`}</span>
              <span aria-hidden="true">·</span>
              <span>{locale === 'ar' ? `غرفة ${room.roomNumber}` : `Unit ${room.roomNumber}`}</span>
              <span aria-hidden="true">·</span>
              <span>{room.sizeSqm} {t.rooms.sqm}</span>
              <span aria-hidden="true">·</span>
              <span>{locale === 'ar' ? room.bedConfigAr : room.bedConfigEn}</span>
            </div>

            <h1 className="font-display text-3xl sm:text-4xl font-semibold text-stone-900 dark:text-stone-100 text-balance">
              {locale === 'ar' ? room.nameAr : room.nameEn}
            </h1>

            <p className="text-base text-stone-700 dark:text-stone-300 leading-relaxed">
              {locale === 'ar' ? room.descriptionAr : room.descriptionEn}
            </p>
          </div>

          <div className="pt-6 border-t border-stone-200 dark:border-[#223238] space-y-4">
            <h2 className="font-semibold text-base text-stone-900 dark:text-stone-100">
              {locale === 'ar' ? 'المميزات والمرافق المشمولة' : 'Room Amenities & Features'}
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
              {locale === 'ar' ? 'شامل الإفطار والواي فاي' : 'Breakfast & WiFi included'}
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
                dir={locale === 'ar' ? 'rtl' : 'ltr'}
                icon={<Users className="h-4 w-4" />}
                ariaLabel={t.hero.guests}
              />
            </div>

            <div className="text-xs text-stone-600 dark:text-stone-400 flex items-center gap-2 pt-1">
              <Calendar className="h-4 w-4 text-[#0F3D3E] dark:text-[#D4A84F]" />
              <span>
                {available
                  ? locale === 'ar'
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

            {roomSlots.length > 0 && (
              <div className="pt-4 border-t border-stone-200 dark:border-[#223238] space-y-2">
                <p className="text-xs font-medium text-stone-500 dark:text-stone-400">
                  {locale === 'ar' ? 'التواريخ المحجوزة حالياً:' : 'Upcoming booked dates:'}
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
    </div>
  );
}
