import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  Car,
  Clock,
  Coffee,
  Compass,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Shield,
  Shirt,
  Star,
  Sun,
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
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../../components/ui/dialog.tsx';
import { SafeImage } from '../../components/layout/SafeImage.tsx';
import { DowntownCairoMap } from './DowntownCairoMap.tsx';

export function AmenitiesPage() {
  const { locale, navigate } = useAppStore();

  const amenities = [
    {
      icon: Coffee,
      titleEn: 'Complimentary Egyptian Breakfast',
      titleAr: 'إفطار مصري مجاني يومياً',
      descEn: 'Fresh baladi bread, warm falafel, eggs, seasonal Egyptian mango, cheeses, and mint tea served daily.',
      descAr: 'خبز بلدي طازج، فلافل، بيض، مانجو موسمية، أجبان، وشاي بالنعناع يقدم يومياً.',
    },
    {
      icon: Sun,
      titleEn: 'Sunlit Terrace & Restaurant Lounge',
      titleAr: 'تراس مشمس ومطعم',
      descEn: 'Relax above Gawad Housny Street with evening tea, dinner service, and views over Belle Époque Cairo.',
      descAr: 'استرخِ فوق شارع جواد حسني مع الشاي المسائي والمأكولات وإطلالة على معمار وسط البلد.',
    },
    {
      icon: Wifi,
      titleEn: 'High-Speed Fiber WiFi',
      titleAr: 'واي فاي سريع مجاني',
      descEn: 'Reliable coverage across all 4th-floor rooms and common terrace areas for remote calls and streaming.',
      descAr: 'تغطية قوية في جميع غرف الطابق الرابع والتراس للعمل عن بُعد ومكالمات الفيديو.',
    },
    {
      icon: Clock,
      titleEn: '24-Hour Front Desk & Room Service',
      titleAr: 'استقبال وخدمة غرف 24 ساعة',
      descEn: 'Late-night airport arrivals welcomed warmly anytime with luggage storage before check-in or after check-out.',
      descAr: 'نرحب بوصول الرحلات المتأخرة في أي وقت مع حفظ الأمتعة مجاناً.',
    },
    {
      icon: Car,
      titleEn: 'Cairo Airport Transfers',
      titleAr: 'توصيل من وإلى مطار القاهرة',
      descEn: 'Pre-arranged private air-conditioned sedan pickups directly from Cairo International Airport (CAI).',
      descAr: 'سيارات خاصة مكيفة لاستقبالكم من مطار القاهرة الدولي مباشرة إلى الفندق.',
    },
    {
      icon: Compass,
      titleEn: 'Private Tours & Desert Excursions',
      titleAr: 'جولات سياحية منظمة',
      descEn: 'Fair-priced Giza Pyramids, Saqqara, Islamic Cairo, and Nile cruise itineraries coordinated by Manager Mahmoud.',
      descAr: 'تنسيق رحلات الأهرامات وسقارة والقاهرة الإسلامية بأسعار عادلة بإشراف المدير محمود.',
    },
    {
      icon: Shield,
      titleEn: 'In-Room Safety Deposit Boxes & AC',
      titleAr: 'خزائن أمان وتكييف مستقل',
      descEn: 'Every room features private air conditioning, acoustic window glazing, private bathroom, and secure valuables box.',
      descAr: 'كل غرفة مجهزة بتكييف مستقل وعزل صوتي وحمام خاص وخزنة شخصية.',
    },
    {
      icon: Shirt,
      titleEn: 'Daily Housekeeping & Laundry Service',
      titleAr: 'تنظيف يومي وخدمة غسيل الملابس',
      descEn: 'Same-day laundry and pressing service plus spotless daily room refresh.',
      descAr: 'خدمة غسيل وكي الملابس في نفس اليوم مع عناية يومية بنظافة الغرف.',
    },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12 space-y-12">
      <div className="max-w-3xl space-y-3">
        <h1 className="font-display text-4xl sm:text-5xl font-semibold text-balance">
          {locale === 'ar' ? 'المرافق والضيافة' : 'Amenities & Hospitality'}
        </h1>
        <p className="text-base text-stone-600 dark:text-stone-400">
          {locale === 'ar'
            ? 'كل ما تحتاجه لإقامة هادئة ومريحة في قلب وسط البلد.'
            : 'Everything designed for an effortless, comfortable stay in Downtown Cairo.'}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {amenities.map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.titleEn}
              className="rounded-xl border border-stone-200 dark:border-[#223238] bg-white dark:bg-[#121C20] p-6 space-y-3"
            >
              <Icon className="h-5 w-5 text-[#0F3D3E] dark:text-[#D4A84F]" />
              <h2 className="font-semibold text-base text-stone-900 dark:text-stone-100">
                {locale === 'ar' ? item.titleAr : item.titleEn}
              </h2>
              <p className="text-sm text-stone-600 dark:text-stone-400 leading-relaxed">
                {locale === 'ar' ? item.descAr : item.descEn}
              </p>
            </div>
          );
        })}
      </div>

      <div className="rounded-xl border border-stone-200 dark:border-[#223238] bg-white dark:bg-[#121C20] p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#0F3D3E] dark:text-[#D4A84F]">
            <Utensils className="h-4 w-4" />
            <span>{locale === 'ar' ? 'الإفطار مشمول في جميع الحجوزات المباشرة' : 'Breakfast Included on All Direct Bookings'}</span>
          </div>
          <p className="text-sm text-stone-600 dark:text-stone-400">
            {locale === 'ar'
              ? 'احجز مباشرة لضمان أفضل سعر وإفطار مصري طازج كل صباح.'
              : 'Reserve directly on our website for guaranteed best rates and daily Cairo breakfast.'}
          </p>
        </div>
        <Button type="button" onClick={() => navigate('book')}>
          {locale === 'ar' ? 'احجز إقامتك الآن' : 'Book Your Stay'}
        </Button>
      </div>
    </div>
  );
}

