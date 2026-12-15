import { useMemo, useState } from 'react';
import {
  Check,
  Clock,
  Compass,
  Copy,
  FileText,
  HelpCircle,
  MapPin,
  MessageCircle,
  Phone,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAppStore } from '../../store/useAppStore.ts';
import { useSiteContent } from '../../hooks/useHotelData.ts';
import { DEFAULT_SITE_CONTENT } from '../../data/seedCatalog.ts';
import { Accordion, type AccordionItemData } from '../../components/ui/accordion.tsx';
import { Button } from '../../components/ui/button.tsx';
import { Input } from '../../components/ui/input.tsx';
import { Tabs, TabsList, TabsTrigger } from '../../components/ui/switch.tsx';
import { EditorialCard, EditorialReveal } from '../../components/ui/editorial-motion.tsx';

type FaqCategory = 'all' | 'arrival' | 'stay' | 'payments' | 'neighborhood' | 'tours';

interface FaqEntry {
  id: string;
  category: Exclude<FaqCategory, 'all'>;
  categoryLabelEn: string;
  categoryLabelAr: string;
  questionEn: string;
  questionAr: string;
  answerEn: string;
  answerAr: string;
}

const FAQ_ENTRIES: FaqEntry[] = [
  {
    id: 'find-entrance',
    category: 'arrival',
    categoryLabelEn: 'Arrival & Transfers',
    categoryLabelAr: 'الوصول والمواصلات',
    questionEn: 'How do I find the 4th-floor entrance at 8 Gawad Housny Street?',
    questionAr: 'كيف أصل إلى مدخل الفندق في الطابق الرابع بـ 8 شارع جواد حسني؟',
    answerEn:
      'Enter the historic building courtyard at 8 Gawad Housny (right off Rushdi & Talaat Harb). Take the classic elevator or marble staircase to the 4th floor—our reception desk sits immediately at the landing with a 24-hour receptionist ready to greet you.',
    answerAr:
      'ادخل بوابة المبنى التراثي رقم 8 بشارع جواد حسني (متفرع من طلعت حرب ورشدي)، ثم اصعد بالمصعد أو الدرج إلى الطابق الرابع حيث يقع مكتب الاستقبال مباشرة ويعمل على مدار 24 ساعة.',
  },
  {
    id: 'late-night-arrival',
    category: 'arrival',
    categoryLabelEn: 'Arrival & Transfers',
    categoryLabelAr: 'الوصول والمواصلات',
    questionEn: 'My flight lands in Cairo after midnight. Can I still check in or arrange pickup?',
    questionAr: 'رحلتي تصل إلى مطار القاهرة بعد منتصف الليل، هل يتوفر استقبال وتوصيل؟',
    answerEn:
      'Yes. Our front desk operates 24 hours a day, 7 days a week—late-night arrivals are routine. We can pre-arrange a private air-conditioned sedan transfer from Cairo International Airport (CAI) for $22 USD with your name held at the arrivals gate.',
    answerAr:
      'نعم، الاستقبال يعمل 24 ساعة يومياً طوال الأسبوع. كما يمكننا ترتيب سيارة خاصة مكيفة من مطار القاهرة الدولي مقابل 22 دولار مع انتظار السائق عند بوابة الوصول.',
  },
  {
    id: 'luggage-storage',
    category: 'stay',
    categoryLabelEn: 'Check-in & Stay',
    categoryLabelAr: 'الإقامة وتسجيل الدخول',
    questionEn: 'Can I store my luggage if I arrive before 15:00 or leave after 11:00?',
    questionAr: 'هل تتوفر خدمة حفظ الأمتعة قبل الساعة 15:00 أو بعد المغادرة الساعة 11:00؟',
    answerEn:
      'Complimentary luggage storage is included for all guests before check-in (15:00) and after check-out (11:00). You are welcome to relax on our sunlit terrace with mint tea or head out to the Egyptian Museum while we safeguard your bags.',
    answerAr:
      'نعم، تتوفر خدمة حفظ الأمتعة مجاناً لجميع الضيوف قبل موعد الدخول (15:00) وبعد موعد المغادرة (11:00)، ويمكنكم الاستراحة في التراس أو التجول في وسط البلد بحرية.',
  },
  {
    id: 'breakfast-details',
    category: 'stay',
    categoryLabelEn: 'Check-in & Stay',
    categoryLabelAr: 'الإقامة وتسجيل الدخول',
    questionEn: 'What is served for breakfast and what time is it available?',
    questionAr: 'ما مكونات الإفطار المجاني ومتى يتم تقديمه؟',
    answerEn:
      'Complimentary freshly prepared Egyptian breakfast is served daily from 07:30 to 10:30 in our dining room and terrace—featuring warm baladi bread, crisp falafel, eggs cooked to order, cheeses, seasonal mango or fruit, jams, coffee, and fresh mint tea. Vegetarian and early takeaway breakfast boxes are gladly arranged on request.',
    answerAr:
      'يُقدَّم الإفطار المصري الطازج يومياً مجاناً من 07:30 حتى 10:30 صباحاً في التراس والمطعم، ويشمل الخبز البلدي، الفلافل الساخنة، البيض، الأجبان، الفاكهة الموسمية، القهوة، والشاي بالنعناع. كما نوفر وجبات نباتية أو علب إفطار مبكرة عند الطلب.',
  },
  {
    id: 'wifi-remote-work',
    category: 'stay',
    categoryLabelEn: 'Check-in & Stay',
    categoryLabelAr: 'الإقامة وتسجيل الدخول',
    questionEn: 'Is the WiFi reliable enough for video calls and remote work?',
    questionAr: 'هل سرعة الواي فاي مناسبة للعمل عن بُعد ومكالمات الفيديو؟',
    answerEn:
      'Yes. We run dedicated fiber lines with access points across the 4th floor so video meetings, cloud backups, and streaming stay smooth in every room and on the terrace. Rooms with writing desks (such as the Deluxe Single with Fireplace) are especially popular with remote workers.',
    answerAr:
      'نعم، تتوفر شبكة فايبر سريعة وموزعة على كامل الطابق الرابع والتراس لتغطية مكالمات الفيديو والعمل عن بُعد بثبات في جميع الغرف.',
  },
  {
    id: 'pay-at-property',
    category: 'payments',
    categoryLabelEn: 'Payments & Booking',
    categoryLabelAr: 'الدفع والحجوزات',
    questionEn: 'Do I pay online or upon arrival, and which currencies are accepted?',
    questionAr: 'هل يتم الدفع إلكترونياً أم عند الوصول وما العملات المقبولة؟',
    answerEn:
      'Direct bookings on our website follow a Pay at Property model—no prepayment charge is deducted online. Upon check-in you may settle your stay in Egyptian Pounds (EGP), US Dollars (USD), Euros, or major credit/debit cards.',
    answerAr:
      'الحجوزات المباشرة عبر موقعنا تُسدَّد عند الوصول في الفندق دون خصم مسبق. يمكنك الدفع بالجنيه المصري أو الدولار أو اليورو أو بالبطاقة البنكية عند تسجيل الدخول.',
  },
  {
    id: 'cancellation-policy',
    category: 'payments',
    categoryLabelEn: 'Payments & Booking',
    categoryLabelAr: 'الدفع والحجوزات',
    questionEn: 'How do I modify or cancel a reservation?',
    questionAr: 'كيف يمكنني تعديل أو إلغاء حجزي؟',
    answerEn:
      'Sign in to the My Stays page anytime to cancel an upcoming pending or confirmed reservation with one click—free of charge up to 24 hours before your check-in date. For date changes or extended stays, message Manager Mahmoud on WhatsApp with your booking reference (e.g. NMC-...).',
    answerAr:
      'يمكنك الدخول إلى صفحة "حجوزاتي" وإلغاء الحجز مجاناً حتى 24 ساعة قبل تاريخ الوصول بنقرة واحدة، أو مراسلة المدير محمود عبر واتساب برقم الحجز لتعديل التواريخ.',
  },
  {
    id: 'noise-safety',
    category: 'neighborhood',
    categoryLabelEn: 'Neighborhood & Safety',
    categoryLabelAr: 'الحي والأمان',
    questionEn: 'Downtown Cairo is lively—are the rooms quiet and is the area safe at night?',
    questionAr: 'وسط البلد منطقة حيوية، فهل الغرف هادئة وهل المنطقة آمنة ليلاً؟',
    answerEn:
      'Our 4th-floor elevation paired with sealed acoustic double-glazed windows keeps street noise outside while preserving natural daylight. Gawad Housny and nearby Talaat Harb are lively, well-lit pedestrian-friendly streets well into the night and safe for solo travelers, couples, and families.',
    answerAr:
      'ارتفاعنا في الطابق الرابع مع النوافذ العازلة للصوت يحجب ضوضاء الشارع تماماً، كما أن شارع جواد حسني ومحيط طلعت حرب مضاء وحيوي وآمن للمسافرين المنفردين والعائلات.',
  },
  {
    id: 'walking-distances',
    category: 'neighborhood',
    categoryLabelEn: 'Neighborhood & Safety',
    categoryLabelAr: 'الحي والأمان',
    questionEn: 'Which landmarks can I walk to directly from New Midtown?',
    questionAr: 'ما المعالم التي يمكن الوصول إليها مشياً من الفندق؟',
    answerEn:
      'Talaat Harb Square & Groppi (5 min), Abdeen Palace Museum (9 min), Tahrir Square & Sadat Metro (12 min), The Egyptian Museum (14 min), and the Nile Corniche / Qasr El Nil Bridge (16 min) are all easy walks.',
    answerAr:
      'ميدان طلعت حرب (5 دقائق)، قصر عابدين (9 دقائق)، ميدان التحرير ومحطة المترو (12 دقيقة)، المتحف المصري (14 دقيقة)، وكورنيش النيل (16 دقيقة) جميعها على مسافة مشي سهلة.',
  },
  {
    id: 'tours-giza',
    category: 'tours',
    categoryLabelEn: 'Tours & Excursions',
    categoryLabelAr: 'الرحلات والجولات',
    questionEn: 'Can Mahmoud arrange Giza Pyramids, Saqqara, or airport lost-luggage help?',
    questionAr: 'هل يمكن تنسيق جولات الأهرامات وسقارة أو المساعدة مع شركات الطيران؟',
    answerEn:
      'Yes. Manager Mahmoud coordinates vetted private drivers and licensed Egyptologists for Giza, Sphinx, Saqqara, and the Grand Egyptian Museum with clear upfront pricing, and routinely assists guests with airline baggage delivery or local SIM cards.',
    answerAr:
      'بالتأكيد. ينسق المدير محمود رحلات خاصة إلى أهرامات الجيزة وسقارة والمتحف الكبير بأسعار واضحة ومعلنة مسبقاً، ويساعد الضيوف في متابعة الحقائب المتأخرة أو شرائح الاتصالات المحلية.',
  },
];

