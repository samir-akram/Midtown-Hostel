import { useMemo, useState } from 'react';
import { addDays, format, parseISO } from 'date-fns';
import { AnimatePresence } from 'motion/react';
import { ArrowUpDown, Check, Columns3, Flame, RotateCcw, Sparkles, Users, Wind } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore.ts';
import { useAvailability, useRooms, useSiteContent } from '../../hooks/useHotelData.ts';
import { DEFAULT_SITE_CONTENT } from '../../data/seedCatalog.ts';
import { getTranslations } from '../../i18n/translations.ts';
import { formatMoney, isRoomAvailableForRange, cn } from '../../lib/utils.ts';
import { Button } from '../../components/ui/button.tsx';
import { CustomSelect } from '../../components/ui/select.tsx';
import { DatePicker } from '../../components/ui/date-picker.tsx';
import { RangeSlider } from '../../components/ui/slider.tsx';
import { Tabs, TabsList, TabsTrigger } from '../../components/ui/switch.tsx';
import { AnimatedRoomCard } from '../../components/ui/room-card-motion.tsx';
import { EditorialReveal } from '../../components/ui/editorial-motion.tsx';
import { Skeleton } from '../../components/ui/primitives.tsx';
import type { RoomCategory } from '../../domain/types.ts';
import { nightlyPriceUsd } from '../../lib/pricing.ts';

type SortOrder = 'recommended' | 'price_asc' | 'price_desc';