export function GalleryPage() {
  const { locale } = useAppStore();
  const [activePhoto, setActivePhoto] = useState<{ src: string; title: string } | null>(null);

  const photos = [
    {
      src: HOTEL_IMAGES.heroTerrace,
      title: locale === 'ar' ? 'التراس المطل على وسط البلد وقت الغروب' : 'Golden Hour Downtown Cairo Terrace',
      category: 'Terrace',
    },
    {
      src: HOTEL_IMAGES.deluxeFireplace,
      title: locale === 'ar' ? 'الغرفة الفردية الديلوكس مع مدفأة وشرفة' : 'Deluxe Single Room with Fireplace & Balcony',
      category: 'Rooms',
    },
    {
      src: HOTEL_IMAGES.deluxeDoubleBalcony,
      title: locale === 'ar' ? 'الغرفة المزدوجة الديلوكس بشرفة خاصة' : 'Deluxe Double Room with Balcony',
      category: 'Rooms',
    },
    {
      src: HOTEL_IMAGES.twinCityView,
      title: locale === 'ar' ? 'غرفة توأم بإطلالة على وسط القاهرة' : 'Twin Room with City View',
      category: 'Rooms',
    },
    {
      src: HOTEL_IMAGES.luxuryQuadruple,
      title: locale === 'ar' ? 'الجناح الرباعي الفاخر' : 'Luxury Quadruple Suite',
      category: 'Suites',
    },
    {
      src: HOTEL_IMAGES.cairoBreakfast,
      title: locale === 'ar' ? 'الإفطار المصري الطازج على التراس' : 'Morning Egyptian Breakfast Spread',
      category: 'Dining',
    },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12 space-y-10">
      <div className="max-w-2xl space-y-2">
        <h1 className="font-display text-4xl sm:text-5xl font-semibold">
          {locale === 'ar' ? 'معرض الصور' : 'Photo Gallery'}
        </h1>
        <p className="text-base text-stone-600 dark:text-stone-400">
          {locale === 'ar'
            ? 'نظرة على غرفنا التراثية وإطلالات وسط البلد وتراس الإفطار.'
            : 'Inside our 4th-floor Belle Époque rooms, private balconies, and Cairo breakfast terrace.'}
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {photos.map((photo) => (
          <button
            key={photo.src}
            type="button"
            onClick={() => setActivePhoto(photo)}
            className="group text-start rounded-xl border border-stone-200 dark:border-[#223238] bg-white dark:bg-[#121C20] overflow-hidden cursor-pointer"
          >
            <div className="aspect-[4/3] overflow-hidden">
              <SafeImage
                src={photo.src}
                alt={photo.title}
                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
              />
            </div>
            <div className="p-4 flex items-center justify-between gap-2">
              <span className="text-sm font-medium text-stone-900 dark:text-stone-100">
                {photo.title}
              </span>
              <span className="text-xs text-stone-500 dark:text-stone-400">{photo.category}</span>
            </div>
          </button>
        ))}
      </div>

      <Dialog open={Boolean(activePhoto)} onOpenChange={() => setActivePhoto(null)}>
        <DialogContent className="max-w-4xl">
          <DialogHeader>
            <DialogTitle>{activePhoto?.title}</DialogTitle>
          </DialogHeader>
          {activePhoto && (
            <div className="rounded-lg overflow-hidden">
              <SafeImage
                src={activePhoto.src}
                alt={activePhoto.title}
                className="w-full max-h-[70vh] object-cover"
              />
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

export function ReviewsPage() {
  const { locale } = useAppStore();
  const { user, signIn } = useAuth();
  const { data: reviews = [] } = useApprovedReviews();
  const { data: rooms = [] } = useRooms();
  const submitReview = useSubmitReview();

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
      toast.success('Thank you! Your review has been submitted for moderation.');
      reset();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unable to submit review');
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12 space-y-12">
      <div className="max-w-2xl space-y-2">
        <h1 className="font-display text-4xl sm:text-5xl font-semibold">
          {locale === 'ar' ? 'آراء وانطباعات الضيوف' : 'Guest Reviews & Impressions'}
        </h1>
        <p className="text-base text-stone-600 dark:text-stone-400">
          {locale === 'ar'
            ? 'تقييم 8.8 / 10 بفضل نظافة الغرف وضيافة المدير محمود وفريق العمل.'
            : 'Rated 8.8 / 10 across major platforms for central location, cleanliness, and warm staff led by Mahmoud.'}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        <div className="lg:col-span-7 space-y-5">
          {reviews.map((rev) => (
            <article
              key={rev.id}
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
                    Management Response:
                  </span>{' '}
                  {rev.managerReply}
                </div>
              )}
            </article>
          ))}
        </div>

        <div className="lg:col-span-5 rounded-xl border border-stone-200 dark:border-[#223238] bg-white dark:bg-[#121C20] p-6 space-y-5">
          <h2 className="font-display text-2xl font-semibold">
            {locale === 'ar' ? 'أضف تقييمك لإقامتك' : 'Share Your Stay Experience'}
          </h2>
          {!user ? (
            <div className="space-y-4">
              <p className="text-sm text-stone-600 dark:text-stone-400">
                Sign in with Google to publish a verified guest impression.
              </p>
              <Button type="button" onClick={() => void signIn()}>
                Sign in with Google
              </Button>
            </div>
          ) : (
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div>
                <label className="block text-xs font-medium mb-1">Your Name</label>
                <Input {...register('guestName')} />
                {errors.guestName && <p className="text-xs text-red-600 mt-1">{errors.guestName.message}</p>}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">Country</label>
                  <Input {...register('originCountry')} placeholder="e.g. Italy" />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Rating (1-5)</label>
                  <Controller
                    control={control}
                    name="rating"
                    render={({ field }) => (
                      <CustomSelect
                        value={String(field.value)}
                        onValueChange={(val) => field.onChange(Number(val))}
                        options={[
                          { value: '5', label: '5 — Exceptional' },
                          { value: '4', label: '4 — Very Good' },
                          { value: '3', label: '3 — Good' },
                        ]}
                        dir={locale === 'ar' ? 'rtl' : 'ltr'}
                        ariaLabel="Rating"
                      />
                    )}
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Room Stayed In</label>
                <Controller
                  control={control}
                  name="roomType"
                  render={({ field }) => (
                    <CustomSelect
                      value={field.value}
                      onValueChange={field.onChange}
                      options={rooms.map((r) => ({ value: r.nameEn, label: r.nameEn }))}
                      dir={locale === 'ar' ? 'rtl' : 'ltr'}
                      ariaLabel="Room Stayed In"
                    />
                  )}
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Review Headline</label>
                <Input {...register('title')} placeholder="What stood out most?" />
                {errors.title && <p className="text-xs text-red-600 mt-1">{errors.title.message}</p>}
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Your Impression</label>
                <Textarea {...register('comment')} placeholder="Share thoughts on your room, breakfast, or our team..." />
                {errors.comment && <p className="text-xs text-red-600 mt-1">{errors.comment.message}</p>}
              </div>
              <Button type="submit" disabled={isSubmitting || submitReview.isPending} className="w-full">
                {isSubmitting ? 'Submitting...' : 'Submit Review'}
              </Button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

export function LocationContactPage() {
  const { locale } = useAppStore();
  const { data: site = DEFAULT_SITE_CONTENT } = useSiteContent();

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
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(values),
      });
      if (!res.ok) throw new Error('Failed to send message');
      toast.success('Inquiry sent to New Midtown reception! We will reply shortly.');
      reset();
    } catch {
      toast.error('Unable to send inquiry right now. Please reach us via WhatsApp.');
    }
  };

  const whatsappUrl = `https://wa.me/${site.whatsappNumber.replace(/[^0-9]/g, '')}?text=${encodeURIComponent(
    'Hello New Midtown Cairo! I have a question regarding my stay.'
  )}`;

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12 space-y-14">
      <div className="max-w-3xl space-y-3">
        <h1 className="font-display text-4xl sm:text-5xl font-semibold text-balance">
          {locale === 'ar' ? 'الموقع والتواصل المباشر' : 'Location & Direct Contact'}
        </h1>
        <p className="text-base text-stone-600 dark:text-stone-400">
          {locale === 'ar' ? site.addressAr : site.addressEn}
        </p>
      </div>

      <DowntownCairoMap />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start pt-4">
        <div className="lg:col-span-5 space-y-6 rounded-xl border border-stone-200 dark:border-[#223238] bg-white dark:bg-[#121C20] p-6">
          <h2 className="font-display text-2xl font-semibold">
            {locale === 'ar' ? 'بيانات الاستقبال' : 'Reception Desk'}
          </h2>
          <div className="space-y-4 text-sm">
            <div className="flex items-start gap-3">
              <MapPin className="h-4 w-4 mt-1 text-[#0F3D3E] dark:text-[#D4A84F]" />
              <div>
                <p className="font-medium">Address</p>
                <p className="text-stone-600 dark:text-stone-400">
                  {locale === 'ar' ? site.addressAr : site.addressEn}
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Phone className="h-4 w-4 mt-1 text-[#0F3D3E] dark:text-[#D4A84F]" />
              <div className="font-mono-tabular">
                <p className="font-sans font-medium">Direct Phones</p>
                <p className="text-stone-600 dark:text-stone-400">{site.phonePrimary}</p>
                <p className="text-stone-600 dark:text-stone-400">{site.phoneSecondary}</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Clock className="h-4 w-4 mt-1 text-[#0F3D3E] dark:text-[#D4A84F]" />
              <div>
                <p className="font-medium">Check-in & Check-out</p>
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
            <span>{locale === 'ar' ? 'تحدث معنا عبر واتساب' : 'Chat on WhatsApp'}</span>
          </a>
        </div>

        <form
          onSubmit={handleSubmit(onSubmit)}
          className="lg:col-span-7 rounded-xl border border-stone-200 dark:border-[#223238] bg-white dark:bg-[#121C20] p-6 space-y-4"
        >
          <div className="flex items-center gap-2">
            <Mail className="h-5 w-5 text-[#0F3D3E] dark:text-[#D4A84F]" />
            <h2 className="font-display text-2xl font-semibold">
              {locale === 'ar' ? 'أرسل رسالة للاستقبال' : 'Send an Inquiry'}
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1">Full Name</label>
              <Input {...register('name')} placeholder="Your name" />
              {errors.name && <p className="text-xs text-red-600 mt-1">{errors.name.message}</p>}
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Email</label>
              <Input type="email" {...register('email')} placeholder="you@example.com" />
              {errors.email && <p className="text-xs text-red-600 mt-1">{errors.email.message}</p>}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1">Phone / WhatsApp (Optional)</label>
              <Input {...register('phone')} placeholder="+20..." />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Subject</label>
              <Input {...register('subject')} placeholder="Airport transfer, group stay..." />
              {errors.subject && <p className="text-xs text-red-600 mt-1">{errors.subject.message}</p>}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium mb-1">Message</label>
            <Textarea {...register('message')} placeholder="How can Manager Mahmoud and our team assist you?" />
            {errors.message && <p className="text-xs text-red-600 mt-1">{errors.message.message}</p>}
          </div>

          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? 'Sending...' : 'Send Message'}
          </Button>
        </form>
      </div>
    </div>
  );
}
