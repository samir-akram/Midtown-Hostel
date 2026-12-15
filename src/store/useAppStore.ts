import { create } from 'zustand';
import type { Currency, Locale, ThemeMode } from '../domain/types.ts';
import { getDefaultStayDates } from '../lib/utils.ts';

export type AppRoute =
  | 'home'
  | 'rooms'
  | 'room-detail'
  | 'book'
  | 'amenities'
  | 'gallery'
  | 'reviews'
  | 'location'
  | 'my-stays'
  | 'admin';

export type AdminSection =
  | 'overview'
  | 'rooms'
  | 'bookings'
  | 'guests'
  | 'pricing'
  | 'content'
  | 'reviews'
  | 'staff'
  | 'reports'
  | 'settings';

interface BookingDraft {
  roomId: string;
  checkIn: string;
  checkOut: string;
  guestsCount: number;
  extras: string[];
}

interface AppState {
  route: AppRoute;
  selectedRoomSlug: string | null;
  adminSection: AdminSection;
  locale: Locale;
  currency: Currency;
  theme: ThemeMode;
  bookingDraft: BookingDraft;
  navigate: (route: AppRoute, roomSlug?: string | null) => void;
  setAdminSection: (section: AdminSection) => void;
  setLocale: (locale: Locale) => void;
  setCurrency: (currency: Currency) => void;
  setTheme: (theme: ThemeMode) => void;
  updateBookingDraft: (patch: Partial<BookingDraft>) => void;
}

const initialDates = getDefaultStayDates();

function getInitialTheme(): ThemeMode {
  try {
    const saved = localStorage.getItem('nmc_theme') as ThemeMode | null;
    if (saved === 'light' || saved === 'dark' || saved === 'system') return saved;
  } catch {
    // ignore storage access issues
  }
  return 'light';
}

function getInitialLocale(): Locale {
  try {
    const saved = localStorage.getItem('nmc_locale') as Locale | null;
    if (saved === 'en' || saved === 'ar') return saved;
  } catch {
    // ignore
  }
  return 'en';
}

export function applyThemeToDom(theme: ThemeMode) {
  const root = document.documentElement;
  const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  const isDark = theme === 'dark' || (theme === 'system' && prefersDark);
  if (isDark) {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }
}

export function applyLocaleToDom(locale: Locale) {
  const root = document.documentElement;
  root.lang = locale;
  root.dir = locale === 'ar' ? 'rtl' : 'ltr';
}

export const useAppStore = create<AppState>((set) => ({
  route: 'home',
  selectedRoomSlug: null,
  adminSection: 'overview',
  locale: getInitialLocale(),
  currency: 'USD',
  theme: getInitialTheme(),
  bookingDraft: {
    roomId: 'room-deluxe-single-fireplace',
    checkIn: initialDates.checkIn,
    checkOut: initialDates.checkOut,
    guestsCount: 1,
    extras: [],
  },
  navigate: (route, roomSlug = null) => {
    set((state) => ({
      route,
      selectedRoomSlug: roomSlug ?? state.selectedRoomSlug,
    }));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  },
  setAdminSection: (adminSection) => set({ adminSection }),
  setLocale: (locale) => {
    try {
      localStorage.setItem('nmc_locale', locale);
    } catch {
      // ignore
    }
    applyLocaleToDom(locale);
    set({ locale });
  },
  setCurrency: (currency) => set({ currency }),
  setTheme: (theme) => {
    try {
      localStorage.setItem('nmc_theme', theme);
    } catch {
      // ignore
    }
    applyThemeToDom(theme);
    set({ theme });
  },
  updateBookingDraft: (patch) =>
    set((state) => ({
      bookingDraft: { ...state.bookingDraft, ...patch },
    })),
}));