export function HelpCenterPage() {
  const { locale, navigate } = useAppStore();
  const { data: site = DEFAULT_SITE_CONTENT } = useSiteContent();
  const [category, setCategory] = useState<FaqCategory>('all');
  const [query, setQuery] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const isAr = locale === 'ar';

  const categories: { id: FaqCategory; label: string }[] = [
    { id: 'all', label: isAr ? 'جميع المواضيع' : 'All Topics' },
    { id: 'arrival', label: isAr ? 'الوصول والمطار' : 'Arrival & Airport' },
    { id: 'stay', label: isAr ? 'الإقامة والمرافق' : 'Check-in & Stay' },
    { id: 'payments', label: isAr ? 'الدفع والإلغاء' : 'Payments & Cancellation' },
    { id: 'neighborhood', label: isAr ? 'وسط البلد والأمان' : 'Downtown & Safety' },
    { id: 'tours', label: isAr ? 'الجولات والخدمات' : 'Tours & Concierge' },
  ];

  const filteredFaqs = useMemo(() => {
    const q = query.trim().toLowerCase();
    return FAQ_ENTRIES.filter((entry) => {
      if (category !== 'all' && entry.category !== category) return false;
      if (!q) return true;
      return (
        entry.questionEn.toLowerCase().includes(q) ||
        entry.answerEn.toLowerCase().includes(q) ||
        entry.questionAr.toLowerCase().includes(q) ||
        entry.answerAr.toLowerCase().includes(q)
      );
    });
  }, [category, query]);

  const accordionItems: AccordionItemData[] = filteredFaqs.map((entry) => ({
    id: entry.id,
    meta: isAr ? entry.categoryLabelAr : entry.categoryLabelEn,
    question: isAr ? entry.questionAr : entry.questionEn,
    answer: isAr ? entry.answerAr : entry.answerEn,
  }));

  const copyValue = async (key: string, value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      toast.success(isAr ? `تم نسخ ${label}` : `Copied ${label}`);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      toast.error(isAr ? 'تعذر النسخ التلقائي' : 'Unable to copy automatically');
    }
  };

  const makeWhatsAppHref = (msg: string) =>
    `https://wa.me/${site.whatsappNumber.replace(/[^0-9]/g, '')}?text=${encodeURIComponent(msg)}`;

  const quickTopics = [
    {
      label: isAr ? 'طلب توصيل من مطار القاهرة' : 'Arrange Cairo Airport (CAI) pickup',
      message: 'Hello New Midtown reception! I would like to arrange an airport pickup from CAI.',
    },
    {
      label: isAr ? 'وصول متأخر أو حفظ أمتعة مبكر' : 'Late arrival or early luggage drop',
      message: 'Hello Mahmoud! I wanted to share my arrival time and ask about luggage storage.',
    },
    {
      label: isAr ? 'الاستفسار عن جولة الأهرامات' : 'Ask about Giza Pyramids tour pricing',
      message: 'Hello! Could you share available times and rates for a private Giza Pyramids tour?',
    },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12 space-y-12">
      <EditorialReveal immediate className="max-w-3xl space-y-3">
        <div className="flex items-center gap-2 text-xs font-medium text-[#0F3D3E] dark:text-[#D4A84F]">
          <HelpCircle className="h-4 w-4" />
          <span>{isAr ? 'مركز مساعدة الضيوف · دعم 24 ساعة' : 'Guest Help Center · 24/7 Front Desk'}</span>
        </div>
        <h1 className="font-display text-4xl sm:text-5xl font-semibold text-stone-900 dark:text-stone-100 text-balance">
          {isAr ? 'الأسئلة الشائعة ودليل المساعدة' : 'Guest Help & Frequently Asked Questions'}
        </h1>
        <p className="text-base text-stone-600 dark:text-stone-400 leading-relaxed">
          {isAr
            ? 'إجابات مباشرة حول الوصول من مطار القاهرة، أوقات تسجيل الدخول، حفظ الأمتعة، الدفع عند الوصول، والجولات السياحية.'
            : 'Clear answers on finding our 4th-floor entrance, late-night airport pickups, luggage storage, paying at reception, and navigating Downtown Cairo.'}
        </p>
      </EditorialReveal>

      {/* Search & Category Filters */}
      <div className="rounded-xl border border-stone-200 dark:border-[#223238] bg-white dark:bg-[#121C20] p-5 space-y-4">
        <div className="relative max-w-xl">
          <Search className="h-4 w-4 absolute start-3.5 top-3.5 text-stone-400" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              isAr
                ? 'ابحث في الأسئلة (مثال: المطار، الإفطار، الأمتعة، الدفع)...'
                : 'Search help topics (e.g. airport, breakfast, luggage, WiFi, cancellation)...'
            }
            className="ps-10"
            aria-label={isAr ? 'بحث في الأسئلة الشائعة' : 'Search FAQ'}
          />
        </div>

        <Tabs value={category} onValueChange={(v) => setCategory(v as FaqCategory)}>
          <TabsList>
            {categories.map((cat) => (
              <TabsTrigger key={cat.id} value={cat.id}>
                {cat.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      </div>

      {/* Main Content Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        <div className="lg:col-span-8 space-y-6">
          {accordionItems.length === 0 ? (
            <div className="rounded-xl border border-stone-200 dark:border-[#223238] bg-white dark:bg-[#121C20] p-10 text-center space-y-4">
              <p className="font-display text-2xl font-semibold">
                {isAr ? 'لم يتم العثور على إجابة مطابقة' : 'No matching questions found'}
              </p>
              <p className="text-sm text-stone-600 dark:text-stone-400">
                {isAr
                  ? 'جرّب كلمة بحث أخرى أو تواصل معنا مباشرة عبر واتساب على مدار 24 ساعة.'
                  : 'Try another search term or message Manager Mahmoud and reception directly on WhatsApp.'}
              </p>
              <div className="flex flex-wrap justify-center gap-3">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setQuery('');
                    setCategory('all');
                  }}
                >
                  {isAr ? 'عرض جميع الأسئلة' : 'Show All Questions'}
                </Button>
                <a
                  href={makeWhatsAppHref('Hello New Midtown Cairo! I have a question about my stay.')}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-lg bg-[#0F3D3E] dark:bg-[#1A6365] text-white px-4 py-2 text-sm font-medium hover:opacity-95"
                >
                  <MessageCircle className="h-4 w-4" />
                  <span>{isAr ? 'اسأل الاستقبال الآن' : 'Ask Reception on WhatsApp'}</span>
                </a>
              </div>
            </div>
          ) : (
            <Accordion items={accordionItems} defaultOpenId={accordionItems[0]?.id} />
          )}

          {/* Cross-navigation helpful cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
            <EditorialCard index={0}>
              <button
                type="button"
                onClick={() => navigate('cairo-guide')}
                className="w-full h-full text-start rounded-xl border border-stone-200 dark:border-[#223238] bg-white dark:bg-[#121C20] p-5 space-y-2 hover:border-[#0F3D3E] dark:hover:border-[#D4A84F] transition-colors cursor-pointer"
              >
                <Compass className="h-4 w-4 text-[#0F3D3E] dark:text-[#D4A84F]" />
                <p className="font-semibold text-sm text-stone-900 dark:text-stone-100">
                  {isAr ? 'دليل وسط القاهرة والجولات' : 'Downtown Cairo Guide'}
                </p>
                <p className="text-xs text-stone-600 dark:text-stone-400">
                  {isAr ? 'مسارات مشي ومواصلات وجولات سياحية' : 'Walking loops, Metro tips & vetted excursions'}
                </p>
              </button>
            </EditorialCard>

            <EditorialCard index={1}>
              <button
                type="button"
                onClick={() => navigate('policies')}
                className="w-full h-full text-start rounded-xl border border-stone-200 dark:border-[#223238] bg-white dark:bg-[#121C20] p-5 space-y-2 hover:border-[#0F3D3E] dark:hover:border-[#D4A84F] transition-colors cursor-pointer"
              >
                <FileText className="h-4 w-4 text-[#0F3D3E] dark:text-[#D4A84F]" />
                <p className="font-semibold text-sm text-stone-900 dark:text-stone-100">
                  {isAr ? 'سياسات الفندق وقواعد الإقامة' : 'Policies & House Rules'}
                </p>
                <p className="text-xs text-stone-600 dark:text-stone-400">
                  {isAr ? 'الدخول، الإلغاء، الهدوء، والمدفوعات' : 'Check-in hours, cancellation & property rules'}
                </p>
              </button>
            </EditorialCard>

            <EditorialCard index={2}>
              <button
                type="button"
                onClick={() => navigate('location')}
                className="w-full h-full text-start rounded-xl border border-stone-200 dark:border-[#223238] bg-white dark:bg-[#121C20] p-5 space-y-2 hover:border-[#0F3D3E] dark:hover:border-[#D4A84F] transition-colors cursor-pointer"
              >
                <MapPin className="h-4 w-4 text-[#0F3D3E] dark:text-[#D4A84F]" />
                <p className="font-semibold text-sm text-stone-900 dark:text-stone-100">
                  {isAr ? 'الخريطة وإرسال رسالة' : 'Interactive Map & Contact'}
                </p>
                <p className="text-xs text-stone-600 dark:text-stone-400">
                  {isAr ? 'خريطة حية ومراسلة مكتب الاستقبال' : 'Live map routes & direct reception inquiry form'}
                </p>
              </button>
            </EditorialCard>
          </div>
        </div>

        {/* Sticky 24h Reception Sidebar */}
        <aside className="lg:col-span-4 rounded-xl border border-stone-200 dark:border-[#223238] bg-white dark:bg-[#121C20] p-6 space-y-6 lg:sticky lg:top-24">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-medium text-[#0F3D3E] dark:text-[#D4A84F]">
              <ShieldCheck className="h-4 w-4" />
              <span>{isAr ? 'خدمة الضيوف على مدار الساعة' : '24-Hour Guest Assistance'}</span>
            </div>
            <h2 className="font-display text-2xl font-semibold text-stone-900 dark:text-stone-100">
              {isAr ? 'تواصل مباشر مع الاستقبال' : 'Need Immediate Help?'}
            </h2>
          </div>

          <div className="space-y-3 text-xs border-y border-stone-200 dark:border-[#223238] py-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Phone className="h-3.5 w-3.5 text-[#0F3D3E] dark:text-[#D4A84F] shrink-0" />
                <span className="font-mono-tabular truncate">{site.phonePrimary}</span>
              </div>
              <button
                type="button"
                onClick={() => void copyValue('p1', site.phonePrimary, isAr ? 'الرقم الأرضي' : 'primary phone')}
                className="inline-flex items-center gap-1 text-stone-500 hover:text-stone-900 dark:hover:text-white cursor-pointer shrink-0"
              >
                {copiedKey === 'p1' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copiedKey === 'p1' ? (isAr ? 'نُسخ' : 'Copied') : isAr ? 'نسخ' : 'Copy'}</span>
              </button>
            </div>

            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Phone className="h-3.5 w-3.5 text-[#0F3D3E] dark:text-[#D4A84F] shrink-0" />
                <span className="font-mono-tabular truncate">{site.phoneSecondary}</span>
              </div>
              <button
                type="button"
                onClick={() => void copyValue('p2', site.phoneSecondary, isAr ? 'رقم الجوال' : 'mobile phone')}
                className="inline-flex items-center gap-1 text-stone-500 hover:text-stone-900 dark:hover:text-white cursor-pointer shrink-0"
              >
                {copiedKey === 'p2' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copiedKey === 'p2' ? (isAr ? 'نُسخ' : 'Copied') : isAr ? 'نسخ' : 'Copy'}</span>
              </button>
            </div>

            <div className="flex items-start justify-between gap-2 pt-1">
              <div className="flex items-start gap-2 min-w-0">
                <MapPin className="h-3.5 w-3.5 mt-0.5 text-[#0F3D3E] dark:text-[#D4A84F] shrink-0" />
                <span className="text-stone-600 dark:text-stone-300">
                  {isAr ? site.addressAr : site.addressEn}
                </span>
              </div>
              <button
                type="button"
                onClick={() =>
                  void copyValue(
                    'addr',
                    isAr ? site.addressAr : site.addressEn,
                    isAr ? 'العنوان' : 'hotel address'
                  )
                }
                className="inline-flex items-center gap-1 text-stone-500 hover:text-stone-900 dark:hover:text-white cursor-pointer shrink-0"
              >
                {copiedKey === 'addr' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              </button>
            </div>

            <div className="flex items-center gap-2 text-stone-500 dark:text-stone-400 pt-1">
              <Clock className="h-3.5 w-3.5 shrink-0" />
              <span className="font-mono-tabular">
                {isAr
                  ? `الدخول ${site.checkInTime} · المغادرة ${site.checkOutTime}`
                  : `Check-in ${site.checkInTime} · Check-out ${site.checkOutTime}`}
              </span>
            </div>
          </div>

          <div className="space-y-2.5">
            <p className="text-xs font-medium text-stone-500 dark:text-stone-400">
              {isAr ? 'رسائل واتساب جاهزة:' : 'Quick WhatsApp Templates:'}
            </p>
            {quickTopics.map((topic) => (
              <a
                key={topic.label}
                href={makeWhatsAppHref(topic.message)}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full rounded-lg border border-stone-200 dark:border-[#223238] px-3.5 py-2.5 text-xs font-medium text-stone-800 dark:text-stone-200 hover:bg-stone-50 dark:hover:bg-[#18252A] flex items-center justify-between gap-2 transition-colors"
              >
                <span>{topic.label}</span>
                <MessageCircle className="h-3.5 w-3.5 text-[#0F3D3E] dark:text-[#D4A84F] shrink-0" />
              </a>
            ))}
          </div>

          <Button type="button" className="w-full" onClick={() => navigate('my-stays')}>
            {isAr ? 'عرض أو إلغاء حجوزاتي' : 'Manage Existing Bookings'}
          </Button>
        </aside>
      </div>
    </div>
  );
}
