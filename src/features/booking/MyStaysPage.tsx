import { useState } from 'react';
import { Calendar, FileText, LogIn, MessageCircle, Printer, XCircle } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../../hooks/useAuth.tsx';
import { useCancelBooking, useMyBookings, useSiteContent } from '../../hooks/useHotelData.ts';
import { BOOKING_EXTRAS, DEFAULT_SITE_CONTENT } from '../../data/seedCatalog.ts';
import { useAppStore } from '../../store/useAppStore.ts';
import { formatMoney } from '../../lib/utils.ts';
import type { Booking } from '../../domain/types.ts';
import { SignInError } from '../../components/ui/sign-in-error.tsx';
import { Button } from '../../components/ui/button.tsx';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../../components/ui/dialog.tsx';
import { Tabs, TabsList, TabsTrigger } from '../../components/ui/switch.tsx';
import { EditorialCard } from '../../components/ui/editorial-motion.tsx';
import { Skeleton } from '../../components/ui/primitives.tsx';
import { buildWhatsAppUrl } from '../../lib/contact.ts';
import { lookupGuestBooking, startBookingPayment, type GuestBookingLookup } from '../../services/hotelRepository.ts';
import { Input } from '../../components/ui/input.tsx';

export function MyStaysPage() {
  const { locale, currency, navigate } = useAppStore();
  const isAr = locale === 'ar';
  const { user, signIn } = useAuth();
  const { data: bookings = [], isLoading } = useMyBookings();
  const { data: site = DEFAULT_SITE_CONTENT } = useSiteContent();
  const cancelBooking = useCancelBooking();

  const [tab, setTab] = useState<'all' | 'upcoming' | 'past' | 'cancelled'>('all');
  const [lookupRef, setLookupRef] = useState('');
  const [lookupEmail, setLookupEmail] = useState('');
  const [found, setFound] = useState<GuestBookingLookup | null>(null);
  const [lookupBusy, setLookupBusy] = useState(false);
  const [selectedStay, setSelectedStay] = useState<Booking | null>(null);

  if (!user) {
    return (
      <div className="mx-auto max-w-lg px-4 py-20 text-center space-y-5">
        <h1 className="font-display text-3xl font-semibold">
          {isAr ? 'إدارة حجوزاتك' : 'Manage Your Reservations'}
        </h1>
        <p className="text-sm text-stone-600 dark:text-stone-400">
          {isAr
            ? 'سجّل الدخول بحساب جوجل لعرض حجوزاتك في نيو ميدتاون القاهرة.'
            : 'Sign in with Google to view your upcoming and past stays at New Midtown Cairo.'}
        </p>
        <Button type="button" onClick={() => void signIn()}>
          <LogIn className="h-4 w-4" />
          <span>{isAr ? 'تسجيل الدخول بجوجل' : 'Sign in with Google'}</span>
        </Button>
        <SignInError locale={isAr ? 'ar' : 'en'} />

        <div className="rounded-xl border border-stone-200 dark:border-[#223238] bg-white dark:bg-[#121C20] p-6 text-left space-y-3">
          <h2 className="font-semibold text-base">
            {isAr ? 'حجزت من غير حساب؟' : 'Booked without an account?'}
          </h2>
          <p className="text-sm text-stone-600 dark:text-stone-400">
            {isAr
              ? 'اكتب رقم الحجز والإيميل اللي حجزت بيه وهتلاقي حجزك وتقدر تدفع.'
              : 'Enter your booking reference and the email you booked with to find it and pay.'}
          </p>
          <form
            className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end"
            onSubmit={async (event) => {
              event.preventDefault();
              setLookupBusy(true);
              setFound(null);
              try {
                const result = await lookupGuestBooking({ bookingRef: lookupRef, email: lookupEmail });
                if (!result) {
                  toast.error(
                    isAr
                      ? 'مفيش حجز بالرقم والإيميل دول'
                      : 'No booking matches that reference and email.'
                  );
                } else {
                  setFound(result);
                }
              } catch (error) {
                toast.error(error instanceof Error ? error.message : 'Lookup failed');
              } finally {
                setLookupBusy(false);
              }
            }}
          >
            <div>
              <label className="block text-xs font-medium mb-1" htmlFor="lookup-ref">
                {isAr ? 'رقم الحجز' : 'Booking reference'}
              </label>
              <Input
                id="lookup-ref"
                value={lookupRef}
                onChange={(e) => setLookupRef(e.target.value)}
                placeholder="NM-202612-QF0A"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1" htmlFor="lookup-email">
                {isAr ? 'الإيميل' : 'Email'}
              </label>
              <Input
                id="lookup-email"
                type="email"
                value={lookupEmail}
                onChange={(e) => setLookupEmail(e.target.value)}
                placeholder="you@example.com"
                required
              />
            </div>
            <Button type="submit" disabled={lookupBusy}>
              {lookupBusy ? '…' : isAr ? 'ابحث' : 'Find booking'}
            </Button>
          </form>

          {found && (
            <div className="rounded-lg border border-stone-200 dark:border-[#223238] p-4 space-y-2 text-sm">
              <p className="font-mono-tabular font-semibold">{found.bookingRef}</p>
              <p>
                {found.roomName} · {found.checkIn} → {found.checkOut} ({found.nights}{' '}
                {isAr ? 'ليالي' : 'nights'})
              </p>
              <p>
                {formatMoney(found.totalUsd, currency, site.egpPerUsd, locale)} ·{' '}
                <span className="capitalize">{found.paymentStatus}</span>
              </p>
              {found.paymentStatus !== 'paid' && found.status !== 'cancelled' && (
                <Button
                  type="button"
                  onClick={async () => {
                    try {
                      window.location.href = await startBookingPayment(found.bookingId);
                    } catch (error) {
                      toast.error(error instanceof Error ? error.message : 'Payment failed');
                    }
                  }}
                >
                  {isAr ? 'ادفع الآن' : 'Pay now'}
                </Button>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }

  const filteredBookings = bookings.filter((b) => {
    if (tab === 'upcoming') return b.status === 'pending' || b.status === 'confirmed' || b.status === 'checked_in';
    if (tab === 'past') return b.status === 'checked_out';
    if (tab === 'cancelled') return b.status === 'cancelled';
    return true;
  });

  const makeWhatsAppForStay = (b: Booking) =>
    buildWhatsAppUrl(
      site.whatsappNumber,
      `Hello New Midtown Cairo! Regarding reservation ${b.bookingRef} (${b.checkIn} to ${b.checkOut}) for ${b.guestName}: `
    );

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold">
            {isAr ? 'حجوزاتي' : 'My Stays'}
          </h1>
          <p className="text-sm text-stone-500 dark:text-stone-400 mt-1">{user.email}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" onClick={() => navigate('help')}>
            {isAr ? 'مركز المساعدة' : 'Need Help?'}
          </Button>
          <Button type="button" onClick={() => navigate('book')}>
            {isAr ? 'حجز غرفة جديدة' : 'Book Another Stay'}
          </Button>
        </div>
      </div>

      {bookings.length > 0 && (
        <Tabs value={tab} onValueChange={(v) => setTab(v as typeof tab)}>
          <TabsList>
            <TabsTrigger value="all">{isAr ? 'الكل' : 'All'} ({bookings.length})</TabsTrigger>
            <TabsTrigger value="upcoming">{isAr ? 'القادمة' : 'Upcoming'}</TabsTrigger>
            <TabsTrigger value="past">{isAr ? 'السابقة' : 'Completed'}</TabsTrigger>
            <TabsTrigger value="cancelled">{isAr ? 'الملغاة' : 'Cancelled'}</TabsTrigger>
          </TabsList>
        </Tabs>
      )}

      {isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-32 w-full" />
        </div>
      ) : bookings.length === 0 ? (
        <div className="rounded-xl border border-stone-200 dark:border-[#223238] bg-white dark:bg-[#121C20] p-12 text-center space-y-4">
          <Calendar className="h-8 w-8 mx-auto text-stone-400" />
          <p className="font-semibold text-lg">
            {isAr ? 'لا توجد حجوزات حتى الآن' : 'No reservations yet'}
          </p>
          <p className="text-sm text-stone-500 dark:text-stone-400">
            {isAr
              ? 'استكشف غرفنا في وسط القاهرة واحجز إقامتك الأولى.'
              : 'Explore our Downtown Cairo rooms and book your stay directly.'}
          </p>
          <Button type="button" onClick={() => navigate('rooms')}>
            {isAr ? 'استكشاف الغرف' : 'Explore Rooms'}
          </Button>
        </div>
      ) : filteredBookings.length === 0 ? (
        <div className="rounded-xl border border-stone-200 dark:border-[#223238] bg-white dark:bg-[#121C20] p-10 text-center space-y-3">
          <p className="font-medium text-stone-700 dark:text-stone-300">
            {isAr ? 'لا توجد حجوزات في هذا التصنيف.' : 'No reservations under this filter.'}
          </p>
          <Button type="button" variant="outline" size="sm" onClick={() => setTab('all')}>
            {isAr ? 'عرض كل الحجوزات' : 'Show All Stays'}
          </Button>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredBookings.map((b, idx) => {
            const canCancel = b.status === 'pending' || b.status === 'confirmed';
            return (
              <EditorialCard
                key={b.id}
                index={idx}
                hoverLift={false}
                className="rounded-xl border border-stone-200 dark:border-[#223238] bg-white dark:bg-[#121C20] p-6 flex flex-col md:flex-row md:items-center justify-between gap-5"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-mono-tabular text-stone-500 dark:text-stone-400">
                    <span className="font-semibold text-[#0F3D3E] dark:text-[#D4A84F]">
                      {b.bookingRef}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="capitalize">Status: {b.status.replace('_', ' ')}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {b.checkIn} → {b.checkOut} ({b.nights} {isAr ? 'ليالٍ' : 'nights'})
                    </span>
                  </div>
                  <h2 className="font-display text-2xl font-semibold text-stone-900 dark:text-stone-100">
                    {b.roomName}
                  </h2>
                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    {b.guestName} · {b.guestsCount} {isAr ? 'ضيوف' : 'guests'}
                    {b.assignedRoomNumber ? ` · Assigned Unit ${b.assignedRoomNumber}` : ''}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <div className="text-end me-2">
                    <p className="text-xs text-stone-500 dark:text-stone-400">
                      {isAr ? 'الإجمالي' : 'Total'}
                    </p>
                    <p className="text-lg font-semibold font-mono-tabular">
                      {formatMoney(b.totalUsd, currency, site.egpPerUsd, locale)}
                    </p>
                  </div>

                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setSelectedStay(b)}
                  >
                    <FileText className="h-4 w-4" />
                    <span>{isAr ? 'الإيصال والتفاصيل' : 'Receipt & Details'}</span>
                  </Button>

                  <a
                    href={makeWhatsAppForStay(b)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-lg border border-stone-300 dark:border-[#223238] text-xs font-medium hover:bg-stone-100 dark:hover:bg-[#18252A]"
                  >
                    <MessageCircle className="h-3.5 w-3.5 text-[#0F3D3E] dark:text-[#D4A84F]" />
                    <span>{isAr ? 'واتساب' : 'WhatsApp'}</span>
                  </a>

                  {canCancel && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={cancelBooking.isPending}
                      onClick={async () => {
                        try {
                          await cancelBooking.mutateAsync(b.id);
                          toast.success(isAr ? 'تم إلغاء الحجز' : 'Reservation cancelled');
                        } catch (error) {
                          toast.error(error instanceof Error ? error.message : 'Unable to cancel');
                        }
                      }}
                    >
                      <XCircle className="h-4 w-4" />
                      <span>{isAr ? 'إلغاء' : 'Cancel'}</span>
                    </Button>
                  )}
                </div>
              </EditorialCard>
            );
          })}
        </div>
      )}

      {/* Printable Stay Confirmation / Receipt Modal */}
      <Dialog open={Boolean(selectedStay)} onOpenChange={() => setSelectedStay(null)}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>
              {isAr ? 'تأكيد وإيصال الحجز' : 'Reservation Confirmation & Receipt'}
            </DialogTitle>
          </DialogHeader>
          {selectedStay && (
            <div className="space-y-5 text-sm">
              <div className="rounded-lg border border-stone-200 dark:border-[#223238] bg-stone-50 dark:bg-[#0B1215] p-4 grid grid-cols-2 gap-3">
                <div>
                  <p className="text-xs text-stone-500">{isAr ? 'مرجع الحجز' : 'Reference'}</p>
                  <p className="font-mono-tabular font-semibold text-[#0F3D3E] dark:text-[#D4A84F]">
                    {selectedStay.bookingRef}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-stone-500">{isAr ? 'الحالة' : 'Status'}</p>
                  <p className="capitalize font-medium">{selectedStay.status.replace('_', ' ')}</p>
                </div>
                <div>
                  <p className="text-xs text-stone-500">{isAr ? 'الوصول' : 'Check-in'}</p>
                  <p className="font-mono-tabular">
                    {selectedStay.checkIn} ({site.checkInTime})
                  </p>
                </div>
                <div>
                  <p className="text-xs text-stone-500">{isAr ? 'المغادرة' : 'Check-out'}</p>
                  <p className="font-mono-tabular">
                    {selectedStay.checkOut} ({site.checkOutTime})
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <p className="font-display text-xl font-semibold">{selectedStay.roomName}</p>
                <p className="text-xs text-stone-600 dark:text-stone-400">
                  {selectedStay.guestName} · {selectedStay.guestPhone} · {selectedStay.guestsCount}{' '}
                  {isAr ? 'ضيوف' : 'guests'}
                  {selectedStay.assignedRoomNumber
                    ? ` · Unit ${selectedStay.assignedRoomNumber}`
                    : ''}
                </p>
                {selectedStay.extras.length > 0 && (
                  <div className="pt-2">
                    <p className="text-xs font-medium text-stone-500 mb-1">
                      {isAr ? 'الخدمات الإضافية:' : 'Selected Extras:'}
                    </p>
                    <ul className="text-xs text-stone-600 dark:text-stone-300 space-y-1">
                      {selectedStay.extras.map((exId) => {
                        const found = BOOKING_EXTRAS.find((e) => e.id === exId);
                        return (
                          <li key={exId}>
                            · {found ? (isAr ? found.nameAr : found.nameEn) : exId}
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                )}
                {selectedStay.notes && (
                  <p className="text-xs text-stone-500 pt-2">Notes: {selectedStay.notes}</p>
                )}
              </div>

              <div className="pt-3 border-t border-stone-200 dark:border-[#223238] flex items-center justify-between">
                <span className="font-medium">{isAr ? 'المستحق عند الوصول' : 'Total Due at Property'}</span>
                <span className="font-mono-tabular font-semibold text-lg text-[#0F3D3E] dark:text-[#D4A84F]">
                  {formatMoney(selectedStay.totalUsd, currency, site.egpPerUsd, locale)}
                </span>
              </div>

              <div className="text-xs text-stone-500 dark:text-stone-400">
                <p>{isAr ? site.addressAr : site.addressEn}</p>
                <p className="font-mono-tabular mt-0.5">
                  {site.phonePrimary} · {site.phoneSecondary}
                </p>
              </div>

              <div className="flex flex-wrap justify-end gap-2 pt-2">
                <Button type="button" variant="outline" size="sm" onClick={() => window.print()}>
                  <Printer className="h-4 w-4" />
                  <span>{isAr ? 'طباعة التأكيد' : 'Print Confirmation'}</span>
                </Button>
                <Button type="button" size="sm" onClick={() => setSelectedStay(null)}>
                  {isAr ? 'إغلاق' : 'Close'}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
