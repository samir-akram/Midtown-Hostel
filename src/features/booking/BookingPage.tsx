import { useEffect, useState } from 'react';
import { addDays, format, parseISO } from 'date-fns';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { BedDouble, CheckCircle2, Lock, Plus, Minus, CalendarCheck2, Users } from 'lucide-react';
import { toast } from 'sonner';
import { useAppStore } from '../../store/useAppStore.ts';
import { useAuth } from '../../hooks/useAuth.tsx';
import {
  useAvailability,
  useCreateBooking,
  useRooms,
  useSiteContent,
} from '../../hooks/useHotelData.ts';
import { BOOKING_EXTRAS, DEFAULT_SITE_CONTENT } from '../../data/seedCatalog.ts';
import { bookingFormSchema, type Booking, type BookingFormValues } from '../../domain/types.ts';
import { getTranslations } from '../../i18n/translations.ts';
import { calculateNights, cn, formatMoney, isRoomAvailableForRange } from '../../lib/utils.ts';
import { startBookingPayment } from '../../services/hotelRepository.ts';
import { SignInError } from '../../components/ui/sign-in-error.tsx';
import { Button } from '../../components/ui/button.tsx';
import { Input, Textarea } from '../../components/ui/input.tsx';
import { CustomSelect } from '../../components/ui/select.tsx';
import { DatePicker } from '../../components/ui/date-picker.tsx';
import { SafeImage } from '../../components/layout/SafeImage.tsx';
import { nightlyPriceUsd } from '../../lib/pricing.ts';

