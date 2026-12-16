import { useMemo, useState } from 'react';
import {
  BedDouble,
  Check,
  Columns3,
  Flame,
  Maximize2,
  Minus,
  Plus,
  Users,
  Wind,
  X,
} from 'lucide-react';
import { useAppStore } from '../../store/useAppStore.ts';
import { useAvailability, useRooms, useSiteContent } from '../../hooks/useHotelData.ts';
import { DEFAULT_SITE_CONTENT } from '../../data/seedCatalog.ts';
import { getTranslations } from '../../i18n/translations.ts';
import { cn, formatMoney, isRoomAvailableForRange } from '../../lib/utils.ts';
import type { Room, RoomCategory } from '../../domain/types.ts';
import { Button } from '../../components/ui/button.tsx';
import { CustomSelect } from '../../components/ui/select.tsx';
import { Switch } from '../../components/ui/switch.tsx';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../../components/ui/dialog.tsx';
import { SafeImage } from '../../components/layout/SafeImage.tsx';
import { nightlyPriceUsd } from '../../lib/pricing.ts';

const AMENITY_AR_MAP: Record<string, string> = {
  AC: 'تكييف هواء مستقل',
  'Private Bathroom': 'حمام خاص',
  'Decorative Fireplace': 'مدفأة كلاسيكية',
  Balcony: 'شرفة خاصة',
  'City View': 'إطلالة على وسط المدينة',
  'Free WiFi': 'واي فاي سريع مجاني',
  'Breakfast Included': 'إفطار مصري مجاني',
  Minibar: 'ميني بار',
  'Flat-Screen TV': 'تلفاز بشاشة مسطحة',
  'Safety Deposit Box': 'خزنة أمان شخصية',
};

const CATEGORY_LABEL: Record<RoomCategory, { en: string; ar: string }> = {
  single: { en: 'Single Category', ar: 'فئة فردية' },
  double: { en: 'Double Category', ar: 'فئة مزدوجة' },
  twin: { en: 'Twin Category', ar: 'فئة توأم' },
  triple: { en: 'Triple Category', ar: 'فئة ثلاثية' },
  quadruple: { en: 'Quadruple Suite', ar: 'فئة رباعية' },
};

