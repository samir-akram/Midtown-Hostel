import {
  Award,
  CheckCircle2,
  Clock,
  Compass,
  CreditCard,
  Footprints,
  HeartHandshake,
  Luggage,
  MapPin,
  MessageCircle,
  Plane,
  Shield,
  Sparkles,
  TrainFront,
  Users,
} from 'lucide-react';
import { useAppStore } from '../../store/useAppStore.ts';
import { useSiteContent } from '../../hooks/useHotelData.ts';
import { BOOKING_EXTRAS, DEFAULT_SITE_CONTENT, HOTEL_IMAGES } from '../../data/seedCatalog.ts';
import { motion } from 'motion/react';
import { formatMoney } from '../../lib/utils.ts';
import { Button } from '../../components/ui/button.tsx';
import { EDITORIAL_EASE, EditorialCard } from '../../components/ui/editorial-motion.tsx';
import { SafeImage } from '../../components/layout/SafeImage.tsx';

export function CairoGuidePage() {
  const { locale, currency, bookingDraft, updateBookingDraft, navigate } = useAppStore();
  const { data: site = DEFAULT_SITE_CONTENT } = useSiteContent();
  const isAr = locale === 'ar';

  const walks = [
    {
      number: '01',
      titleEn: 'Belle Époque Architecture & Classic Cafés',
      titleAr: 'جولة معمار وسط البلد والمقاهي التاريخية',
      durationEn: '45–60 min easy walk · Starts at front door',
      durationAr: '45–60 دقيقة مشياً · تبدأ من أمام الفندق',
      stopsEn: [
        'Stroll down Gawad Housny to Talaat Harb Square & historic Groppi façade',
        'Browse Shorbagy & Emad El Din 1920s arcades',
        'Coffee or hibiscus tea at Café Riche or El Horreya',
      ],
      stopsAr: [
        'السير في شارع جواد حسني نحو ميدان طلعت حرب ومقهى جروبي التاريخي',
        'استكشاف ممرات العشرينيات التراثية في عماد الدين ومحيطه',
        'استراحة قهوة أو كركديه في مقهى ريش أو الحرية العريق',
      ],
    },
    {
      number: '02',
      titleEn: 'The Egyptian Museum & Nile Sunset Promenade',
      titleAr: 'المتحف المصري وممشى النيل وقت الغروب',
      durationEn: 'Half-day walk · 1.2 km each way',
      durationAr: 'نصف يوم سيراً · 1.2 كم لكل اتجاه',
      stopsEn: [
        'Morning entry at The Egyptian Museum at Tahrir Square (14 min walk)',
        'Cross Qasr El Nil Lion Bridge as felucca sails pass below',
        'Return past Abdeen Palace Royal Gardens before dinner',
      ],
      stopsAr: [
        'زيارة صباحية للمتحف المصري بميدان التحرير (14 دقيقة سيراً)',
        'عبور كوبري قصر النيل والاستمتاع بمنظر المراكب الشراعية وقت الغروب',
        'العودة بمحاذاة حدائق قصر عابدين قبل وجبة العشاء',
      ],
    },
    {
      number: '03',
      titleEn: 'Islamic Cairo, Al-Muizz Street & Khan el-Khalili',
      titleAr: 'القاهرة الإسلامية وشارع المعز وخان الخليلي',
      durationEn: '10 min taxi / Uber · Evening atmosphere',
      durationAr: '10 دقائق بالسيارة · أجواء مسائية ساحرة',
      stopsEn: [
        'Begin at Bab Al-Futuh and walk south along pedestrian Al-Muizz Street',
        'Visit Al-Azhar Mosque courtyard and brass artisan alleys',
        'Mint tea and copper-lantern bazaar browsing in Khan el-Khalili',
      ],
      stopsAr: [
        'البداية من باب الفتوح والمشي على طول شارع المعز لدين الله الفاطمي',
        'زيارة صحن الجامع الأزهر وأسواق النحاسين التقليدية',
        'جولة في خان الخليلي وتناول الشاي بالنعناع في المقاهي الشعبية',
      ],
    },
  ];

  const transitTips = [
    {
      icon: Plane,
      titleEn: 'Cairo International Airport (CAI)',
      titleAr: 'مطار القاهرة الدولي (CAI)',
      detailEn: '35–50 minutes by car (~21 km). Pre-book our $22 private hotel transfer or use official white taxis / ride-hailing apps directly to 8 Gawad Housny.',
      detailAr: '35–50 دقيقة بالسيارة (~21 كم). احجز توصيل الفندق الخاص (22 دولار) أو استخدم تطبيقات التوصيل مباشرة إلى 8 جواد حسني.',
    },
    {
      icon: TrainFront,
      titleEn: 'Sadat Metro & Ramses Rail Station',
      titleAr: 'مترو السادات ومحطة قطارات رمسيس',
      detailEn: 'Sadat (Lines 1 & 2) and Mohamed Naguib Metro stations are 9–12 minutes on foot. Ramses Railway Station (for Alexandria, Luxor & Aswan sleepers) is a 10-minute ride.',
      detailAr: 'محطتا مترو السادات ومحمد نجيب على بُعد 9–12 دقيقة سيراً، ومحطة قطارات مصر برمسيس على بُعد 10 دقائق بالسيارة.',
    },
    {
      icon: Footprints,
      titleEn: 'Giza & Grand Egyptian Museum (GEM)',
      titleAr: 'الأهرامات والمتحف المصري الكبير',
      detailEn: '30–40 minutes west by private car or Uber. Ask Manager Mahmoud the night before for a dedicated driver and fair licensed Egyptologist rates.',
      detailAr: '30–40 دقيقة غرباً بالسيارة الخاصة. استشر المدير محمود قبلها بليلة لحجز سائق خاص ومرشد معتمد بسعر عادل.',
    },
  ];

  const whatsappUrl = `https://wa.me/${site.whatsappNumber.replace(/[^0-9]/g, '')}?text=${encodeURIComponent(
    'Hello Mahmoud! I would like to arrange a Cairo tour or airport transfer during my stay.'
  )}`;

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12 space-y-14">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-7 flex flex-col justify-center space-y-4">
          <div className="flex items-center gap-2 text-xs font-medium text-[#0F3D3E] dark:text-[#D4A84F]">
            <Compass className="h-4 w-4" />
            <span>{isAr ? 'دليل الضيوف المحلي · وسط البلد، القاهرة' : 'Neighborhood & Excursion Guide'}</span>
          </div>
          <h1 className="font-display text-4xl sm:text-5xl font-semibold text-stone-900 dark:text-stone-100 text-balance">
            {isAr
              ? 'استكشف القاهرة من عتبة 8 جواد حسني'
              : 'Explore Cairo from 8 Gawad Housny'}
          </h1>
          <p className="text-base text-stone-600 dark:text-stone-400 leading-relaxed max-w-2xl">
            {isAr
              ? 'مسارات مشي يومية مختارة بعناية، نصائح المواصلات من المطار والقطارات، وجولات منظمة للأهرامات والنيل بإشراف مباشر من فريق الفندق.'
              : 'Walkable Belle Époque itineraries right outside our door, stress-free CAI Airport & Ramses rail connections, and fair-priced excursions coordinated directly with Mahmoud.'}
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Button type="button" onClick={() => navigate('location')}>
              <MapPin className="h-4 w-4" />
              <span>{isAr ? 'فتح خريطة وسط البلد' : 'Open Interactive Map'}</span>
            </Button>
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-lg border border-stone-300 dark:border-[#223238] px-4 py-2 text-sm font-medium hover:bg-stone-100 dark:hover:bg-[#18252A]"
            >
              <MessageCircle className="h-4 w-4 text-[#0F3D3E] dark:text-[#D4A84F]" />
              <span>{isAr ? 'استشارة جولة عبر واتساب' : 'Plan Excursion on WhatsApp'}</span>
            </a>
          </div>
        </div>

        <div className="lg:col-span-5 rounded-xl overflow-hidden border border-stone-200 dark:border-[#223238] min-h-[280px]">
          <SafeImage
            src={HOTEL_IMAGES.heroTerrace}
            alt="Downtown Cairo skyline from New Midtown terrace"
            className="h-full w-full object-cover"
          />
        </div>
      </div>

      {/* Curated Walking Routes */}
      <section className="space-y-6">
        <div className="space-y-1.5">
          <h2 className="font-display text-3xl font-semibold text-stone-900 dark:text-stone-100">
            {isAr ? 'ثلاث مسارات مختارة من باب الفندق' : 'Three Curated Cairo Itineraries'}
          </h2>
          <p className="text-sm text-stone-600 dark:text-stone-400">
            {isAr
              ? 'مسارات مجربة لضيوفنا للاستمتاع بتاريخ القاهرة وثقافتها بدون عناء.'
              : 'Field-tested walking and short-hop routes favorite among returning New Midtown guests.'}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {walks.map((walk, idx) => (
            <EditorialCard
              key={walk.number}
              index={idx}
              className="rounded-xl border border-stone-200 dark:border-[#223238] bg-white dark:bg-[#121C20] p-6 space-y-4 flex flex-col justify-between"
            >
              <div className="space-y-3">
                <span className="text-xs font-mono-tabular font-semibold text-[#0F3D3E] dark:text-[#D4A84F]">
                  {walk.number} · {isAr ? walk.durationAr : walk.durationEn}
                </span>
                <h3 className="font-display text-xl font-semibold text-stone-900 dark:text-stone-100">
                  {isAr ? walk.titleAr : walk.titleEn}
                </h3>
                <ul className="space-y-2 pt-1 text-sm text-stone-600 dark:text-stone-300">
                  {(isAr ? walk.stopsAr : walk.stopsEn).map((stop) => (
                    <li key={stop} className="flex items-start gap-2">
                      <CheckCircle2 className="h-4 w-4 mt-0.5 text-[#0F3D3E] dark:text-[#D4A84F] shrink-0" />
                      <span>{stop}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </EditorialCard>
          ))}
        </div>
      </section>

      {/* Vetted Add-On Experiences */}
      <section className="space-y-6">
        <div className="space-y-1.5">
          <h2 className="font-display text-3xl font-semibold text-stone-900 dark:text-stone-100">
            {isAr ? 'الرحلات والتوصيلات المعتمدة' : 'Vetted Airport Transfers & Tours'}
          </h2>
          <p className="text-sm text-stone-600 dark:text-stone-400">
            {isAr
              ? 'أضف أي خدمة مباشرة إلى حجز غرفتك بأسعار واضحة وشفافة.'
              : 'Include any transfer or excursion directly in your room reservation with fixed transparent pricing.'}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {BOOKING_EXTRAS.map((extra, idx) => (
            <EditorialCard
              key={extra.id}
              index={idx}
              className="rounded-xl border border-stone-200 dark:border-[#223238] bg-white dark:bg-[#121C20] p-5 flex flex-col justify-between gap-5"
            >
              <div className="space-y-2">
                <p className="font-semibold text-base text-stone-900 dark:text-stone-100">
                  {isAr ? extra.nameAr : extra.nameEn}
                </p>
                <p className="text-xs text-stone-600 dark:text-stone-400 leading-relaxed">
                  {isAr ? extra.descriptionAr : extra.descriptionEn}
                </p>
              </div>
              <div className="pt-4 border-t border-stone-200 dark:border-[#223238] flex items-center justify-between gap-3">
                <span className="font-mono-tabular font-semibold text-base text-[#0F3D3E] dark:text-[#D4A84F]">
                  {formatMoney(extra.priceUsd, currency, site.egpPerUsd, locale)}
                </span>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    const nextExtras = bookingDraft.extras.includes(extra.id)
                      ? bookingDraft.extras
                      : [...bookingDraft.extras, extra.id];
                    updateBookingDraft({ extras: nextExtras });
                    navigate('book');
                  }}
                >
                  {isAr ? 'أضف للحجز' : 'Add & Book'}
                </Button>
              </div>
            </EditorialCard>
          ))}
        </div>
      </section>

      {/* Arrival & Transit */}
      <section className="space-y-6">
        <h2 className="font-display text-3xl font-semibold text-stone-900 dark:text-stone-100">
          {isAr ? 'نصائح الوصول والمواصلات المحلية' : 'Getting Here & Around Cairo'}
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {transitTips.map((tip) => {
            const Icon = tip.icon;
            return (
              <div
                key={tip.titleEn}
                className="rounded-xl border border-stone-200 dark:border-[#223238] bg-white dark:bg-[#121C20] p-6 space-y-3"
              >
                <Icon className="h-5 w-5 text-[#0F3D3E] dark:text-[#D4A84F]" />
                <h3 className="font-semibold text-base text-stone-900 dark:text-stone-100">
                  {isAr ? tip.titleAr : tip.titleEn}
                </h3>
                <p className="text-sm text-stone-600 dark:text-stone-400 leading-relaxed">
                  {isAr ? tip.detailAr : tip.detailEn}
                </p>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

export function AboutPage() {
  const { locale, navigate } = useAppStore();
  const isAr = locale === 'ar';

  const pillars = [
    {
      icon: HeartHandshake,
      titleEn: 'Human-First Cairo Hospitality',
      titleAr: 'ضيافة مصرية شخصية على مدار الساعة',
      descEn:
        'Led by Manager Mahmoud and our 24-hour front-desk team, we assist personally with delayed airline baggage, train bookings, fair taxi fares, and tailored itineraries.',
      descAr:
        'بقيادة المدير محمود وفريق الاستقبال، نتابع مع ضيوفنا كل تفاصيل رحلتهم من متابعة الحقائب المفقودة حتى حجوزات القطارات والجولات اليومية.',
    },
    {
      icon: Sparkles,
      titleEn: 'Belle Époque Heritage Meets Quiet Rest',
      titleAr: 'أصالة معمار وسط البلد مع هدوء تام',
      descEn:
        'Set on the 4th floor of a 1920s Gawad Housny building—pairing high ceilings, decorative fireplaces, and iron balconies with modern AC, hot rain showers, and sealed acoustic windows.',
      descAr:
        'يقع في الطابق الرابع لمبنى من عشرينيات القرن الماضي ليجمع بين الأسقف العالية والشرفات التراثية والنوافذ العازلة للصوت والتكييف الحديث.',
    },
    {
      icon: Award,
      titleEn: 'Transparent Direct Value',
      titleAr: 'قيمة عادلة وشفافية في الحجز المباشر',
      descEn:
        'No surprise resort fees. Fresh Egyptian breakfast, fast fiber WiFi, luggage storage, and friendly local advice are included on every reservation.',
      descAr:
        'بدون رسوم خفية — جميع الحجوزات المباشرة تشمل الإفطار المصري الطازج، الواي فاي السريع، وحفظ الأمتعة قبل الدخول أو بعد المغادرة.',
    },
  ];

  const scores = [
    { labelEn: 'Downtown Location & Walkability', labelAr: 'الموقع في وسط البلد', score: 9.4 },
    { labelEn: 'Staff Warmth & Manager Mahmoud', labelAr: 'الضيافة وفريق العمل', score: 9.3 },
    { labelEn: 'Room Cleanliness & Housekeeping', labelAr: 'نظافة الغرف والترتيب', score: 9.0 },
    { labelEn: 'Value & Included Breakfast', labelAr: 'القيمة والإفطار المجاني', score: 8.9 },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12 space-y-14">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
        <div className="lg:col-span-6 flex flex-col justify-center space-y-5">
          <span className="text-xs font-medium text-[#0F3D3E] dark:text-[#D4A84F]">
            {isAr ? '8 شارع جواد حسني · الطابق الرابع · وسط القاهرة' : '8 Gawad Housny, 4th Floor · Est. Downtown Cairo'}
          </span>
          <h1 className="font-display text-4xl sm:text-5xl font-semibold text-stone-900 dark:text-stone-100 text-balance">
            {isAr
              ? 'بيت هادئ للمسافرين في قلب وسط القاهرة'
              : 'A Quiet Boutique Sanctuary Above Downtown Cairo'}
          </h1>
          <p className="text-base text-stone-600 dark:text-stone-400 leading-relaxed">
            {isAr
              ? 'يجمع نيو ميدتاون بين راحة الفنادق البوتيك ودفء الضيافة المصرية الأصيلة. في الطابق الرابع بشارع جواد حسني، يستيقظ الضيوف على رائحة الخبز البلدي الطازج وإطلالة الشرفات التاريخية على بُعد خطوات من ميدان التحرير.'
              : 'New Midtown blends boutique cleanliness with personal Egyptian warmth. Perched on the 4th floor of Gawad Housny Street, travelers wake to fresh baladi bread on the terrace while staying steps away from Talaat Harb and the Egyptian Museum.'}
          </p>
          <div className="flex flex-wrap gap-3 pt-1">
            <Button type="button" onClick={() => navigate('rooms')}>
              {isAr ? 'استكشاف الغرف السبعة' : 'Explore All 7 Room Types'}
            </Button>
            <Button type="button" variant="outline" onClick={() => navigate('reviews')}>
              {isAr ? 'قراءة انطباعات الضيوف' : 'Read Guest Impressions'}
            </Button>
          </div>
        </div>

        <div className="lg:col-span-6 rounded-xl overflow-hidden border border-stone-200 dark:border-[#223238] min-h-[320px]">
          <SafeImage
            src={HOTEL_IMAGES.deluxeFireplace}
            alt="New Midtown Belle Époque room with limestone fireplace and balcony"
            className="h-full w-full object-cover"
          />
        </div>
      </div>

      {/* Pillars */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {pillars.map((pillar, idx) => {
          const Icon = pillar.icon;
          return (
            <EditorialCard
              key={pillar.titleEn}
              index={idx}
              className="rounded-xl border border-stone-200 dark:border-[#223238] bg-white dark:bg-[#121C20] p-6 space-y-3"
            >
              <Icon className="h-5 w-5 text-[#0F3D3E] dark:text-[#D4A84F]" />
              <h2 className="font-semibold text-base text-stone-900 dark:text-stone-100">
                {isAr ? pillar.titleAr : pillar.titleEn}
              </h2>
              <p className="text-sm text-stone-600 dark:text-stone-400 leading-relaxed">
                {isAr ? pillar.descAr : pillar.descEn}
              </p>
            </EditorialCard>
          );
        })}
      </div>

      {/* Team & Ratings Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-6 rounded-xl border border-stone-200 dark:border-[#223238] bg-white dark:bg-[#121C20] p-6 space-y-5">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#0F3D3E] dark:text-[#D4A84F]">
            <Users className="h-4 w-4" />
            <span>{isAr ? 'فريق الضيافة في خدمتك' : 'The Hospitality Team'}</span>
          </div>
          <div className="divide-y divide-stone-200 dark:divide-[#223238]">
            <div className="py-3 space-y-1">
              <p className="font-semibold text-sm text-stone-900 dark:text-stone-100">
                {isAr ? 'محمود — مدير الفندق ومنسق الرحلات' : 'Mahmoud — Hotel Manager & Tour Concierge'}
              </p>
              <p className="text-xs text-stone-600 dark:text-stone-400 leading-relaxed">
                {isAr
                  ? 'يشرف على جودة الغرف يومياً ويساعد الضيوف في تنظيم رحلات الأهرامات وتوصيلات المطار وحل أي طارئ خلال السفر.'
                  : 'Known across guest reviews for personal care, fair-priced Giza planning, airport pickups, and rapid assistance whenever plans change.'}
              </p>
            </div>
            <div className="py-3 space-y-1">
              <p className="font-semibold text-sm text-stone-900 dark:text-stone-100">
                {isAr ? 'فرح وفريق الاستقبال الليلي — استقبال 24 ساعة' : 'Farah & Night Desk — 24-Hour Front Desk'}
              </p>
              <p className="text-xs text-stone-600 dark:text-stone-400 leading-relaxed">
                {isAr
                  ? 'تسجيل دخول سلس للرحلات الليلية المتأخرة مع ترحيب دافئ وشاي مصري وحفظ آمن للأمتعة.'
                  : 'Seamless midnight check-ins for late international flights into Cairo, luggage check, and quiet floor readiness.'}
              </p>
            </div>
            <div className="py-3 space-y-1">
              <p className="font-semibold text-sm text-stone-900 dark:text-stone-100">
                {isAr ? 'فريق المطبخ والإفطار اليومي' : 'Terrace Kitchen & Housekeeping Team'}
              </p>
              <p className="text-xs text-stone-600 dark:text-stone-400 leading-relaxed">
                {isAr
                  ? 'تحضير الإفطار المصري الساخن كل صباح والعناية بنظافة البياضات والغرف يومياً.'
                  : 'Fresh morning breakfast service and spotless daily room turnovers across all seven units.'}
              </p>
            </div>
          </div>
        </div>

        <div className="lg:col-span-6 rounded-xl border border-stone-200 dark:border-[#223238] bg-white dark:bg-[#121C20] p-6 space-y-5">
          <div className="flex items-baseline justify-between">
            <div>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                {isAr ? 'تقييم الضيوف الإجمالي' : 'Overall Guest Satisfaction'}
              </p>
              <h2 className="font-display text-3xl font-semibold font-mono-tabular text-stone-900 dark:text-stone-100">
                8.8 / 10
              </h2>
            </div>
            <Button type="button" variant="outline" size="sm" onClick={() => navigate('book')}>
              {isAr ? 'احجز إقامتك' : 'Reserve Directly'}
            </Button>
          </div>

          <div className="space-y-4">
            {scores.map((item, idx) => (
              <div key={item.labelEn} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-stone-700 dark:text-stone-300">
                    {isAr ? item.labelAr : item.labelEn}
                  </span>
                  <span className="font-mono-tabular font-semibold text-stone-900 dark:text-stone-100">
                    {item.score.toFixed(1)} / 10
                  </span>
                </div>
                <div className="h-2 rounded-full bg-stone-100 dark:bg-[#0B1215] overflow-hidden">
                  <motion.div
                    initial={{ scaleX: 0 }}
                    whileInView={{ scaleX: 1 }}
                    viewport={{ once: true, amount: 0.2 }}
                    transition={{ duration: 0.7, delay: idx * 0.08, ease: EDITORIAL_EASE }}
                    className="h-full rounded-full bg-[#0F3D3E] dark:bg-[#D4A84F] origin-left rtl:origin-right"
                    style={{ width: `${item.score * 10}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function PoliciesPage() {
  const { locale, navigate } = useAppStore();
  const { data: site = DEFAULT_SITE_CONTENT } = useSiteContent();
  const isAr = locale === 'ar';

  const sections = [
    {
      icon: Clock,
      titleEn: 'Check-In & Check-Out Schedule',
      titleAr: 'مواعيد تسجيل الدخول والمغادرة',
      itemsEn: [
        `Standard Check-In: From ${site.checkInTime} (late night arrivals welcome 24/7 with no surcharge).`,
        `Standard Check-Out: Until ${site.checkOutTime}.`,
        'Early check-in (subject to room readiness) and late check-out until 15:00 (+$15) can be requested during booking or at reception.',
      ],
      itemsAr: [
        `تسجيل الدخول القياسي: بدءاً من ${site.checkInTime} (يستمر الاستقبال 24 ساعة للرحلات الليلية بدون رسوم إضافية).`,
        `تسجيل المغادرة القياسي: حتى ${site.checkOutTime}.`,
        'يمكن طلب دخول مبكر حسب جاهزية الغرفة أو مغادرة متأخرة حتى 15:00 (+15 دولار) أثناء الحجز أو في الاستقبال.',
      ],
    },
    {
      icon: CreditCard,
      titleEn: 'Payments, Currency & Cancellation',
      titleAr: 'المدفوعات، العملات، وسياسة الإلغاء',
      itemsEn: [
        'Direct Website Reservations: Pay at property upon arrival. No online card prepayment required.',
        'Accepted Payment Methods: Egyptian Pounds (EGP), US Dollars (USD), Euros (EUR), and Visa / Mastercard.',
        'Free Cancellation: Cancel directly from My Stays up to 24 hours before your arrival date with zero penalty.',
      ],
      itemsAr: [
        'الحجز المباشر عبر الموقع: الدفع عند الوصول في الفندق دون خصم إلكتروني مسبق.',
        'طرق الدفع المقبولة: الجنيه المصري، الدولار الأمريكي، اليورو، وبطاقات Visa / Mastercard.',
        'إلغاء مجاني: يمكنك إلغاء الحجز مباشرة من صفحة "حجوزاتي" حتى 24 ساعة قبل الوصول بدون أي رسوم.',
      ],
    },
    {
      icon: Luggage,
      titleEn: 'Luggage, Children & Extra Guests',
      titleAr: 'الأمتعة، الأطفال، والنزلاء الإضافيون',
      itemsEn: [
        'Complimentary luggage holding before check-in and after check-out in our reception storeroom.',
        'Valid passport or Egyptian National ID is required at check-in per local hospitality regulations.',
        'Children under 5 stay free using existing bedding. Room occupancy must not exceed stated maximum guest capacity.',
      ],
      itemsAr: [
        'حفظ الأمتعة مجاني تماماً قبل تسجيل الدخول وبعد المغادرة لدى مكتب الاستقبال.',
        'يرجى إبراز جواز السفر أو بطاقة الرقم القومي السارية عند تسجيل الدخول وفقاً للوائح السياحية.',
        'الأطفال أقل من 5 سنوات مجاناً على الأسرّة المتاحة، ويلتزم النزلاء بالحد الأقصى لعدد الضيوف المحدد لكل غرفة.',
      ],
    },
    {
      icon: Shield,
      titleEn: 'House Rules, Quiet Hours & Privacy',
      titleAr: 'قواعد الإقامة والهدوء والخصوصية',
      itemsEn: [
        'All indoor rooms are strictly non-smoking; smoking is permitted exclusively on private balconies and the outdoor terrace.',
        'Quiet hours run from 23:00 to 07:00 so solo travelers and families enjoy restorative sleep.',
        'Guest accounts and reservations are stored securely via Firebase Authentication & Firestore; live map directions run via Google Maps Platform.',
      ],
      itemsAr: [
        'التدخين ممنوع تماماً داخل الغرف، ومسموح به فقط في الشرفات الخاصة والتراس الخارجي.',
        'ساعات الهدوء من 23:00 مساءً حتى 07:00 صباحاً لضمان راحة جميع النزلاء.',
        'تُحفظ بيانات الحساب والحجوزات بأمان عبر Firebase، وتعمل الخرائط التفاعلية عبر Google Maps Platform.',
      ],
    },
  ];

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-12 space-y-10">
      <div className="space-y-3">
        <span className="text-xs font-medium text-[#0F3D3E] dark:text-[#D4A84F]">
          {isAr ? 'معلومات الإقامة والقواعد الواضحة' : 'Clear Hospitality Terms'}
        </span>
        <h1 className="font-display text-4xl sm:text-5xl font-semibold text-stone-900 dark:text-stone-100 text-balance">
          {isAr ? 'سياسات الفندق وقواعد الإقامة' : 'Hotel Policies & House Rules'}
        </h1>
        <p className="text-base text-stone-600 dark:text-stone-400">
          {isAr
            ? 'إرشادات بسيطة وشفافة لضمان إقامة مريحة وآمنة لجميع ضيوف نيو ميدتاون القاهرة.'
            : 'Straightforward guidelines designed to keep every stay at 8 Gawad Housny smooth, fair, and peaceful.'}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {sections.map((section, idx) => {
          const Icon = section.icon;
          return (
            <EditorialCard
              key={section.titleEn}
              index={idx}
              hoverLift={false}
              className="rounded-xl border border-stone-200 dark:border-[#223238] bg-white dark:bg-[#121C20] p-6 space-y-4"
            >
              <div className="flex items-center gap-2.5 text-[#0F3D3E] dark:text-[#D4A84F]">
                <Icon className="h-5 w-5 shrink-0" />
                <h2 className="font-semibold text-base text-stone-900 dark:text-stone-100">
                  {isAr ? section.titleAr : section.titleEn}
                </h2>
              </div>
              <ul className="space-y-2.5 text-sm text-stone-600 dark:text-stone-300 leading-relaxed">
                {(isAr ? section.itemsAr : section.itemsEn).map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <CheckCircle2 className="h-4 w-4 mt-0.5 text-[#0F3D3E] dark:text-[#D4A84F] shrink-0" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </EditorialCard>
          );
        })}
      </div>

      <div className="rounded-xl border border-stone-200 dark:border-[#223238] bg-white dark:bg-[#121C20] p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="font-semibold text-base text-stone-900 dark:text-stone-100">
            {isAr ? 'هل لديك استفسار خاص بموعد وصولك؟' : 'Need a special arrangement for your arrival?'}
          </p>
          <p className="text-sm text-stone-600 dark:text-stone-400">
            {isAr
              ? 'راجع صفحة الأسئلة الشائعة أو تواصل مباشرة مع الاستقبال.'
              : 'Browse our full Help Center FAQ or start your direct reservation.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Button type="button" variant="outline" onClick={() => navigate('help')}>
            {isAr ? 'مركز المساعدة' : 'Open Help Center'}
          </Button>
          <Button type="button" onClick={() => navigate('book')}>
            {isAr ? 'احجز الآن' : 'Book Your Stay'}
          </Button>
        </div>
      </div>
    </div>
  );
}
