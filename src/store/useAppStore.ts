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
  | 'help'
  | 'cairo-guide'
  | 'about'
  | 'policies'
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

export interface CookiePreferences {
  essential: true;
  preferences: boolean;
  analytics: boolean;
  mapsEnhancements: boolean;
  updatedAt?: string;
}

interface AppState {
  route: AppRoute;
  selectedRoomSlug: string | null;
  adminSection: AdminSection;
  locale: Locale;
  currency: Currency;
  theme: ThemeMode;
  bookingDraft: BookingDraft;
  compareRoomIds: string[];
  compareModalOpen: boolean;
  cookieConsentSaved: boolean;
  cookiePreferences: CookiePreferences;
  cookieDrawerOpen: boolean;
  navigate: (route: AppRoute, roomSlug?: string | null) => void;
  setAdminSection: (section: AdminSection) => void;
  setLocale: (locale: Locale) => void;
  setCurrency: (currency: Currency) => void;
  setTheme: (theme: ThemeMode) => void;
  updateBookingDraft: (patch: Partial<BookingDraft>) => void;
  toggleCompareRoom: (roomId: string) => void;
  setCompareRoomIds: (roomIds: string[]) => void;
  setCompareModalOpen: (open: boolean) => void;
  setCookieDrawerOpen: (open: boolean) => void;
  saveCookiePreferences: (prefs: Pick<CookiePreferences, 'preferences' | 'analytics' | 'mapsEnhancements'>) => void;
  acceptAllCookies: () => void;
  rejectOptionalCookies: () => void;
}

const VALID_ROUTES = new Set<AppRoute>([
  'home',
  'rooms',
  'room-detail',
  'book',
  'amenities',
  'gallery',
  'reviews',
  'location',
  'help',
  'cairo-guide',
  'about',
  'policies',
  'my-stays',
  'admin',
]);

function parseRouteFromHash(): { route: AppRoute; roomSlug: string | null } {
  if (typeof window === 'undefined') return { route: 'home', roomSlug: null };
  const raw = window.location.hash.replace(/^#\/?/, '').trim();
  if (!raw) return { route: 'home', roomSlug: null };
  if (raw.startsWith('room/')) {
    const slug = raw.slice('room/'.length).trim();
    return { route: 'room-detail', roomSlug: slug || null };
  }
  const candidate = raw as AppRoute;
  if (VALID_ROUTES.has(candidate)) {
    return { route: candidate, roomSlug: null };
  }
  return { route: 'home', roomSlug: null };
}

function writeRouteHash(route: AppRoute, roomSlug: string | null) {
  if (typeof window === 'undefined') return;
  const nextHash =
    route === 'home'
      ? ''
      : route === 'room-detail' && roomSlug
        ? `#room/${roomSlug}`
        : `#${route}`;
  if (window.location.hash !== nextHash) {
    if (nextHash) {
      window.history.pushState(null, '', nextHash);
    } else {
      window.history.pushState(null, '', window.location.pathname + window.location.search);
    }
  }
}

const initialDates = getDefaultStayDates();
const initialHashState = parseRouteFromHash();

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

function getInitialCookieState(): {
  saved: boolean;
  prefs: CookiePreferences;
} {
  try {
    const raw = localStorage.getItem('nmc_cookie_consent');
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<CookiePreferences>;
      return {
        saved: true,
        prefs: {
          essential: true,
          preferences: Boolean(parsed.preferences),
          analytics: Boolean(parsed.analytics),
          mapsEnhancements: Boolean(parsed.mapsEnhancements),
          updatedAt: parsed.updatedAt,
        },
      };
    }
  } catch {
    // ignore storage access issues
  }
  return {
    saved: false,
    prefs: {
      essential: true,
      preferences: true,
      analytics: false,
      mapsEnhancements: true,
    },
  };
}

const initialCookieState = getInitialCookieState();

function persistCookieState(prefs: CookiePreferences) {
  try {
    localStorage.setItem('nmc_cookie_consent', JSON.stringify(prefs));
  } catch {
    // ignore
  }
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
  route: initialHashState.route,
  selectedRoomSlug: initialHashState.roomSlug,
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
  compareRoomIds: [
    'room-deluxe-single-fireplace',
    'room-deluxe-double-balcony',
    'room-luxury-quadruple',
  ],
  compareModalOpen: false,
  cookieConsentSaved: initialCookieState.saved,
  cookiePreferences: initialCookieState.prefs,
  cookieDrawerOpen: false,
  navigate: (route, roomSlug = null) => {
    set((state) => {
      const nextSlug = roomSlug ?? (route === 'room-detail' ? state.selectedRoomSlug : null);
      writeRouteHash(route, nextSlug);
      return {
        route,
        selectedRoomSlug: roomSlug ?? state.selectedRoomSlug,
      };
    });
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
  toggleCompareRoom: (roomId) =>
    set((state) => {
      const exists = state.compareRoomIds.includes(roomId);
      if (exists) {
        return {
          compareRoomIds: state.compareRoomIds.filter((id) => id !== roomId),
        };
      }
      if (state.compareRoomIds.length >= 4) {
        return {
          compareRoomIds: [...state.compareRoomIds.slice(1), roomId],
        };
      }
      return {
        compareRoomIds: [...state.compareRoomIds, roomId],
      };
    }),
  setCompareRoomIds: (compareRoomIds) =>
    set({ compareRoomIds: Array.from(new Set(compareRoomIds)).slice(0, 4) }),
  setCompareModalOpen: (compareModalOpen) => set({ compareModalOpen }),
  setCookieDrawerOpen: (cookieDrawerOpen) => set({ cookieDrawerOpen }),
  saveCookiePreferences: (prefs) => {
    const nextPrefs: CookiePreferences = {
      essential: true,
      preferences: prefs.preferences,
      analytics: prefs.analytics,
      mapsEnhancements: prefs.mapsEnhancements,
      updatedAt: new Date().toISOString(),
    };
    persistCookieState(nextPrefs);
    set({
      cookieConsentSaved: true,
      cookiePreferences: nextPrefs,
      cookieDrawerOpen: false,
    });
  },
  acceptAllCookies: () => {
    const nextPrefs: CookiePreferences = {
      essential: true,
      preferences: true,
      analytics: true,
      mapsEnhancements: true,
      updatedAt: new Date().toISOString(),
    };
    persistCookieState(nextPrefs);
    set({
      cookieConsentSaved: true,
      cookiePreferences: nextPrefs,
      cookieDrawerOpen: false,
    });
  },
  rejectOptionalCookies: () => {
    const nextPrefs: CookiePreferences = {
      essential: true,
      preferences: false,
      analytics: false,
      mapsEnhancements: false,
      updatedAt: new Date().toISOString(),
    };
    persistCookieState(nextPrefs);
    set({
      cookieConsentSaved: true,
      cookiePreferences: nextPrefs,
      cookieDrawerOpen: false,
    });
  },
}));

if (typeof window !== 'undefined') {
  window.addEventListener('popstate', () => {
    const parsed = parseRouteFromHash();
    useAppStore.setState((state) => ({
      route: parsed.route,
      selectedRoomSlug: parsed.roomSlug ?? state.selectedRoomSlug,
    }));
  });
}
