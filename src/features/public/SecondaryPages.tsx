import { useEffect, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  Car,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Coffee,
  Compass,
  Copy,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Plane,
  Shield,
  Shirt,
  Star,
  Sun,
  TrainFront,
  Utensils,
  Wifi,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAppStore } from '../../store/useAppStore.ts';
import { useAuth } from '../../hooks/useAuth.tsx';
import {
  useApprovedReviews,
  useRooms,
  useSiteContent,
  useSubmitReview,
} from '../../hooks/useHotelData.ts';
import { DEFAULT_SITE_CONTENT, HOTEL_IMAGES } from '../../data/seedCatalog.ts';
import {
  contactFormSchema,
  reviewFormSchema,
  type ContactFormValues,
  type ReviewFormValues,
} from '../../domain/types.ts';
import { Button } from '../../components/ui/button.tsx';
import { Input, Textarea } from '../../components/ui/input.tsx';
import { CustomSelect } from '../../components/ui/select.tsx';
import { Tabs, TabsList, TabsTrigger } from '../../components/ui/switch.tsx';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../../components/ui/dialog.tsx';
import { EditorialCard, EditorialReveal } from '../../components/ui/editorial-motion.tsx';
import { SafeImage } from '../../components/layout/SafeImage.tsx';
import { DowntownCairoMap } from './DowntownCairoMap.tsx';
import { buildWhatsAppUrl } from '../../lib/contact.ts';

