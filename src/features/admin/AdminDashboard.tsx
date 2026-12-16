import {
  BarChart3,
  BedDouble,
  CalendarDays,
  CalendarRange,
  Database,
  FileEdit,
  Globe,
  LayoutDashboard,
  LogIn,
  MessageSquare,
  Moon,
  Settings,
  Shield,
  Sun,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../../hooks/useAuth.tsx';
import { useAdminMutations } from '../../hooks/useHotelData.ts';
import { useAppStore, type AdminSection } from '../../store/useAppStore.ts';
import { cn } from '../../lib/utils.ts';
import { SignInError } from '../../components/ui/sign-in-error.tsx';
import { Button } from '../../components/ui/button.tsx';
import {
  BookingsAdminSection,
  OverviewSection,
  RoomsAdminSection,
} from './AdminCoreSections.tsx';
import {
  ContentAdminSection,
  GuestsAdminSection,
  PricingCalendarSection,
  ReportsAdminSection,
  ReviewsAdminSection,
  SettingsAdminSection,
  StaffAdminSection,
} from './AdminOpsSections.tsx';

export function AdminDashboard() {
  const { user, authReady, isAdmin, adminChecked, signIn, signOut } = useAuth();
  const {
    adminSection,
    setAdminSection,
    locale,
    setLocale,
    theme,
    setTheme,
    navigate,
  } = useAppStore();
  const { seedHotel } = useAdminMutations();

  if (!authReady || !adminChecked) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-sm text-stone-500">Verifying hotel operations credentials...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4">
        <div className="max-w-md w-full rounded-xl border border-stone-200 dark:border-[#223238] bg-white dark:bg-[#121C20] p-8 space-y-5 text-center">
          <Shield className="h-8 w-8 mx-auto text-[#0F3D3E] dark:text-[#D4A84F]" />
          <h1 className="font-display text-3xl font-semibold">New Midtown Operations</h1>
          <p className="text-sm text-stone-600 dark:text-stone-400">
            Sign in with an authorized hotel staff Google account to manage rooms, bookings, guests, and pricing.
          </p>
          <div className="flex flex-col gap-3">
            <Button type="button" size="lg" onClick={() => void signIn()}>
              <LogIn className="h-4 w-4" />
              <span>Sign in with Google</span>
            </Button>
            <SignInError locale={locale === 'ar' ? 'ar' : 'en'} />
            <Button type="button" variant="ghost" onClick={() => navigate('home')}>
              Return to Public Website
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4">
        <div className="max-w-md w-full rounded-xl border border-stone-200 dark:border-[#223238] bg-white dark:bg-[#121C20] p-8 space-y-4 text-center">
          <h1 className="font-display text-2xl font-semibold">Staff Access Required</h1>
          <p className="text-sm text-stone-600 dark:text-stone-400">
            Signed in as <span className="font-medium">{user.email}</span>. This account is not registered in the New Midtown staff directory.
          </p>
          <div className="flex justify-center gap-3 pt-2">
            <Button type="button" variant="outline" onClick={() => void signOut()}>
              Switch Account
            </Button>
            <Button type="button" onClick={() => navigate('home')}>
              Back to Website
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const navItems: { id: AdminSection; label: string; icon: typeof LayoutDashboard }[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'rooms', label: 'Rooms', icon: BedDouble },
    { id: 'bookings', label: 'Bookings', icon: CalendarDays },
    { id: 'guests', label: 'Guests CRM', icon: Users },
    { id: 'pricing', label: 'Pricing & Blocks', icon: CalendarRange },
    { id: 'content', label: 'Content CMS', icon: FileEdit },
    { id: 'reviews', label: 'Reviews', icon: MessageSquare },
    { id: 'staff', label: 'Staff & Roles', icon: Shield },
    { id: 'reports', label: 'Reports', icon: BarChart3 },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  const activeLabel = navItems.find((n) => n.id === adminSection)?.label ?? 'Overview';

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-stone-50 dark:bg-[#0B1215]">
      {/* Sticky Desktop Sidebar */}
      <aside className="lg:w-64 shrink-0 lg:self-start lg:sticky lg:top-0 lg:h-screen lg:overflow-y-auto border-b lg:border-b-0 lg:border-e border-stone-200 dark:border-[#223238] bg-white dark:bg-[#121C20] p-4 flex flex-col justify-between gap-6 z-20">
        <div className="space-y-6">
          <div className="px-2 pt-1 flex items-center justify-between">
            <button
              type="button"
              onClick={() => navigate('home')}
              className="font-display text-2xl font-semibold text-stone-900 dark:text-stone-100 cursor-pointer"
            >
              New Midtown
            </button>
          </div>

          <nav aria-label="Operations" className="flex lg:flex-col gap-1 overflow-x-auto lg:overflow-x-visible pb-1 lg:pb-0">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = adminSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setAdminSection(item.id)}
                  className={cn(
                    'flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer',
                    active
                      ? 'bg-[#0F3D3E] text-white dark:bg-[#1A6365]'
                      : 'text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-[#18252A]'
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="hidden lg:block space-y-3 pt-4 border-t border-stone-200 dark:border-[#223238]">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="w-full justify-start"
            onClick={async () => {
              const res = await seedHotel.mutateAsync();
              toast.success(res.seeded ? 'Hotel catalog synced to Firestore' : 'Catalog already synced');
            }}
          >
            <Database className="h-4 w-4" />
            <span>Seed Hotel Data</span>
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="w-full justify-start"
            onClick={() => navigate('home')}
          >
            ← Public Website
          </Button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 h-16 border-b border-stone-200 dark:border-[#223238] bg-white/95 dark:bg-[#121C20]/95 backdrop-blur-md px-6 flex items-center justify-between gap-4">
          <div className="text-sm text-stone-500 dark:text-stone-400 truncate">
            Operations <span className="mx-1.5">/</span>{' '}
            <span className="font-semibold text-stone-900 dark:text-stone-100">{activeLabel}</span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setLocale(locale === 'en' ? 'ar' : 'en')}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-600 dark:text-stone-300 hover:text-stone-900 cursor-pointer"
            >
              <Globe className="h-3.5 w-3.5" />
              <span>{locale === 'en' ? 'AR' : 'EN'}</span>
            </button>
            <button
              type="button"
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              aria-label="Toggle theme"
              className="p-2 rounded-lg border border-stone-200 dark:border-[#223238] cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <Button type="button" variant="outline" size="sm" onClick={() => navigate('home')}>
              View Site
            </Button>
          </div>
        </header>

        <main className="flex-1 p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {adminSection === 'overview' && <OverviewSection />}
          {adminSection === 'rooms' && <RoomsAdminSection />}
          {adminSection === 'bookings' && <BookingsAdminSection />}
          {adminSection === 'guests' && <GuestsAdminSection />}
          {adminSection === 'pricing' && <PricingCalendarSection />}
          {adminSection === 'content' && <ContentAdminSection />}
          {adminSection === 'reviews' && <ReviewsAdminSection />}
          {adminSection === 'staff' && <StaffAdminSection />}
          {adminSection === 'reports' && <ReportsAdminSection />}
          {adminSection === 'settings' && <SettingsAdminSection />}
        </main>
      </div>
    </div>
  );
}
