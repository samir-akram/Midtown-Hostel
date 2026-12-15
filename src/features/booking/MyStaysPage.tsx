import { Calendar, LogIn, XCircle } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../../hooks/useAuth.tsx';
import { useCancelBooking, useMyBookings, useSiteContent } from '../../hooks/useHotelData.ts';
import { DEFAULT_SITE_CONTENT } from '../../data/seedCatalog.ts';
import { useAppStore } from '../../store/useAppStore.ts';
import { formatMoney } from '../../lib/utils.ts';
import { Button } from '../../components/ui/button.tsx';
import { Skeleton } from '../../components/ui/primitives.tsx';

export function MyStaysPage() {
  const { locale, currency, navigate } = useAppStore();
  const { user, signIn } = useAuth();
  const { data: bookings = [], isLoading } = useMyBookings();
  const { data: site = DEFAULT_SITE_CONTENT } = useSiteContent();
  const cancelBooking = useCancelBooking();

  if (!user) {
    return (
      <div className="mx-auto max-w-lg px-4 py-20 text-center space-y-5">
        <h1 className="font-display text-3xl font-semibold">
          {locale === 'ar' ? 'إدارة حجوزاتك' : 'Manage Your Reservations'}
        </h1>
        <p className="text-sm text-stone-600 dark:text-stone-400">
          {locale === 'ar'
            ? 'سجّل الدخول بحساب جوجل لعرض حجوزاتك في نيو ميدتاون القاهرة.'
            : 'Sign in with Google to view your upcoming and past stays at New Midtown Cairo.'}
        </p>
        <Button type="button" onClick={() => void signIn()}>
          <LogIn className="h-4 w-4" />
          <span>{locale === 'ar' ? 'تسجيل الدخول بجوجل' : 'Sign in with Google'}</span>
        </Button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold">
            {locale === 'ar' ? 'حجوزاتي' : 'My Stays'}
          </h1>
          <p className="text-sm text-stone-500 dark:text-stone-400 mt-1">{user.email}</p>
        </div>
        <Button type="button" onClick={() => navigate('book')}>
          {locale === 'ar' ? 'حجز غرفة جديدة' : 'Book Another Stay'}
        </Button>
      </div>

      {isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-32 w-full" />
        </div>
      ) : bookings.length === 0 ? (
        <div className="rounded-xl border border-stone-200 dark:border-[#223238] bg-white dark:bg-[#121C20] p-12 text-center space-y-4">
          <Calendar className="h-8 w-8 mx-auto text-stone-400" />
          <p className="font-semibold text-lg">
            {locale === 'ar' ? 'لا توجد حجوزات حتى الآن' : 'No reservations yet'}
          </p>
          <p className="text-sm text-stone-500 dark:text-stone-400">
            {locale === 'ar'
              ? 'استكشف غرفنا في وسط القاهرة واحجز إقامتك الأولى.'
              : 'Explore our Downtown Cairo rooms and book your stay directly.'}
          </p>
          <Button type="button" onClick={() => navigate('rooms')}>
            {locale === 'ar' ? 'استكشاف الغرف' : 'Explore Rooms'}
          </Button>
        </div>
      ) : (
        <div className="space-y-4">
          {bookings.map((b) => {
            const canCancel = b.status === 'pending' || b.status === 'confirmed';
            return (
              <div
                key={b.id}
                className="rounded-xl border border-stone-200 dark:border-[#223238] bg-white dark:bg-[#121C20] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5"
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
                      {b.checkIn} → {b.checkOut} ({b.nights} nights)
                    </span>
                  </div>
                  <h2 className="font-display text-2xl font-semibold text-stone-900 dark:text-stone-100">
                    {b.roomName}
                  </h2>
                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    {b.guestName} · {b.guestsCount} guests
                    {b.assignedRoomNumber ? ` · Assigned Unit ${b.assignedRoomNumber}` : ''}
                  </p>
                </div>

                <div className="flex items-center gap-4">
                  <div className="text-end">
                    <p className="text-xs text-stone-500 dark:text-stone-400">Total</p>
                    <p className="text-lg font-semibold font-mono-tabular">
                      {formatMoney(b.totalUsd, currency, site.egpPerUsd, locale)}
                    </p>
                  </div>
                  {canCancel && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={cancelBooking.isPending}
                      onClick={async () => {
                        try {
                          await cancelBooking.mutateAsync(b.id);
                          toast.success('Reservation cancelled');
                        } catch (error) {
                          toast.error(error instanceof Error ? error.message : 'Unable to cancel');
                        }
                      }}
                    >
                      <XCircle className="h-4 w-4" />
                      <span>{locale === 'ar' ? 'إلغاء' : 'Cancel'}</span>
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