export function RoomsPage() {
  const {
    locale,
    currency,
    bookingDraft,
    updateBookingDraft,
    compareRoomIds,
    toggleCompareRoom,
    setCompareModalOpen,
    navigate,
  } = useAppStore();
  const { data: rooms = [], isLoading } = useRooms();
  const { data: slots = [] } = useAvailability();
  const { data: site = DEFAULT_SITE_CONTENT } = useSiteContent();
  const t = getTranslations(locale);

  const [categoryFilter, setCategoryFilter] = useState<'all' | RoomCategory>('all');
  const [balconyOnly, setBalconyOnly] = useState(false);
  const [fireplaceOnly, setFireplaceOnly] = useState(false);
  const [priceRange, setPriceRange] = useState<[number, number] | null>(null);
  const [sortBy, setSortBy] = useState<SortOrder>('recommended');

  const multiplier = site.seasonalMultiplier || 1;

  const { catalogMinUsd, catalogMaxUsd } = useMemo(() => {
    if (rooms.length === 0) return { catalogMinUsd: 20, catalogMaxUsd: 120 };
    const rates = rooms.map((r) => Math.round(nightlyPriceUsd(r.basePriceUsd, multiplier)));
    const min = Math.min(...rates);
    const max = Math.max(...rates);
    return { catalogMinUsd: min, catalogMaxUsd: Math.max(min + 1, max) };
  }, [rooms, multiplier]);

  const activePriceRange: [number, number] = useMemo(() => {
    if (!priceRange) return [catalogMinUsd, catalogMaxUsd];
    const low = Math.max(catalogMinUsd, Math.min(priceRange[0], catalogMaxUsd));
    const high = Math.min(catalogMaxUsd, Math.max(low, priceRange[1]));
    return [low, high];
  }, [priceRange, catalogMinUsd, catalogMaxUsd]);

  const hasCustomPriceFilter =
    activePriceRange[0] > catalogMinUsd || activePriceRange[1] < catalogMaxUsd;
  const hasAnyFilter =
    categoryFilter !== 'all' ||
    balconyOnly ||
    fireplaceOnly ||
    bookingDraft.guestsCount > 1 ||
    hasCustomPriceFilter ||
    sortBy !== 'recommended';

  const resetAllFilters = () => {
    setCategoryFilter('all');
    setBalconyOnly(false);
    setFireplaceOnly(false);
    setPriceRange(null);
    setSortBy('recommended');
    updateBookingDraft({ guestsCount: 1 });
  };

  const filtered = useMemo(() => {
    return rooms
      .filter((room) => {
        const nightly = Math.round(nightlyPriceUsd(room.basePriceUsd, multiplier));
        if (categoryFilter !== 'all' && room.category !== categoryFilter) return false;
        if (balconyOnly && !room.hasBalcony) return false;
        if (fireplaceOnly && !room.hasFireplace) return false;
        if (room.maxGuests < bookingDraft.guestsCount) return false;
        if (nightly < activePriceRange[0] || nightly > activePriceRange[1]) return false;
        return true;
      })
      .sort((a, b) => {
        const rateA = nightlyPriceUsd(a.basePriceUsd, multiplier);
        const rateB = nightlyPriceUsd(b.basePriceUsd, multiplier);
        if (sortBy === 'price_asc') return rateA - rateB;
        if (sortBy === 'price_desc') return rateB - rateA;
        return 0;
      });
  }, [
    rooms,
    multiplier,
    categoryFilter,
    balconyOnly,
    fireplaceOnly,
    bookingDraft.guestsCount,
    activePriceRange,
    sortBy,
  ]);

  const categories: { id: 'all' | RoomCategory; label: string }[] = [
    { id: 'all', label: t.rooms.filterAll },
    { id: 'single', label: t.rooms.filterSingle },
    { id: 'double', label: t.rooms.filterDouble },
    { id: 'twin', label: t.rooms.filterTwin },
    { id: 'triple', label: t.rooms.filterTriple },
    { id: 'quadruple', label: t.rooms.filterQuad },
  ];

  const guestOptions = [1, 2, 3, 4].map((count) => ({
    value: String(count),
    label: `${count} ${t.rooms.guests}`,
  }));

  const handleCheckInChange = (nextCheckIn: string) => {
    if (nextCheckIn >= bookingDraft.checkOut) {
      updateBookingDraft({
        checkIn: nextCheckIn,
        checkOut: format(addDays(parseISO(nextCheckIn), 1), 'yyyy-MM-dd'),
      });
    } else {
      updateBookingDraft({ checkIn: nextCheckIn });
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12 space-y-10">
      <EditorialReveal immediate>
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-3 max-w-3xl">
            <h1 className="font-display text-4xl sm:text-5xl font-semibold text-stone-900 dark:text-stone-100 text-balance">
              {t.sections.featuredTitle}
            </h1>
            <p className="text-base text-stone-600 dark:text-stone-400">
              {t.sections.featuredSub}
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            onClick={() => setCompareModalOpen(true)}
          >
            <Columns3 className="h-4 w-4" />
            <span>
              {t.rooms.compareRooms} ({Math.max(2, compareRoomIds.length)})
            </span>
          </Button>
        </div>
      </EditorialReveal>

      {/* Interactive Date & Filter Bar */}
      <EditorialReveal immediate delay={0.07} className="rounded-xl border border-stone-200 dark:border-[#223238] bg-white dark:bg-[#121C20] p-5 space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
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
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-stone-200 dark:border-[#223238]">
          {/* Segmented Category Filter Controls via Radix Tabs */}
          <Tabs
            value={categoryFilter}
            onValueChange={(val) => setCategoryFilter(val as 'all' | RoomCategory)}
          >
            <TabsList>
              {categories.map((cat) => (
                <TabsTrigger key={cat.id} value={cat.id}>
                  {cat.label}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setBalconyOnly((v) => !v)}
              className={cn(
                'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer',
                balconyOnly
                  ? 'border-[#0F3D3E] bg-[#0F3D3E]/10 text-[#0F3D3E] dark:border-[#D4A84F] dark:text-[#D4A84F]'
                  : 'border-stone-300 dark:border-[#223238] text-stone-600 dark:text-stone-300'
              )}
            >
              <Wind className="h-3.5 w-3.5" />
              <span>{t.rooms.balconyOnly}</span>
            </button>
            <button
              type="button"
              onClick={() => setFireplaceOnly((v) => !v)}
              className={cn(
                'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer',
                fireplaceOnly
                  ? 'border-[#0F3D3E] bg-[#0F3D3E]/10 text-[#0F3D3E] dark:border-[#D4A84F] dark:text-[#D4A84F]'
                  : 'border-stone-300 dark:border-[#223238] text-stone-600 dark:text-stone-300'
              )}
            >
              <Flame className="h-3.5 w-3.5" />
              <span>{t.rooms.fireplaceOnly}</span>
            </button>
          </div>
        </div>

        {/* Dynamic Nightly Rate Range Slider & Rate Sort */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-end pt-3 border-t border-stone-200 dark:border-[#223238]">
          <div className="md:col-span-7 space-y-2">
            <div className="flex items-center justify-between gap-3">
              <label className="text-xs font-medium text-stone-500 dark:text-stone-400">
                {t.rooms.priceRange}
              </label>
              <span className="text-xs font-mono-tabular font-semibold text-stone-900 dark:text-stone-100">
                {formatMoney(activePriceRange[0], currency, site.egpPerUsd, locale)} –{' '}
                {formatMoney(activePriceRange[1], currency, site.egpPerUsd, locale)}
                <span className="font-sans font-normal text-stone-500 dark:text-stone-400 ms-1">
                  {t.rooms.perNight}
                </span>
              </span>
            </div>
            <RangeSlider
              min={catalogMinUsd}
              max={catalogMaxUsd}
              step={1}
              minStepsBetweenThumbs={1}
              value={activePriceRange}
              onValueChange={(next) => {
                if (next.length >= 2) {
                  setPriceRange([next[0], next[1]]);
                }
              }}
              dir={locale === 'ar' ? 'rtl' : 'ltr'}
              thumbLabels={[
                locale === 'ar' ? 'الحد الأدنى للسعر' : 'Minimum nightly rate',
                locale === 'ar' ? 'الحد الأقصى للسعر' : 'Maximum nightly rate',
              ]}
            />
          </div>

          <div className="md:col-span-3">
            <label className="block text-xs font-medium text-stone-500 dark:text-stone-400 mb-1.5">
              {t.rooms.sortBy}
            </label>
            <CustomSelect
              value={sortBy}
              onValueChange={(val) => setSortBy(val as SortOrder)}
              dir={locale === 'ar' ? 'rtl' : 'ltr'}
              icon={<ArrowUpDown className="h-4 w-4" />}
              ariaLabel={t.rooms.sortBy}
              options={[
                { value: 'recommended', label: t.rooms.sortRecommended },
                { value: 'price_asc', label: t.rooms.sortLowToHigh },
                { value: 'price_desc', label: t.rooms.sortHighToLow },
              ]}
            />
          </div>

          <div className="md:col-span-2 flex items-center justify-between md:justify-end gap-3 min-h-[42px]">
            <span className="text-xs font-mono-tabular text-stone-500 dark:text-stone-400">
              {locale === 'ar'
                ? `${filtered.length} من ${rooms.length} غرف`
                : `${filtered.length} of ${rooms.length} rooms`}
            </span>
            {hasAnyFilter && (
              <button
                type="button"
                onClick={resetAllFilters}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#0F3D3E] dark:text-[#D4A84F] hover:underline cursor-pointer shrink-0"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>{locale === 'ar' ? 'مسح' : 'Reset'}</span>
              </button>
            )}
          </div>
        </div>
      </EditorialReveal>

      {/* Room Cards */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((n) => (
            <Skeleton key={n} className="h-96 w-full" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-stone-200 dark:border-[#223238] bg-white dark:bg-[#121C20] p-12 text-center space-y-4">
          <p className="font-display text-2xl font-semibold">
            {locale === 'ar' ? 'لا توجد غرف مطابقة للفلتر' : 'No rooms match your current filters'}
          </p>
          <p className="text-sm text-stone-600 dark:text-stone-400">
            {locale === 'ar'
              ? 'جرّب توسيع نطاق السعر أو تقليل شروط التصفية.'
              : 'Try widening your nightly rate range or clearing the category/amenity filters.'}
          </p>
          <Button type="button" variant="outline" onClick={resetAllFilters}>
            {t.rooms.resetFilters}
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
          <AnimatePresence mode="popLayout">
            {filtered.map((room, index) => {
              const available =
                room.status !== 'maintenance' &&
                isRoomAvailableForRange(
                  room.id,
                  bookingDraft.checkIn,
                  bookingDraft.checkOut,
                  slots
                );
              const nightly = nightlyPriceUsd(room.basePriceUsd, site.seasonalMultiplier);
              const roomTitle = locale === 'ar' ? room.nameAr : room.nameEn;

              return (
                <AnimatedRoomCard
                  key={room.id}
                  index={index}
                  mode="filter"
                  imageSrc={room.images[0]}
                  imageAlt={roomTitle}
                  onImageClick={() => navigate('room-detail', room.slug)}
                >
                  <div className="p-6 flex flex-col flex-1 justify-between gap-5">
                    <div className="space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="text-stone-500 dark:text-stone-400 font-mono-tabular">
                          {room.sizeSqm} {t.rooms.sqm} · {t.rooms.upTo} {room.maxGuests} {t.rooms.guests}
                        </span>
                        <span
                          className={cn(
                            'inline-flex items-center gap-1 font-medium',
                            available
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-amber-700 dark:text-amber-400'
                          )}
                        >
                          {available ? <Check className="h-3.5 w-3.5" /> : <Sparkles className="h-3.5 w-3.5" />}
                          {available ? t.rooms.available : t.rooms.bookedDates}
                        </span>
                      </div>

                      <h2 className="font-display text-2xl font-semibold text-stone-900 dark:text-stone-100">
                        {roomTitle}
                      </h2>

                      <p className="text-xs text-stone-500 dark:text-stone-400">
                        {locale === 'ar' ? room.bedConfigAr : room.bedConfigEn}
                      </p>

                      <p className="text-sm text-stone-600 dark:text-stone-400 line-clamp-3 leading-relaxed">
                        {locale === 'ar' ? room.descriptionAr : room.descriptionEn}
                      </p>

                      <p className="text-xs text-stone-500 dark:text-stone-400 pt-1">
                        {room.amenities.slice(0, 5).join(' · ')}
                      </p>
                    </div>

                    <div className="pt-4 border-t border-stone-200 dark:border-[#223238] space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <span className="text-lg font-semibold font-mono-tabular text-stone-900 dark:text-stone-100">
                            {formatMoney(nightly, currency, site.egpPerUsd, locale)}
                          </span>
                          <span className="text-xs text-stone-500 dark:text-stone-400 ms-1">
                            {t.rooms.perNight}
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() => toggleCompareRoom(room.id)}
                          aria-pressed={compareRoomIds.includes(room.id)}
                          className={cn(
                            'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0',
                            compareRoomIds.includes(room.id)
                              ? 'border-[#0F3D3E] bg-[#0F3D3E]/10 text-[#0F3D3E] dark:border-[#D4A84F] dark:text-[#D4A84F]'
                              : 'border-stone-200 dark:border-[#223238] text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-[#18252A]'
                          )}
                        >
                          {compareRoomIds.includes(room.id) ? (
                            <Check className="h-3.5 w-3.5" />
                          ) : (
                            <Columns3 className="h-3.5 w-3.5" />
                          )}
                          <span>
                            {compareRoomIds.includes(room.id)
                              ? t.rooms.compareAdded
                              : t.rooms.compareAdd}
                          </span>
                        </button>
                      </div>

                      <div className="flex items-center justify-end gap-2">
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
                          disabled={!available}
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
          </AnimatePresence>
        </div>
      )}
    </div>
  );
}