export function RoomCompareModal() {
  const {
    locale,
    currency,
    bookingDraft,
    updateBookingDraft,
    compareRoomIds,
    compareModalOpen,
    setCompareModalOpen,
    setCompareRoomIds,
    toggleCompareRoom,
    navigate,
  } = useAppStore();

  const { data: rooms = [] } = useRooms();
  const { data: slots = [] } = useAvailability();
  const { data: site = DEFAULT_SITE_CONTENT } = useSiteContent();
  const t = getTranslations(locale);
  const isAr = locale === 'ar';

  const [differencesOnly, setDifferencesOnly] = useState(false);

  const selectedRooms: Room[] = useMemo(() => {
    const mapped = compareRoomIds
      .map((id) => rooms.find((r) => r.id === id))
      .filter((r): r is Room => Boolean(r));
    if (mapped.length > 0) return mapped;
    return rooms.slice(0, 3);
  }, [compareRoomIds, rooms]);

  const unselectedRooms = useMemo(() => {
    const activeSet = new Set(selectedRooms.map((r) => r.id));
    return rooms.filter((r) => !activeSet.has(r.id));
  }, [rooms, selectedRooms]);

  const allAmenities = useMemo(() => {
    const ordered: string[] = [];
    const seen = new Set<string>();
    for (const room of selectedRooms) {
      for (const item of room.amenities) {
        if (!seen.has(item)) {
          seen.add(item);
          ordered.push(item);
        }
      }
    }
    return ordered;
  }, [selectedRooms]);

  const visibleAmenities = useMemo(() => {
    if (!differencesOnly || selectedRooms.length < 2) return allAmenities;
    return allAmenities.filter((amenity) => {
      const hasCount = selectedRooms.filter((r) => r.amenities.includes(amenity)).length;
      return hasCount > 0 && hasCount < selectedRooms.length;
    });
  }, [allAmenities, differencesOnly, selectedRooms]);

  const maxAreaSqm = useMemo(
    () => Math.max(1, ...selectedRooms.map((r) => r.sizeSqm)),
    [selectedRooms]
  );

  const multiplier = site.seasonalMultiplier || 1;

  const applyPreset = (ids: string[]) => {
    const validIds = ids.filter((id) => rooms.some((r) => r.id === id));
    if (validIds.length > 0) {
      setCompareRoomIds(validIds);
    }
  };

  const replaceRoomAt = (index: number, nextRoomId: string) => {
    const next = [...selectedRooms.map((r) => r.id)];
    const existingOtherIdx = next.indexOf(nextRoomId);
    if (existingOtherIdx !== -1 && existingOtherIdx !== index) {
      // Swap positions if already present
      const currentAtIdx = next[index];
      next[index] = nextRoomId;
      next[existingOtherIdx] = currentAtIdx;
    } else {
      next[index] = nextRoomId;
    }
    setCompareRoomIds(next);
  };

  const specRows: {
    id: string;
    label: string;
    differs: boolean;
    renderCell: (room: Room) => React.ReactNode;
  }[] = [
    {
      id: 'category',
      label: isAr ? 'الفئة والطابق' : 'Category & Unit',
      differs: new Set(selectedRooms.map((r) => r.category)).size > 1,
      renderCell: (room) => (
        <div className="space-y-0.5 text-xs">
          <p className="font-medium text-stone-900 dark:text-stone-100">
            {isAr ? CATEGORY_LABEL[room.category].ar : CATEGORY_LABEL[room.category].en}
          </p>
          <p className="font-mono-tabular text-stone-500 dark:text-stone-400">
            {isAr ? `غرفة ${room.roomNumber} · الطابق ${room.floor}` : `Unit ${room.roomNumber} · Floor ${room.floor}`}
          </p>
        </div>
      ),
    },
    {
      id: 'beds',
      label: isAr ? 'تكوين الأسرّة' : 'Bed Configuration',
      differs: new Set(selectedRooms.map((r) => r.bedConfigEn)).size > 1,
      renderCell: (room) => (
        <div className="flex items-start gap-2 text-xs text-stone-800 dark:text-stone-200">
          <BedDouble className="h-4 w-4 shrink-0 mt-0.5 text-[#0F3D3E] dark:text-[#D4A84F]" />
          <span className="font-medium leading-snug">
            {isAr ? room.bedConfigAr : room.bedConfigEn}
          </span>
        </div>
      ),
    },
    {
      id: 'size',
      label: isAr ? 'المساحة بالمتر المربع' : 'Square Footage',
      differs: new Set(selectedRooms.map((r) => r.sizeSqm)).size > 1,
      renderCell: (room) => {
        const pct = Math.round((room.sizeSqm / maxAreaSqm) * 100);
        const isLargest = selectedRooms.length > 1 && room.sizeSqm === maxAreaSqm;
        return (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 font-mono-tabular font-semibold text-stone-900 dark:text-stone-100">
                <Maximize2 className="h-3.5 w-3.5 text-[#0F3D3E] dark:text-[#D4A84F]" />
                {room.sizeSqm} {t.rooms.sqm}
                <span className="text-stone-500 dark:text-stone-400 font-normal">
                  ({Math.round(room.sizeSqm * 10.764)} ft²)
                </span>
              </span>
              {isLargest && (
                <span className="text-[11px] font-medium text-[#0F3D3E] dark:text-[#D4A84F]">
                  {isAr ? 'الأوسع' : 'Largest'}
                </span>
              )}
            </div>
            <div className="h-1.5 w-full rounded-full bg-stone-100 dark:bg-[#0B1215] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#0F3D3E] dark:bg-[#D4A84F]"
                style={{ width: `${Math.max(18, pct)}%` }}
              />
            </div>
          </div>
        );
      },
    },
    {
      id: 'capacity',
      label: isAr ? 'الحد الأقصى للضيوف' : 'Guest Capacity',
      differs: new Set(selectedRooms.map((r) => r.maxGuests)).size > 1,
      renderCell: (room) => (
        <div className="flex items-center gap-2 text-xs font-mono-tabular font-medium text-stone-800 dark:text-stone-200">
          <Users className="h-4 w-4 text-[#0F3D3E] dark:text-[#D4A84F]" />
          <span>
            {t.rooms.upTo} {room.maxGuests} {t.rooms.guests}
          </span>
        </div>
      ),
    },
    {
      id: 'features',
      label: isAr ? 'الشرفة والمدفأة والإطلالة' : 'Balcony, Fireplace & View',
      differs:
        new Set(
          selectedRooms.map((r) => `${r.hasBalcony}-${r.hasFireplace}-${r.viewType}`)
        ).size > 1,
      renderCell: (room) => (
        <div className="space-y-1.5 text-xs">
          <div className="flex items-center gap-1.5">
            <Wind
              className={cn(
                'h-3.5 w-3.5 shrink-0',
                room.hasBalcony
                  ? 'text-[#0F3D3E] dark:text-[#D4A84F]'
                  : 'text-stone-300 dark:text-stone-700'
              )}
            />
            <span
              className={
                room.hasBalcony
                  ? 'text-stone-800 dark:text-stone-200 font-medium'
                  : 'text-stone-400 dark:text-stone-500'
              }
            >
              {room.hasBalcony
                ? isAr
                  ? 'شرفة خاصة'
                  : 'Private Balcony'
                : isAr
                  ? 'بدون شرفة'
                  : 'No balcony'}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <Flame
              className={cn(
                'h-3.5 w-3.5 shrink-0',
                room.hasFireplace
                  ? 'text-[#B88A36] dark:text-[#D4A84F]'
                  : 'text-stone-300 dark:text-stone-700'
              )}
            />
            <span
              className={
                room.hasFireplace
                  ? 'text-stone-800 dark:text-stone-200 font-medium'
                  : 'text-stone-400 dark:text-stone-500'
              }
            >
              {room.hasFireplace
                ? isAr
                  ? 'مدفأة كلاسيكية'
                  : 'Decorative Fireplace'
                : isAr
                  ? 'بدون مدفأة'
                  : 'No fireplace'}
            </span>
          </div>
        </div>
      ),
    },
  ];

  const visibleSpecRows = differencesOnly
    ? specRows.filter((row) => row.differs)
    : specRows;

  return (
    <Dialog open={compareModalOpen} onOpenChange={setCompareModalOpen}>
      <DialogContent className="max-w-6xl p-0 overflow-hidden">
        <div className="p-6 border-b border-stone-200 dark:border-[#223238] space-y-4">
          <DialogHeader>
            <div className="flex items-center gap-2 text-xs font-medium text-[#0F3D3E] dark:text-[#D4A84F]">
              <Columns3 className="h-4 w-4" />
              <span>
                {isAr ? 'مقارنة تفاعلية جنباً إلى جنب' : 'Side-by-Side Room Comparison'}
              </span>
            </div>
            <DialogTitle className="font-display text-2xl sm:text-3xl font-semibold">
              {isAr
                ? 'قارن المرافق والأسرّة والمساحة عبر الفئات'
                : 'Compare Amenities, Bed Types & Room Sizes'}
            </DialogTitle>
          </DialogHeader>

          {/* Controls Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="text-stone-500 dark:text-stone-400 me-1">
                {isAr ? 'مقارنات سريعة:' : 'Presets:'}
              </span>
              <button
                type="button"
                onClick={() => applyPreset(['room-budget-single', 'room-deluxe-single-fireplace'])}
                className="px-2.5 py-1.5 rounded-md border border-stone-200 dark:border-[#223238] hover:bg-stone-100 dark:hover:bg-[#18252A] font-medium cursor-pointer"
              >
                {isAr ? 'الفردية (اقتصادية مقابل ديلوكس)' : 'Solo Tiers'}
              </button>
              <button
                type="button"
                onClick={() =>
                  applyPreset([
                    'room-deluxe-double-balcony',
                    'room-twin-city-view',
                    'room-twin-balcony',
                  ])
                }
                className="px-2.5 py-1.5 rounded-md border border-stone-200 dark:border-[#223238] hover:bg-stone-100 dark:hover:bg-[#18252A] font-medium cursor-pointer"
              >
                {isAr ? 'المزدوجة والتوأم' : 'Double vs Twin'}
              </button>
              <button
                type="button"
                onClick={() =>
                  applyPreset([
                    'room-deluxe-double-balcony',
                    'room-triple-balcony',
                    'room-luxury-quadruple',
                  ])
                }
                className="px-2.5 py-1.5 rounded-md border border-stone-200 dark:border-[#223238] hover:bg-stone-100 dark:hover:bg-[#18252A] font-medium cursor-pointer"
              >
                {isAr ? 'العائلات والمجموعات' : 'Suites & Groups'}
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-4">
              {selectedRooms.length < 4 && unselectedRooms.length > 0 && (
                <CustomSelect
                  value="__add__"
                  onValueChange={(val) => {
                    if (val !== '__add__') {
                      setCompareRoomIds([...selectedRooms.map((r) => r.id), val]);
                    }
                  }}
                  dir={isAr ? 'rtl' : 'ltr'}
                  triggerClassName="min-h-[34px] py-1 text-xs w-48"
                  icon={<Plus className="h-3.5 w-3.5" />}
                  options={[
                    {
                      value: '__add__',
                      label: isAr ? 'إضافة غرفة للمقارنة...' : 'Add room to compare...',
                    },
                    ...unselectedRooms.map((r) => ({
                      value: r.id,
                      label: isAr ? r.nameAr : r.nameEn,
                    })),
                  ]}
                  ariaLabel={isAr ? 'إضافة غرفة للمقارنة' : 'Add room to compare'}
                />
              )}

              <label className="inline-flex items-center gap-2 text-xs font-medium text-stone-700 dark:text-stone-300 cursor-pointer">
                <Switch
                  checked={differencesOnly}
                  onCheckedChange={setDifferencesOnly}
                  aria-label={isAr ? 'إظهار الفروقات فقط' : 'Show differences only'}
                />
                <span>{isAr ? 'إظهار الفروقات فقط' : 'Differences only'}</span>
              </label>
            </div>
          </div>
        </div>

        {/* Comparison Grid Body */}
        <div className="overflow-x-auto max-h-[68vh] overflow-y-auto">
          <table className="w-full border-collapse min-w-[700px] text-start">
            <thead className="sticky top-0 z-10 bg-stone-50 dark:bg-[#0B1215] border-b border-stone-200 dark:border-[#223238]">
              <tr>
                <th className="w-48 p-4 text-start align-bottom text-xs font-medium text-stone-500 dark:text-stone-400">
                  <div>
                    <p>{isAr ? 'المقارنة للتواريخ:' : 'Dates checked:'}</p>
                    <p className="font-mono-tabular text-stone-800 dark:text-stone-200 mt-0.5">
                      {bookingDraft.checkIn} → {bookingDraft.checkOut}
                    </p>
                  </div>
                </th>

                {selectedRooms.map((room, colIdx) => {
                  const nightly = nightlyPriceUsd(room.basePriceUsd, multiplier);
                  const available =
                    room.status !== 'maintenance' &&
                    isRoomAvailableForRange(
                      room.id,
                      bookingDraft.checkIn,
                      bookingDraft.checkOut,
                      slots
                    );

                  return (
                    <th
                      key={room.id}
                      className="p-4 text-start align-top border-s border-stone-200 dark:border-[#223238] min-w-[210px]"
                    >
                      <div className="space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <CustomSelect
                            value={room.id}
                            onValueChange={(nextId) => replaceRoomAt(colIdx, nextId)}
                            dir={isAr ? 'rtl' : 'ltr'}
                            triggerClassName="min-h-[30px] py-1 text-xs font-medium flex-1"
                            options={rooms.map((opt) => ({
                              value: opt.id,
                              label: isAr ? opt.nameAr : opt.nameEn,
                            }))}
                            ariaLabel={`Select room column ${colIdx + 1}`}
                          />
                          {selectedRooms.length > 2 && (
                            <button
                              type="button"
                              onClick={() => toggleCompareRoom(room.id)}
                              aria-label={isAr ? 'إزالة من المقارنة' : 'Remove from comparison'}
                              className="h-7 w-7 rounded-md border border-stone-200 dark:border-[#223238] inline-flex items-center justify-center text-stone-500 hover:text-stone-900 dark:hover:text-white cursor-pointer shrink-0"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>

                        <div className="aspect-[16/10] rounded-lg overflow-hidden border border-stone-200 dark:border-[#223238]">
                          <SafeImage
                            src={room.images[0]}
                            alt={isAr ? room.nameAr : room.nameEn}
                            className="h-full w-full object-cover"
                          />
                        </div>

                        <div className="space-y-1">
                          <p className="font-display text-lg font-semibold text-stone-900 dark:text-stone-100 leading-snug">
                            {isAr ? room.nameAr : room.nameEn}
                          </p>
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="font-mono-tabular text-base font-semibold text-[#0F3D3E] dark:text-[#D4A84F]">
                              {formatMoney(nightly, currency, site.egpPerUsd, locale)}{' '}
                              <span className="font-sans text-xs font-normal text-stone-500 dark:text-stone-400">
                                {t.rooms.perNight}
                              </span>
                            </span>
                            <span
                              className={cn(
                                'text-[11px] font-medium',
                                available
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : 'text-amber-700 dark:text-amber-400'
                              )}
                            >
                              {available
                                ? t.rooms.available
                                : isAr
                                  ? 'غير متاحة'
                                  : 'Unavailable'}
                            </span>
                          </div>
                        </div>
                      </div>
                    </th>
                  );
                })}
              </tr>
            </thead>

            <tbody className="divide-y divide-stone-200 dark:divide-[#223238]">
              {visibleSpecRows.map((row) => (
                <tr key={row.id} className="hover:bg-stone-50/70 dark:hover:bg-[#18252A]/40">
                  <td className="p-4 text-xs font-semibold text-stone-600 dark:text-stone-300 align-top">
                    {row.label}
                  </td>
                  {selectedRooms.map((room) => (
                    <td
                      key={room.id}
                      className="p-4 border-s border-stone-200 dark:border-[#223238] align-top"
                    >
                      {row.renderCell(room)}
                    </td>
                  ))}
                </tr>
              ))}

              {/* Section Header: Amenities Matrix */}
              <tr className="bg-stone-100/70 dark:bg-[#0B1215]/70">
                <td
                  colSpan={selectedRooms.length + 1}
                  className="px-4 py-2.5 text-xs font-semibold text-stone-700 dark:text-stone-200"
                >
                  {isAr ? 'مقارنة المرافق والخدمات المشمولة' : 'Included Amenities Checklist'}
                </td>
              </tr>

              {visibleAmenities.length === 0 ? (
                <tr>
                  <td
                    colSpan={selectedRooms.length + 1}
                    className="p-6 text-center text-xs text-stone-500 dark:text-stone-400"
                  >
                    {isAr
                      ? 'تتطابق جميع الغرف المختارة في هذه المزايا.'
                      : 'All selected rooms share identical amenities for these items.'}
                  </td>
                </tr>
              ) : (
                visibleAmenities.map((amenity) => (
                  <tr key={amenity} className="hover:bg-stone-50/70 dark:hover:bg-[#18252A]/40">
                    <td className="px-4 py-3 text-xs font-medium text-stone-700 dark:text-stone-300">
                      {isAr ? AMENITY_AR_MAP[amenity] ?? amenity : amenity}
                    </td>
                    {selectedRooms.map((room) => {
                      const included = room.amenities.includes(amenity);
                      return (
                        <td
                          key={room.id}
                          className="px-4 py-3 border-s border-stone-200 dark:border-[#223238] text-xs"
                        >
                          {included ? (
                            <span className="inline-flex items-center gap-1.5 font-medium text-emerald-700 dark:text-emerald-400">
                              <Check className="h-3.5 w-3.5" />
                              <span>{isAr ? 'متوفر' : 'Included'}</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 text-stone-400 dark:text-stone-500">
                              <Minus className="h-3.5 w-3.5" />
                              <span>{isAr ? 'غير مشمول' : 'Not included'}</span>
                            </span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))
              )}

              {/* Bottom Action Row */}
              <tr className="bg-stone-50/80 dark:bg-[#0B1215]/80">
                <td className="p-4 text-xs font-medium text-stone-500 dark:text-stone-400">
                  {isAr ? 'احجز مباشرة' : 'Next Step'}
                </td>
                {selectedRooms.map((room) => {
                  const available =
                    room.status !== 'maintenance' &&
                    isRoomAvailableForRange(
                      room.id,
                      bookingDraft.checkIn,
                      bookingDraft.checkOut,
                      slots
                    );
                  return (
                    <td
                      key={room.id}
                      className="p-4 border-s border-stone-200 dark:border-[#223238]"
                    >
                      <div className="flex flex-col gap-2">
                        <Button
                          type="button"
                          size="sm"
                          disabled={!available}
                          onClick={() => {
                            updateBookingDraft({ roomId: room.id });
                            setCompareModalOpen(false);
                            navigate('book');
                          }}
                        >
                          {t.rooms.bookNow}
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            setCompareModalOpen(false);
                            navigate('room-detail', room.slug);
                          }}
                        >
                          {t.rooms.viewDetails}
                        </Button>
                      </div>
                    </td>
                  );
                })}
              </tr>
            </tbody>
          </table>
        </div>
      </DialogContent>
    </Dialog>
  );
}