export function AmenitiesPage() {
  const { locale, navigate } = useAppStore();
  const isAr = locale === 'ar';
  const [group, setGroup] = useState<'all' | 'dining' | 'comfort' | 'concierge'>('all');

  const amenities = [
    {
      icon: Coffee,
      group: 'dining' as const,
      titleEn: 'Complimentary Egyptian Breakfast',
      titleAr: 'إفطار مصري مجاني يومياً',
      descEn: 'Fresh baladi bread, warm falafel, eggs, seasonal Egyptian mango, cheeses, and mint tea served daily 07:30–10:30.',
      descAr: 'خبز بلدي طازج، فلافل، بيض، مانجو موسمية، أجبان، وشاي بالنعناع يقدم يومياً من 07:30 حتى 10:30.',
    },
    {
      icon: Sun,
      group: 'dining' as const,
      titleEn: 'Sunlit Terrace & Restaurant Lounge',
      titleAr: 'تراس مشمس ومطعم',
      descEn: 'Relax above Gawad Housny Street with evening tea, dinner service, and views over Belle Époque Cairo.',
      descAr: 'استرخِ فوق شارع جواد حسني مع الشاي المسائي والمأكولات وإطلالة على معمار وسط البلد.',
    },
    {
      icon: Wifi,
      group: 'comfort' as const,
      titleEn: 'High-Speed Fiber WiFi',
      titleAr: 'واي فاي سريع مجاني',
      descEn: 'Reliable coverage across all 4th-floor rooms and common terrace areas for remote calls and streaming.',
      descAr: 'تغطية قوية في جميع غرف الطابق الرابع والتراس للعمل عن بُعد ومكالمات الفيديو.',
    },
    {
      icon: Clock,
      group: 'concierge' as const,
      titleEn: '24-Hour Front Desk & Luggage Storage',
      titleAr: 'استقبال 24 ساعة وحفظ الأمتعة',
      descEn: 'Late-night airport arrivals welcomed warmly anytime with free luggage storage before check-in or after check-out.',
      descAr: 'نرحب بوصول الرحلات المتأخرة في أي وقت مع حفظ الأمتعة مجاناً قبل الدخول وبعد المغادرة.',
    },
    {
      icon: Car,
      group: 'concierge' as const,
      titleEn: 'Cairo Airport Transfers (CAI)',
      titleAr: 'توصيل من وإلى مطار القاهرة',
      descEn: 'Pre-arranged private air-conditioned sedan pickups directly from Cairo International Airport (CAI) arrivals.',
      descAr: 'سيارات خاصة مكيفة لاستقبالكم من مطار القاهرة الدولي مباشرة إلى الفندق.',
    },
    {
      icon: Compass,
      group: 'concierge' as const,
      titleEn: 'Private Tours & Desert Excursions',
      titleAr: 'جولات سياحية منظمة',
      descEn: 'Fair-priced Giza Pyramids, Saqqara, Islamic Cairo, and Nile cruise itineraries coordinated by Manager Mahmoud.',
      descAr: 'تنسيق رحلات الأهرامات وسقارة والقاهرة الإسلامية بأسعار عادلة بإشراف المدير محمود.',
    },
    {
      icon: Shield,
      group: 'comfort' as const,
      titleEn: 'In-Room Safety Boxes, AC & Soundproofing',
      titleAr: 'خزائن أمان وتكييف وعزل صوتي',
      descEn: 'Every room features private air conditioning, acoustic window glazing, private bathroom, and secure valuables box.',
      descAr: 'كل غرفة مجهزة بتكييف مستقل وعزل صوتي وحمام خاص وخزنة شخصية.',
    },
    {
      icon: Shirt,
      group: 'comfort' as const,
      titleEn: 'Daily Housekeeping & Same-Day Laundry',
      titleAr: 'تنظيف يومي وخدمة غسيل الملابس',
      descEn: 'Same-day laundry and pressing service plus spotless daily room refresh with crisp cotton linens.',
      descAr: 'خدمة غسيل وكي الملابس في نفس اليوم مع عناية يومية بنظافة الغرف والأغطية القطنية.',
    },
  ];

  const filtered = amenities.filter((a) => group === 'all' || a.group === group);

  const breakfastItems = isAr
    ? [
        'خبز بلدي دافئ من مخبز الحي',
        'طعمية (فلافل) مقرمشة وفول بالكمون وزيت الزيتون',
        'بيض طازج حسب اختيارك + جبنة قريش ورومي',
        'مانجو موسمية أو فواكه طازجة ومربى وعسل',
        'شاي بالنعناع الطازج وقهوة تركية أو أمريكانو',
      ]
    : [
        'Warm neighborhood baladi bread & flaky feteer',
        'Freshly fried taameya (falafel) & slow-simmered ful medames',
        'Eggs cooked to order, white feta & aged Egyptian cheeses',
        'Seasonal Cairo mango or citrus, local honey & jams',
        'Fresh mint tea, hibiscus infusion, and Turkish or filter coffee',
      ];

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12 space-y-12">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="max-w-3xl space-y-3">
          <h1 className="font-display text-4xl sm:text-5xl font-semibold text-balance">
            {isAr ? 'المرافق والضيافة' : 'Amenities & Hospitality'}
          </h1>
          <p className="text-base text-stone-600 dark:text-stone-400">
            {isAr
              ? 'كل ما تحتاجه لإقامة هادئة ومريحة في قلب وسط البلد.'
              : 'Everything designed for an effortless, comfortable stay in Downtown Cairo.'}
          </p>
        </div>

        <Tabs value={group} onValueChange={(v) => setGroup(v as typeof group)}>
          <TabsList>
            <TabsTrigger value="all">{isAr ? 'الكل' : 'All'}</TabsTrigger>
            <TabsTrigger value="dining">{isAr ? 'الإفطار والتراس' : 'Dining & Terrace'}</TabsTrigger>
            <TabsTrigger value="comfort">{isAr ? 'راحة الغرف' : 'Room Comfort'}</TabsTrigger>
            <TabsTrigger value="concierge">{isAr ? 'الاستقبال والجولات' : 'Concierge'}</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {filtered.map((item, idx) => {
          const Icon = item.icon;
          return (
            <EditorialCard
              key={item.titleEn}
              index={idx}
              className="rounded-xl border border-stone-200 dark:border-[#223238] bg-white dark:bg-[#121C20] p-6 space-y-3"
            >
              <Icon className="h-5 w-5 text-[#0F3D3E] dark:text-[#D4A84F]" />
              <h2 className="font-semibold text-base text-stone-900 dark:text-stone-100">
                {isAr ? item.titleAr : item.titleEn}
              </h2>
              <p className="text-sm text-stone-600 dark:text-stone-400 leading-relaxed">
                {isAr ? item.descAr : item.descEn}
              </p>
            </EditorialCard>
          );
        })}
      </div>

      {/* Morning Terrace Breakfast Showcase */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch rounded-xl border border-stone-200 dark:border-[#223238] bg-white dark:bg-[#121C20] overflow-hidden">
        <div className="lg:col-span-5 min-h-[260px]">
          <SafeImage
            src={HOTEL_IMAGES.cairoBreakfast}
            alt="Complimentary Egyptian breakfast spread on the terrace"
            className="h-full w-full object-cover"
          />
        </div>
        <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#0F3D3E] dark:text-[#D4A84F]">
              <Utensils className="h-4 w-4" />
              <span>
                {isAr ? 'يُقدّم يومياً 07:30 – 10:30 · مجاناً مع كل غرفة' : 'Served Daily 07:30 – 10:30 · Included with Every Stay'}
              </span>
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-stone-900 dark:text-stone-100">
              {isAr ? 'قائمة الإفطار المصري الصباحي' : 'On the Morning Terrace Table'}
            </h2>
            <ul className="space-y-2 text-sm text-stone-600 dark:text-stone-300 pt-1">
              {breakfastItems.map((dish) => (
                <li key={dish} className="flex items-start gap-2">
                  <Check className="h-4 w-4 mt-0.5 text-[#0F3D3E] dark:text-[#D4A84F] shrink-0" />
                  <span>{dish}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="flex flex-wrap gap-3">
            <Button type="button" onClick={() => navigate('book')}>
              {isAr ? 'احجز إقامتك الآن' : 'Book Your Stay'}
            </Button>
            <Button type="button" variant="outline" onClick={() => navigate('cairo-guide')}>
              {isAr ? 'استكشف الجولات والتوصيل' : 'Explore Transfers & Tours'}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function GalleryPage() {
  const { locale, navigate } = useAppStore();
  const isAr = locale === 'ar';
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'Terrace' | 'Rooms' | 'Suites' | 'Dining'>('all');
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const photos = [
    {
      src: HOTEL_IMAGES.heroTerrace,
      title: isAr ? 'التراس المطل على وسط البلد وقت الغروب' : 'Golden Hour Downtown Cairo Terrace',
      category: 'Terrace' as const,
      categoryLabel: isAr ? 'التراس' : 'Terrace',
    },
    {
      src: HOTEL_IMAGES.deluxeFireplace,
      title: isAr ? 'الغرفة الفردية الديلوكس مع مدفأة وشرفة' : 'Deluxe Single Room with Fireplace & Balcony',
      category: 'Rooms' as const,
      categoryLabel: isAr ? 'الغرف' : 'Rooms',
    },
    {
      src: HOTEL_IMAGES.deluxeDoubleBalcony,
      title: isAr ? 'الغرفة المزدوجة الديلوكس بشرفة خاصة' : 'Deluxe Double Room with Balcony',
      category: 'Rooms' as const,
      categoryLabel: isAr ? 'الغرف' : 'Rooms',
    },
    {
      src: HOTEL_IMAGES.twinCityView,
      title: isAr ? 'غرفة توأم بإطلالة على وسط القاهرة' : 'Twin Room with City View',
      category: 'Rooms' as const,
      categoryLabel: isAr ? 'الغرف' : 'Rooms',
    },
    {
      src: HOTEL_IMAGES.luxuryQuadruple,
      title: isAr ? 'الجناح الرباعي الفاخر' : 'Luxury Quadruple Suite',
      category: 'Suites' as const,
      categoryLabel: isAr ? 'الأجنحة' : 'Suites',
    },
    {
      src: HOTEL_IMAGES.cairoBreakfast,
      title: isAr ? 'الإفطار المصري الطازج على التراس' : 'Morning Egyptian Breakfast Spread',
      category: 'Dining' as const,
      categoryLabel: isAr ? 'المطعم' : 'Dining',
    },
  ];

  const visiblePhotos = photos.filter((p) => categoryFilter === 'all' || p.category === categoryFilter);
  const activePhoto = activeIndex !== null ? visiblePhotos[activeIndex] ?? null : null;

  useEffect(() => {
    if (activeIndex === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') {
        setActiveIndex((prev) => (prev === null ? null : (prev + 1) % visiblePhotos.length));
      } else if (e.key === 'ArrowLeft') {
        setActiveIndex((prev) =>
          prev === null ? null : (prev - 1 + visiblePhotos.length) % visiblePhotos.length
        );
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeIndex, visiblePhotos.length]);

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12 space-y-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="max-w-2xl space-y-2">
          <h1 className="font-display text-4xl sm:text-5xl font-semibold">
            {isAr ? 'معرض الصور' : 'Photo Gallery'}
          </h1>
          <p className="text-base text-stone-600 dark:text-stone-400">
            {isAr
              ? 'نظرة على غرفنا التراثية وإطلالات وسط البلد وتراس الإفطار.'
              : 'Inside our 4th-floor Belle Époque rooms, private balconies, and Cairo breakfast terrace.'}
          </p>
        </div>

        <Tabs
          value={categoryFilter}
          onValueChange={(val) => {
            setActiveIndex(null);
            setCategoryFilter(val as typeof categoryFilter);
          }}
        >
          <TabsList>
            <TabsTrigger value="all">{isAr ? 'الكل' : 'All'}</TabsTrigger>
            <TabsTrigger value="Rooms">{isAr ? 'الغرف' : 'Rooms'}</TabsTrigger>
            <TabsTrigger value="Suites">{isAr ? 'الأجنحة' : 'Suites'}</TabsTrigger>
            <TabsTrigger value="Terrace">{isAr ? 'التراس' : 'Terrace'}</TabsTrigger>
            <TabsTrigger value="Dining">{isAr ? 'الإفطار' : 'Dining'}</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {visiblePhotos.map((photo, idx) => (
          <EditorialCard
            key={photo.src}
            index={idx}
            className="rounded-xl border border-stone-200 dark:border-[#223238] bg-white dark:bg-[#121C20] overflow-hidden"
          >
            <button
              type="button"
              onClick={() => setActiveIndex(idx)}
              className="w-full group text-start cursor-pointer"
            >
              <div className="aspect-[4/3] overflow-hidden">
                <SafeImage
                  src={photo.src}
                  alt={photo.title}
                  className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.06]"
                />
              </div>
              <div className="p-4 flex items-center justify-between gap-2">
                <span className="text-sm font-medium text-stone-900 dark:text-stone-100">
                  {photo.title}
                </span>
                <span className="text-xs text-stone-500 dark:text-stone-400">{photo.categoryLabel}</span>
              </div>
            </button>
          </EditorialCard>
        ))}
      </div>

      <div className="rounded-xl border border-stone-200 dark:border-[#223238] bg-white dark:bg-[#121C20] p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <p className="text-sm text-stone-600 dark:text-stone-300">
          {isAr
            ? 'هل ترغب في حجز إحدى الغرف ذات الشرفة الخاصة أو المدفأة؟'
            : 'Ready to book one of our balcony or fireplace rooms in Downtown Cairo?'}
        </p>
        <Button type="button" onClick={() => navigate('rooms')}>
          {isAr ? 'تصفح الغرف المتاحة' : 'Browse Rooms & Rates'}
        </Button>
      </div>

      <Dialog open={activePhoto !== null} onOpenChange={() => setActiveIndex(null)}>
        <DialogContent className="max-w-4xl">
          <DialogHeader>
            <DialogTitle>{activePhoto?.title}</DialogTitle>
          </DialogHeader>
          {activePhoto && activeIndex !== null && (
            <div className="space-y-3">
              <div className="rounded-lg overflow-hidden">
                <SafeImage
                  src={activePhoto.src}
                  alt={activePhoto.title}
                  className="w-full max-h-[70vh] object-cover"
                />
              </div>
              {visiblePhotos.length > 1 && (
                <div className="flex items-center justify-between">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      setActiveIndex((activeIndex - 1 + visiblePhotos.length) % visiblePhotos.length)
                    }
                  >
                    <ChevronLeft className="h-4 w-4 rtl:rotate-180" />
                    <span>{isAr ? 'السابق' : 'Previous'}</span>
                  </Button>
                  <span className="text-xs font-mono-tabular text-stone-500">
                    {activeIndex + 1} / {visiblePhotos.length}
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setActiveIndex((activeIndex + 1) % visiblePhotos.length)}
                  >
                    <span>{isAr ? 'التالي' : 'Next'}</span>
                    <ChevronRight className="h-4 w-4 rtl:rotate-180" />
                  </Button>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

export function ReviewsPage() {
  const { locale } = useAppStore();
  const isAr = locale === 'ar';
  const { user, signIn } = useAuth();
  const { data: reviews = [] } = useApprovedReviews();
  const { data: rooms = [] } = useRooms();
  const submitReview = useSubmitReview();
  const [ratingFilter, setRatingFilter] = useState<'all' | '5'>('all');

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ReviewFormValues>({
    resolver: zodResolver(reviewFormSchema),
    defaultValues: {
      guestName: user?.displayName ?? '',
      originCountry: '',
      roomType: rooms[0]?.nameEn ?? 'Deluxe Double Room with Balcony',
      rating: 5,
      title: '',
      comment: '',
    },
  });

  const filteredReviews = reviews.filter((rev) =>
    ratingFilter === '5' ? rev.rating >= 4.9 : true
  );

  const onSubmit = async (values: ReviewFormValues) => {
    if (!user) return;
    try {
      await submitReview.mutateAsync({
        userId: user.uid,
        guestName: values.guestName,
        originCountry: values.originCountry,
        roomType: values.roomType,
        rating: Number(values.rating),
        title: values.title,
        comment: values.comment,
      });
      toast.success(
        isAr
          ? 'شكراً لك! تم استلام تقييمك وسينشر بعد المراجعة.'
          : 'Thank you! Your review has been submitted for moderation.'
      );
      reset();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unable to submit review');
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12 space-y-12">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="max-w-2xl space-y-2">
          <h1 className="font-display text-4xl sm:text-5xl font-semibold">
            {isAr ? 'آراء وانطباعات الضيوف' : 'Guest Reviews & Impressions'}
          </h1>
          <p className="text-base text-stone-600 dark:text-stone-400">
            {isAr
              ? 'تقييم 8.8 / 10 بفضل نظافة الغرف وضيافة المدير محمود وفريق العمل.'
              : 'Rated 8.8 / 10 across major platforms for central location, cleanliness, and warm staff led by Mahmoud.'}
          </p>
        </div>

        <Tabs value={ratingFilter} onValueChange={(v) => setRatingFilter(v as 'all' | '5')}>
          <TabsList>
            <TabsTrigger value="all">
              {isAr ? `جميع التقييمات (${reviews.length})` : `All Reviews (${reviews.length})`}
            </TabsTrigger>
            <TabsTrigger value="5">{isAr ? '5.0 نجوم فقط' : '5.0★ Highlights'}</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {/* Category Ratings Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: isAr ? 'الموقع المركزي' : 'Downtown Location', score: '9.4' },
          { label: isAr ? 'فريق العمل والمدير محمود' : 'Staff & Manager Mahmoud', score: '9.3' },
          { label: isAr ? 'نظافة الغرف' : 'Cleanliness', score: '9.0' },
          { label: isAr ? 'القيمة والإفطار' : 'Value & Breakfast', score: '8.9' },
        ].map((metric) => (
          <div
            key={metric.label}
            className="rounded-xl border border-stone-200 dark:border-[#223238] bg-white dark:bg-[#121C20] p-4 flex items-center justify-between gap-3"
          >
            <span className="text-xs font-medium text-stone-600 dark:text-stone-300">
              {metric.label}
            </span>
            <span className="font-mono-tabular font-semibold text-base text-[#0F3D3E] dark:text-[#D4A84F]">
              {metric.score} / 10
            </span>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        <div className="lg:col-span-7 space-y-5">
          {filteredReviews.length === 0 && (
            // The seeded sample reviews are gone from the public page on purpose, so a
            // property with no approved reviews yet must say so instead of showing a void.
            <div className="rounded-xl border border-stone-200 dark:border-[#223238] bg-white dark:bg-[#121C20] p-6 space-y-2">
              <p className="font-semibold text-sm text-stone-900 dark:text-stone-100">
                {isAr ? 'لا توجد تقييمات منشورة بعد' : 'No published reviews yet'}
              </p>
              <p className="text-xs text-stone-600 dark:text-stone-400">
                {isAr
                  ? 'بعد إقامتك يمكنك مشاركة تقييمك، وسيظهر هنا بعد مراجعته من الاستقبال.'
                  : 'After your stay you can share a review, and it appears here once reception approves it.'}
              </p>
            </div>
          )}
          {filteredReviews.map((rev, idx) => (
            <EditorialCard
              key={rev.id}
              index={idx}
              hoverLift={false}
              className="rounded-xl border border-stone-200 dark:border-[#223238] bg-white dark:bg-[#121C20] p-6 space-y-3"
            >
              <div className="flex items-center justify-between text-xs text-stone-500 dark:text-stone-400">
                <span className="font-mono-tabular font-semibold text-stone-900 dark:text-stone-100 flex items-center gap-1">
                  <Star className="h-3.5 w-3.5 fill-[#B88A36] text-[#B88A36] dark:fill-[#D4A84F] dark:text-[#D4A84F]" />
                  {rev.rating.toFixed(1)} / 5.0
                </span>
                <span>{rev.stayDate}</span>
              </div>

              <h2 className="font-semibold text-lg text-stone-900 dark:text-stone-100">
                {rev.title}
              </h2>

              <p className="text-sm text-stone-600 dark:text-stone-300 leading-relaxed">
                {rev.comment}
              </p>

              <p className="text-xs font-medium text-stone-500 dark:text-stone-400 pt-2">
                {rev.guestName} · {rev.originCountry} · {rev.roomType}
              </p>

              {rev.managerReply && (
                <div className="mt-3 pt-3 border-t border-stone-200 dark:border-[#223238] text-xs text-stone-600 dark:text-stone-300">
                  <span className="font-semibold text-[#0F3D3E] dark:text-[#D4A84F]">
                    {isAr ? 'رد الإدارة:' : 'Management Response:'}
                  </span>{' '}
                  {rev.managerReply}
                </div>
              )}
            </EditorialCard>
          ))}
        </div>

        <div className="lg:col-span-5 rounded-xl border border-stone-200 dark:border-[#223238] bg-white dark:bg-[#121C20] p-6 space-y-5">
          <h2 className="font-display text-2xl font-semibold">
            {isAr ? 'أضف تقييمك لإقامتك' : 'Share Your Stay Experience'}
          </h2>
          {!user ? (
            <div className="space-y-4">
              <p className="text-sm text-stone-600 dark:text-stone-400">
                {isAr
                  ? 'سجّل الدخول بحساب جوجل لنشر تقييمك الموثق حول إقامتك.'
                  : 'Sign in with Google to publish a verified guest impression.'}
              </p>
              <Button type="button" onClick={() => void signIn()}>
                {isAr ? 'تسجيل الدخول بجوجل' : 'Sign in with Google'}
              </Button>
            </div>
          ) : (
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div>
                <label className="block text-xs font-medium mb-1">
                  {isAr ? 'الاسم' : 'Your Name'}
                </label>
                <Input {...register('guestName')} />
                {errors.guestName && <p className="text-xs text-red-600 mt-1">{errors.guestName.message}</p>}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">
                    {isAr ? 'البلد' : 'Country'}
                  </label>
                  <Input {...register('originCountry')} placeholder="e.g. Italy" />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">
                    {isAr ? 'التقييم (1-5)' : 'Rating (1-5)'}
                  </label>
                  <Controller
                    control={control}
                    name="rating"
                    render={({ field }) => (
                      <CustomSelect
                        value={String(field.value)}
                        onValueChange={(val) => field.onChange(Number(val))}
                        options={[
                          { value: '5', label: isAr ? '5 — ممتاز جداً' : '5 — Exceptional' },
                          { value: '4', label: isAr ? '4 — جيد جداً' : '4 — Very Good' },
                          { value: '3', label: isAr ? '3 — جيد' : '3 — Good' },
                        ]}
                        dir={isAr ? 'rtl' : 'ltr'}
                        ariaLabel="Rating"
                      />
                    )}
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">
                  {isAr ? 'نوع الغرفة' : 'Room Stayed In'}
                </label>
                <Controller
                  control={control}
                  name="roomType"
                  render={({ field }) => (
                    <CustomSelect
                      value={field.value}
                      onValueChange={field.onChange}
                      options={rooms.map((r) => ({
                        value: r.nameEn,
                        label: isAr ? r.nameAr : r.nameEn,
                      }))}
                      dir={isAr ? 'rtl' : 'ltr'}
                      ariaLabel="Room Stayed In"
                    />
                  )}
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">
                  {isAr ? 'عنوان التقييم' : 'Review Headline'}
                </label>
                <Input {...register('title')} placeholder="What stood out most?" />
                {errors.title && <p className="text-xs text-red-600 mt-1">{errors.title.message}</p>}
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">
                  {isAr ? 'تفاصيل تجربتك' : 'Your Impression'}
                </label>
                <Textarea
                  {...register('comment')}
                  placeholder="Share thoughts on your room, breakfast, or our team..."
                />
                {errors.comment && <p className="text-xs text-red-600 mt-1">{errors.comment.message}</p>}
              </div>
              <Button type="submit" disabled={isSubmitting || submitReview.isPending} className="w-full">
                {isSubmitting ? 'Submitting...' : isAr ? 'إرسال التقييم' : 'Submit Review'}
              </Button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

export function LocationContactPage() {
  const { locale, navigate } = useAppStore();
  const isAr = locale === 'ar';
  const { data: site = DEFAULT_SITE_CONTENT } = useSiteContent();
  const [copiedAddr, setCopiedAddr] = useState(false);
  const [waFallback, setWaFallback] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ContactFormValues>({
    resolver: zodResolver(contactFormSchema),
    defaultValues: {
      name: '',
      email: '',
      phone: '',
      subject: '',
      message: '',
    },
  });

  const onSubmit = async (values: ContactFormValues) => {
    const waText = [
      `${values.name} · ${values.email}`,
      values.phone ? `Phone: ${values.phone}` : '',
      values.subject,
      '',
      values.message,
    ]
      .filter(Boolean)
      .join('\n');
    const waFallback = buildWhatsAppUrl(site.whatsappNumber, waText);
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(values),
      });
      if (!res.ok) throw new Error(`Contact endpoint returned ${res.status}`);
      toast.success(
        isAr
          ? 'تم إرسال رسالتك إلى استقبال نيو ميدتاون بنجاح.'
          : 'Inquiry sent to New Midtown reception! We will reply shortly.'
      );
      setWaFallback(null);
      reset();
    } catch {
      // The site is served as a static bundle with no Express API, so this is the normal
      // path in production. Keep what the guest typed and hand them a channel that works.
      setWaFallback(waFallback);
      toast.error(
        isAr
          ? 'تعذّر إرسال الرسالة من الموقع. أرسل نفس النص على واتساب بالزر أسفل النموذج.'
          : 'Could not send from the site. Send the same text on WhatsApp with the button below.'
      );
    }
  };

  const copyAddress = async () => {
    try {
      await navigator.clipboard.writeText(isAr ? site.addressAr : site.addressEn);
      setCopiedAddr(true);
      toast.success(isAr ? 'تم نسخ عنوان الفندق' : 'Hotel address copied');
      setTimeout(() => setCopiedAddr(false), 1800);
    } catch {
      toast.error('Unable to copy address');
    }
  };

  const whatsappUrl = buildWhatsAppUrl(site.whatsappNumber, 'Hello New Midtown Cairo! I have a question regarding my stay.');

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12 space-y-14">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="max-w-3xl space-y-3">
          <h1 className="font-display text-4xl sm:text-5xl font-semibold text-balance">
            {isAr ? 'الموقع والتواصل المباشر' : 'Location & Direct Contact'}
          </h1>
          <p className="text-base text-stone-600 dark:text-stone-400">
            {isAr ? site.addressAr : site.addressEn}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="sm" onClick={copyAddress}>
            {copiedAddr ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            <span>{copiedAddr ? (isAr ? 'تم النسخ' : 'Copied') : isAr ? 'نسخ العنوان' : 'Copy Address'}</span>
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={() => navigate('help')}>
            {isAr ? 'مركز المساعدة والأسئلة' : 'Help & FAQ'}
          </Button>
        </div>
      </div>

      <EditorialReveal delay={0.05}>
        <DowntownCairoMap />
      </EditorialReveal>

      {/* Direct Arrival Highlights */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <EditorialCard index={0} className="rounded-xl border border-stone-200 dark:border-[#223238] bg-white dark:bg-[#121C20] p-5 space-y-2">
          <div className="flex items-center gap-2 font-semibold text-sm text-stone-900 dark:text-stone-100">
            <Plane className="h-4 w-4 text-[#0F3D3E] dark:text-[#D4A84F]" />
            <span>{isAr ? 'من مطار القاهرة الدولي (CAI)' : 'From Cairo Airport (CAI)'}</span>
          </div>
          <p className="text-xs text-stone-600 dark:text-stone-400 leading-relaxed">
            {isAr
              ? '35–50 دقيقة بالسيارة (~21 كم). نوفر استقبالاً خاصاً من صالة الوصول مقابل 22 دولار.'
              : '35–50 min by car (~21 km). Pre-book our private $22 arrivals pickup directly to 8 Gawad Housny.'}
          </p>
        </EditorialCard>

        <EditorialCard index={1} className="rounded-xl border border-stone-200 dark:border-[#223238] bg-white dark:bg-[#121C20] p-5 space-y-2">
          <div className="flex items-center gap-2 font-semibold text-sm text-stone-900 dark:text-stone-100">
            <TrainFront className="h-4 w-4 text-[#0F3D3E] dark:text-[#D4A84F]" />
            <span>{isAr ? 'محطات المترو وقطارات رمسيس' : 'Sadat Metro & Ramses Rail'}</span>
          </div>
          <p className="text-xs text-stone-600 dark:text-stone-400 leading-relaxed">
            {isAr
              ? 'مترو محمد نجيب والسادات على بُعد 9–12 دقيقة سيراً، ومحطة رمسيس 10 دقائق بالتاكسي.'
              : 'Mohamed Naguib & Sadat Metro are a 9–12 min walk; Ramses Railway Station is 10 min by car.'}
          </p>
        </EditorialCard>

        <EditorialCard index={2} className="rounded-xl border border-stone-200 dark:border-[#223238] bg-white dark:bg-[#121C20] p-5 space-y-2">
          <div className="flex items-center gap-2 font-semibold text-sm text-stone-900 dark:text-stone-100">
            <Compass className="h-4 w-4 text-[#0F3D3E] dark:text-[#D4A84F]" />
            <span>{isAr ? 'دليل المشي في وسط البلد' : 'Downtown Walking Guide'}</span>
          </div>
          <p className="text-xs text-stone-600 dark:text-stone-400 leading-relaxed">
            {isAr
              ? 'تعرّف على مسارات المشي إلى طلعت حرب والمتحف المصري والنيل من دليل الضيوف.'
              : 'Explore walkable loops to Talaat Harb, Egyptian Museum & Nile Corniche in our Cairo Guide.'}
          </p>
        </EditorialCard>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start pt-2">
        <div className="lg:col-span-5 space-y-6 rounded-xl border border-stone-200 dark:border-[#223238] bg-white dark:bg-[#121C20] p-6">
          <h2 className="font-display text-2xl font-semibold">
            {isAr ? 'بيانات الاستقبال' : 'Reception Desk'}
          </h2>
          <div className="space-y-4 text-sm">
            <div className="flex items-start gap-3">
              <MapPin className="h-4 w-4 mt-1 text-[#0F3D3E] dark:text-[#D4A84F]" />
              <div>
                <p className="font-medium">{isAr ? 'العنوان' : 'Address'}</p>
                <p className="text-stone-600 dark:text-stone-400">
                  {isAr ? site.addressAr : site.addressEn}
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Phone className="h-4 w-4 mt-1 text-[#0F3D3E] dark:text-[#D4A84F]" />
              <div className="font-mono-tabular">
                <p className="font-sans font-medium">{isAr ? 'الهواتف المباشرة' : 'Direct Phones'}</p>
                <p className="text-stone-600 dark:text-stone-400">{site.phonePrimary}</p>
                <p className="text-stone-600 dark:text-stone-400">{site.phoneSecondary}</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Clock className="h-4 w-4 mt-1 text-[#0F3D3E] dark:text-[#D4A84F]" />
              <div>
                <p className="font-medium">{isAr ? 'مواعيد الدخول والمغادرة' : 'Check-in & Check-out'}</p>
                <p className="text-stone-600 dark:text-stone-400 font-mono-tabular">
                  Check-in {site.checkInTime} · Check-out {site.checkOutTime}
                </p>
              </div>
            </div>
          </div>

          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2 w-full min-h-[44px] rounded-lg bg-[#0F3D3E] dark:bg-[#1A6365] text-white text-sm font-medium hover:opacity-95"
          >
            <MessageCircle className="h-4 w-4" />
            <span>{isAr ? 'تحدث معنا عبر واتساب' : 'Chat on WhatsApp'}</span>
          </a>
        </div>

        <form
          onSubmit={handleSubmit(onSubmit)}
          className="lg:col-span-7 rounded-xl border border-stone-200 dark:border-[#223238] bg-white dark:bg-[#121C20] p-6 space-y-4"
        >
          <div className="flex items-center gap-2">
            <Mail className="h-5 w-5 text-[#0F3D3E] dark:text-[#D4A84F]" />
            <h2 className="font-display text-2xl font-semibold">
              {isAr ? 'أرسل رسالة للاستقبال' : 'Send an Inquiry'}
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1">
                {isAr ? 'الاسم الكامل' : 'Full Name'}
              </label>
              <Input {...register('name')} placeholder="Your name" />
              {errors.name && <p className="text-xs text-red-600 mt-1">{errors.name.message}</p>}
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">
                {isAr ? 'البريد الإلكتروني' : 'Email'}
              </label>
              <Input type="email" {...register('email')} placeholder="you@example.com" />
              {errors.email && <p className="text-xs text-red-600 mt-1">{errors.email.message}</p>}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1">
                {isAr ? 'الهاتف / واتساب (اختياري)' : 'Phone / WhatsApp (Optional)'}
              </label>
              <Input {...register('phone')} placeholder="+20..." />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">
                {isAr ? 'الموضوع' : 'Subject'}
              </label>
              <Input {...register('subject')} placeholder="Airport transfer, group stay..." />
              {errors.subject && <p className="text-xs text-red-600 mt-1">{errors.subject.message}</p>}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium mb-1">
              {isAr ? 'الرسالة' : 'Message'}
            </label>
            <Textarea {...register('message')} placeholder="How can Manager Mahmoud and our team assist you?" />
            {errors.message && <p className="text-xs text-red-600 mt-1">{errors.message.message}</p>}
          </div>

          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? 'Sending...' : isAr ? 'إرسال الرسالة' : 'Send Message'}
          </Button>

          {waFallback && (
            <div className="rounded-lg border border-amber-300 bg-amber-50 dark:border-amber-700 dark:bg-amber-950/40 p-3 space-y-2">
              <p className="text-xs text-amber-900 dark:text-amber-200">
                {isAr
                  ? 'الرسالة لم تُرسل بعد. اضغط الزر لإرسال نفس النص على واتساب الاستقبال.'
                  : 'Your message was not sent yet. Tap below to send the same text to reception on WhatsApp.'}
              </p>
              <a
                href={waFallback}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F3D3E] dark:text-[#D4A84F] underline"
              >
                {isAr ? 'إرسال على واتساب' : 'Send on WhatsApp'}
              </a>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