export function BookingPage() {
  const { locale, currency, bookingDraft, updateBookingDraft, navigate } = useAppStore();
  const { user, signIn } = useAuth();
  const { data: rooms = [] } = useRooms();
  const { data: slots = [] } = useAvailability();
  const { data: site = DEFAULT_SITE_CONTENT } = useSiteContent();
  const createBooking = useCreateBooking();
  const t = getTranslations(locale);

  const [confirmedBooking, setConfirmedBooking] = useState<Booking | null>(null);

  const selectedRoom = rooms.find((r) => r.id === bookingDraft.roomId) ?? rooms[0];
  const nights = calculateNights(bookingDraft.checkIn, bookingDraft.checkOut);
  const available = selectedRoom
    ? selectedRoom.status !== 'maintenance' &&
      nights > 0 &&
      isRoomAvailableForRange(
        selectedRoom.id,
        bookingDraft.checkIn,
        bookingDraft.checkOut,
        slots
      )
    : false;

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<BookingFormValues>({
    resolver: zodResolver(bookingFormSchema),
    defaultValues: {
      guestName: user?.displayName ?? '',
      guestEmail: user?.email ?? '',
      guestPhone: '',
      nationality: '',
      notes: '',
    },
  });

  const currentNotes = watch('notes') || '';
  const quickNotes =
    locale === 'ar'
      ? [
          'وصول رحلة ليلية متأخرة',
          'غرفة هادئة في طابق مرتفع',
          'حفظ الأمتعة قبل الساعة 15:00',
          'إفطار نباتي',
        ]
      : [
          'Late-night flight arrival',
          'Quiet upper-floor room preference',
          'Early luggage drop before 15:00',
          'Vegetarian breakfast',
        ];

  const appendNotePreset = (preset: string) => {
    if (currentNotes.includes(preset)) return;
    const next = currentNotes.trim() ? `${currentNotes.trim()} · ${preset}` : preset;
    setValue('notes', next);
  };

  useEffect(() => {
    if (user?.displayName) setValue('guestName', user.displayName);
    if (user?.email) setValue('guestEmail', user.email);
  }, [user, setValue]);

  const toggleExtra = (id: string) => {
    const exists = bookingDraft.extras.includes(id);
    updateBookingDraft({
      extras: exists
        ? bookingDraft.extras.filter((e) => e !== id)
        : [...bookingDraft.extras, id],
    });
  };

  if (confirmedBooking) {
    return (
      <div className="mx-auto max-w-2xl px-4 sm:px-6 py-16">
        <div className="rounded-xl border border-stone-200 dark:border-[#223238] bg-white dark:bg-[#121C20] p-8 space-y-6">
          <div className="flex items-center gap-3 text-emerald-700 dark:text-emerald-400">
            <CheckCircle2 className="h-7 w-7 shrink-0" />
            <div>
              <h1 className="font-display text-3xl font-semibold text-stone-900 dark:text-stone-100">
                {t.booking.confirmedTitle}
              </h1>
              <p className="text-sm text-stone-600 dark:text-stone-400 mt-1">
                {t.booking.confirmedSub}
              </p>
            </div>
          </div>

          <div className="rounded-lg border border-stone-200 dark:border-[#223238] bg-stone-50 dark:bg-[#0B1215] p-5 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div>
              <p className="text-xs text-stone-500 dark:text-stone-400">{t.booking.refLabel}</p>
              <p className="font-mono-tabular font-semibold text-lg text-[#0F3D3E] dark:text-[#D4A84F]">
                {confirmedBooking.bookingRef}
              </p>
            </div>
            <div>
              <p className="text-xs text-stone-500 dark:text-stone-400">{t.booking.roomLabel}</p>
              <p className="font-medium text-stone-900 dark:text-stone-100">
                {confirmedBooking.roomName}
              </p>
            </div>
            <div>
              <p className="text-xs text-stone-500 dark:text-stone-400">{t.booking.stayDatesLabel}</p>
              <p className="font-mono-tabular">
                {confirmedBooking.checkIn} → {confirmedBooking.checkOut} ({confirmedBooking.nights}{' '}
                {t.booking.nights})
              </p>
            </div>
            <div>
              <p className="text-xs text-stone-500 dark:text-stone-400">{t.booking.totalDueLabel}</p>
              <p className="font-mono-tabular font-semibold">
                {formatMoney(confirmedBooking.totalUsd, currency, site.egpPerUsd, locale)}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <Button
              type="button"
              onClick={async () => {
                try {
                  const url = await startBookingPayment(confirmedBooking.id);
                  window.location.href = url;
                } catch (error) {
                  toast.error(
                    error instanceof Error
                      ? error.message
                      : locale === 'ar'
                        ? 'تعذر فتح صفحة الدفع'
                        : 'The payment page could not be opened'
                  );
                }
              }}
            >
              {locale === 'ar' ? 'ادفع الآن' : 'Pay now'}
            </Button>
            <Button type="button" variant="outline" onClick={() => navigate('my-stays')}>
              {t.nav.myStays}
            </Button>
            <Button type="button" variant="outline" onClick={() => navigate('home')}>
              {t.nav.backToSite}
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const nightlyUsd = selectedRoom
    ? nightlyPriceUsd(selectedRoom.basePriceUsd, site.seasonalMultiplier)
    : 0;
  const roomSubtotalUsd = nightlyUsd * Math.max(1, nights);
  const extrasSubtotalUsd = BOOKING_EXTRAS.filter((ex) =>
    bookingDraft.extras.includes(ex.id)
  ).reduce((sum, ex) => sum + (ex.perNight ? ex.priceUsd * Math.max(1, nights) : ex.priceUsd), 0);
  const totalUsd = roomSubtotalUsd + extrasSubtotalUsd;

  const onSubmit = async (values: BookingFormValues) => {
    if (!selectedRoom) return;
    // No account needed: the API creates the booking and the guest is contacted by email
    // and phone. Signing in only links the booking to an account so it shows in My Stays.
    if (!available) {
      toast.error(
        locale === 'ar'
          ? 'الغرفة غير متاحة للتواريخ المختارة'
          : 'Selected dates are unavailable for this room.'
      );
      return;
    }

    try {
      const created = await createBooking.mutateAsync({
        userId: user?.uid ?? '',
        room: selectedRoom,
        guestName: values.guestName,
        guestEmail: values.guestEmail,
        guestPhone: values.guestPhone,
        nationality: values.nationality,
        checkIn: bookingDraft.checkIn,
        checkOut: bookingDraft.checkOut,
        nights,
        guestsCount: bookingDraft.guestsCount,
        extras: bookingDraft.extras,
        totalUsd,
        notes: values.notes,
      });
      setConfirmedBooking(created);
      toast.success(
        locale === 'ar' ? 'تم استلام حجزك بنجاح!' : 'Reservation confirmed with New Midtown!'
      );
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Unable to complete booking';
      toast.error(msg);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12 space-y-10">
      <div className="space-y-2 max-w-2xl">
        <h1 className="font-display text-4xl font-semibold text-stone-900 dark:text-stone-100 text-balance">
          {t.booking.title}
        </h1>
        <p className="text-sm sm:text-base text-stone-600 dark:text-stone-400">
          {t.booking.subtitle}
        </p>
      </div>

      <form
        onSubmit={handleSubmit(onSubmit)}
        className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start"
      >
        <div className="lg:col-span-7 space-y-8">
          {/* Step 1: Dates & Room Selection */}
          <section className="rounded-xl border border-stone-200 dark:border-[#223238] bg-white dark:bg-[#121C20] p-6 space-y-5">
            <h2 className="font-semibold text-base text-stone-900 dark:text-stone-100">
              {t.booking.step1}
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-stone-500 dark:text-stone-400 mb-1.5">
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
                  options={Array.from(
                    { length: Math.max(1, Math.min(4, selectedRoom?.maxGuests ?? 4)) },
                    (_, index) => index + 1
                  ).map((n) => ({
                    value: String(n),
                    label: `${n} ${t.rooms.guests}`,
                  }))}
                  dir={locale === 'ar' ? 'rtl' : 'ltr'}
                  icon={<Users className="h-4 w-4" />}
                  ariaLabel={t.hero.guests}
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-stone-500 dark:text-stone-400 mb-1.5">
                {t.booking.selectRoom}
              </label>
              <CustomSelect
                value={selectedRoom?.id ?? ''}
                onValueChange={(val) => {
                  // A 4-guest booking must not be offered for a room that sleeps 1.
                  const nextRoom = rooms.find((room) => room.id === val);
                  updateBookingDraft({
                    roomId: val,
                    guestsCount: Math.min(
                      bookingDraft.guestsCount,
                      Math.max(1, nextRoom?.maxGuests ?? 1)
                    ),
                  });
                }}
                options={rooms.map((room) => ({
                  value: room.id,
                  label: `${locale === 'ar' ? room.nameAr : room.nameEn} — ${formatMoney(
                    nightlyPriceUsd(room.basePriceUsd, site.seasonalMultiplier),
                    currency,
                    site.egpPerUsd,
                    locale
                  )} ${t.rooms.perNight} (${t.rooms.upTo} ${room.maxGuests} ${t.rooms.guests})`,
                }))}
                dir={locale === 'ar' ? 'rtl' : 'ltr'}
                icon={<BedDouble className="h-4 w-4" />}
                ariaLabel={t.booking.selectRoom}
              />
              {!available && (
                <p className="text-xs text-amber-700 dark:text-amber-400 mt-2">
                  {nights <= 0
                    ? t.booking.checkoutAfterCheckin
                    : selectedRoom?.status === 'maintenance'
                      ? t.booking.roomMaintenance
                      : t.booking.datesUnavailable}
                </p>
              )}
            </div>
          </section>

          {/* Step 2: Guest Details & Extras */}
          <section className="rounded-xl border border-stone-200 dark:border-[#223238] bg-white dark:bg-[#121C20] p-6 space-y-5">
            <h2 className="font-semibold text-base text-stone-900 dark:text-stone-100">
              {t.booking.step2}
            </h2>

            <div className="space-y-3">
              <p className="text-xs font-medium text-stone-500 dark:text-stone-400">
                {t.booking.extrasTitle}
              </p>
              <div className="grid grid-cols-1 gap-2.5">
                {BOOKING_EXTRAS.map((extra) => {
                  const active = bookingDraft.extras.includes(extra.id);
                  return (
                    <button
                      key={extra.id}
                      type="button"
                      onClick={() => toggleExtra(extra.id)}
                      className={cn(
                        'w-full text-start rounded-lg border p-3.5 flex items-center justify-between gap-4 transition-colors cursor-pointer',
                        active
                          ? 'border-[#0F3D3E] dark:border-[#D4A84F] bg-[#0F3D3E]/5 dark:bg-[#D4A84F]/10'
                          : 'border-stone-200 dark:border-[#223238] hover:bg-stone-50 dark:hover:bg-[#18252A]'
                      )}
                    >
                      <div className="space-y-0.5">
                        <p className="text-sm font-medium text-stone-900 dark:text-stone-100">
                          {locale === 'ar' ? extra.nameAr : extra.nameEn}
                        </p>
                        <p className="text-xs text-stone-500 dark:text-stone-400">
                          {locale === 'ar' ? extra.descriptionAr : extra.descriptionEn}
                        </p>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <span className="text-sm font-mono-tabular font-semibold">
                          +{formatMoney(extra.priceUsd, currency, site.egpPerUsd, locale)}
                        </span>
                        <span className="h-7 w-7 rounded-md border border-stone-300 dark:border-[#223238] flex items-center justify-center">
                          {active ? <Minus className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pt-4 border-t border-stone-200 dark:border-[#223238] space-y-4">
              <p className="text-xs font-medium text-stone-500 dark:text-stone-400">
                {t.booking.guestDetails}
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="guest-name" className="block text-xs font-medium mb-1">{t.booking.fullName}</label>
                  <Input id="guest-name" {...register('guestName')} placeholder="e.g. Nadia Mansour" />
                  {errors.guestName && (
                    <p className="text-xs text-red-600 mt-1">{errors.guestName.message}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="guest-email" className="block text-xs font-medium mb-1">{t.booking.email}</label>
                  <Input id="guest-email" type="email" {...register('guestEmail')} placeholder="guest@example.com" />
                  {errors.guestEmail && (
                    <p className="text-xs text-red-600 mt-1">{errors.guestEmail.message}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="guest-phone" className="block text-xs font-medium mb-1">{t.booking.phone}</label>
                  <Input id="guest-phone" {...register('guestPhone')} placeholder="+20 10..." />
                  {errors.guestPhone && (
                    <p className="text-xs text-red-600 mt-1">{errors.guestPhone.message}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="guest-nationality" className="block text-xs font-medium mb-1">{t.booking.nationality}</label>
                  <Input id="guest-nationality" {...register('nationality')} placeholder="e.g. Egypt, Germany, Spain" />
                </div>
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-medium">{t.booking.notes}</label>
                <div className="flex flex-wrap gap-1.5">
                  {quickNotes.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => appendNotePreset(preset)}
                      className="text-xs px-2.5 py-1 rounded-md border border-stone-200 dark:border-[#223238] text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-[#18252A] transition-colors cursor-pointer"
                    >
                      + {preset}
                    </button>
                  ))}
                </div>
                <Textarea
                  {...register('notes')}
                  placeholder="Flight arrival time, quiet room preference, early airport pickup notes..."
                />
              </div>
            </div>
          </section>
        </div>

        {/* Step 3: Stay Summary & Confirmation */}
        <aside className="lg:col-span-5 rounded-xl border border-stone-200 dark:border-[#223238] bg-white dark:bg-[#121C20] p-6 space-y-6 lg:sticky lg:top-24">
          <div className="flex items-center gap-2 border-b border-stone-200 dark:border-[#223238] pb-4">
            <CalendarCheck2 className="h-5 w-5 text-[#0F3D3E] dark:text-[#D4A84F]" />
            <h2 className="font-semibold text-base text-stone-900 dark:text-stone-100">
              {t.booking.summary}
            </h2>
          </div>

          {selectedRoom && (
            <div className="space-y-4 text-sm">
              <div className="aspect-[16/9] rounded-lg overflow-hidden border border-stone-200 dark:border-[#223238]">
                <SafeImage
                  src={selectedRoom.images[0]}
                  alt={locale === 'ar' ? selectedRoom.nameAr : selectedRoom.nameEn}
                  className="h-full w-full object-cover"
                />
              </div>

              <div>
                <p className="font-display text-2xl font-semibold text-stone-900 dark:text-stone-100">
                  {locale === 'ar' ? selectedRoom.nameAr : selectedRoom.nameEn}
                </p>
                <p className="text-xs text-stone-500 dark:text-stone-400 font-mono-tabular mt-1">
                  {bookingDraft.checkIn} → {bookingDraft.checkOut} · {nights} {t.booking.nights} ·{' '}
                  {selectedRoom.sizeSqm} {t.rooms.sqm}
                </p>
              </div>

              <div className="space-y-2.5 pt-3 border-t border-stone-200 dark:border-[#223238]">
                <div className="flex justify-between">
                  <span className="text-stone-600 dark:text-stone-400">
                    {t.booking.roomTotal} ({nights} ×{' '}
                    {formatMoney(nightlyUsd, currency, site.egpPerUsd, locale)})
                  </span>
                  <span className="font-mono-tabular font-medium">
                    {formatMoney(roomSubtotalUsd, currency, site.egpPerUsd, locale)}
                  </span>
                </div>

                {extrasSubtotalUsd > 0 && (
                  <div className="flex justify-between">
                    <span className="text-stone-600 dark:text-stone-400">
                      {t.booking.extrasTotal}
                    </span>
                    <span className="font-mono-tabular font-medium">
                      {formatMoney(extrasSubtotalUsd, currency, site.egpPerUsd, locale)}
                    </span>
                  </div>
                )}

                <div className="flex justify-between pt-3 border-t border-stone-200 dark:border-[#223238] text-base font-semibold">
                  <span>{t.booking.total}</span>
                  <span className="font-mono-tabular text-[#0F3D3E] dark:text-[#D4A84F]">
                    {formatMoney(totalUsd, currency, site.egpPerUsd, locale)}
                  </span>
                </div>
              </div>

              <div className="text-xs text-stone-500 dark:text-stone-400 space-y-1">
                <p>
                  {locale === 'ar'
                    ? `الوصول ${site.checkInTime} · المغادرة ${site.checkOutTime} · الدفع في الفندق عند الوصول.`
                    : `Check-in ${site.checkInTime} · Check-out ${site.checkOutTime} · Pay at property upon arrival.`}
                </p>
                <button
                  type="button"
                  onClick={() => navigate('policies')}
                  className="text-[#0F3D3E] dark:text-[#D4A84F] hover:underline cursor-pointer"
                >
                  {locale === 'ar'
                    ? 'إلغاء مجاني حتى 24 ساعة قبل الوصول · مراجعة السياسات'
                    : 'Free cancellation up to 24h before arrival · View House Rules'}
                </button>
              </div>

              <div className="space-y-3 pt-2">
                <Button
                  type="submit"
                  size="lg"
                  className="w-full"
                  disabled={isSubmitting || createBooking.isPending || !available}
                >
                  {isSubmitting || createBooking.isPending
                    ? t.booking.confirming
                    : t.booking.confirmButton}
                </Button>
                {!user && (
                  <>
                    <Button
                      type="button"
                      size="lg"
                      variant="gold"
                      className="w-full"
                      onClick={() => void signIn()}
                    >
                      <Lock className="h-4 w-4" />
                      <span>
                        {locale === 'ar'
                          ? 'سجّل الدخول لحفظ الحجز في حسابك (اختياري)'
                          : 'Sign in to keep this booking in your account (optional)'}
                      </span>
                    </Button>
                    <SignInError locale={locale === 'ar' ? 'ar' : 'en'} />
                    <p className="text-xs text-center text-stone-500 dark:text-stone-400">
                      {locale === 'ar'
                        ? 'الحجز بيتم بالإيميل والتليفون، والحساب اختياري لمتابعة الحجز.'
                        : 'Booking works with your email and phone. An account only lets you manage it later.'}
                    </p>
                  </>
                )}
              </div>
            </div>
          )}
        </aside>
      </form>
    </div>
  );
}
