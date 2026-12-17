import { z } from 'zod';

export type Locale = 'en' | 'ar';
export type Currency = 'USD' | 'EGP';
export type ThemeMode = 'light' | 'dark' | 'system';

export type RoomCategory = 'single' | 'double' | 'twin' | 'triple' | 'quadruple';
export type RoomStatus = 'available' | 'occupied' | 'maintenance' | 'cleaning';
export type ViewType = 'city' | 'balcony' | 'courtyard';

export type BookingStatus = 'pending' | 'confirmed' | 'checked_in' | 'checked_out' | 'cancelled';
export type PaymentStatus = 'pay_at_property' | 'authorized' | 'paid' | 'refunded';

export type StaffRole = 'owner' | 'manager' | 'frontdesk' | 'housekeeping';
export type ReviewStatus = 'pending' | 'approved' | 'rejected';

export interface Room {
  id: string;
  slug: string;
  nameEn: string;
  nameAr: string;
  category: RoomCategory;
  roomNumber: string;
  floor: number;
  status: RoomStatus;
  basePriceUsd: number;
  basePriceEgp: number;
  maxGuests: number;
  sizeSqm: number;
  bedConfigEn: string;
  bedConfigAr: string;
  viewType: ViewType;
  hasFireplace: boolean;
  hasBalcony: boolean;
  descriptionEn: string;
  descriptionAr: string;
  amenities: string[];
  images: string[];
  featured: boolean;
  updatedAt?: unknown;
}

export interface AvailabilitySlot {
  id: string;
  roomId: string;
  /** Per-night public occupancy projection. */
  date?: string;
  /** Legacy range fields retained during the data migration. */
  checkIn?: string;
  checkOut?: string;
  status: 'held' | 'pending' | 'confirmed' | 'checked_in' | 'blocked';
  createdAt?: unknown;
}

export interface Booking {
  id: string;
  bookingRef: string;
  userId: string;
  roomId: string;
  roomSlug: string;
  roomName: string;
  guestName: string;
  guestEmail: string;
  guestPhone: string;
  nationality?: string;
  checkIn: string;
  checkOut: string;
  nights: number;
  guestsCount: number;
  extras: string[];
  totalUsd: number;
  status: BookingStatus;
  paymentStatus: PaymentStatus;
  assignedRoomNumber?: string;
  notes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface GuestProfile {
  uid: string;
  fullName: string;
  email: string;
  phone: string;
  nationality?: string;
  vipTier: 'standard' | 'returning' | 'vip';
  totalStays: number;
  totalSpentUsd: number;
  notes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Review {
  id: string;
  userId: string;
  guestName: string;
  originCountry: string;
  roomType: string;
  rating: number;
  title: string;
  comment: string;
  stayDate: string;
  status: ReviewStatus;
  managerReply?: string;
  createdAt?: unknown;
}

export interface StaffAdmin {
  uid: string;
  email: string;
  name: string;
  role: StaffRole;
  active: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SiteContent {
  id: string;
  hotelName: string;
  addressEn: string;
  addressAr: string;
  phonePrimary: string;
  phoneSecondary: string;
  whatsappNumber: string;
  checkInTime: string;
  checkOutTime: string;
  heroTitleEn: string;
  heroTitleAr: string;
  heroSubtitleEn: string;
  heroSubtitleAr: string;
  seasonalMultiplier: number;
  egpPerUsd: number;
  updatedAt?: unknown;
}

export interface BookingExtraOption {
  id: string;
  nameEn: string;
  nameAr: string;
  descriptionEn: string;
  descriptionAr: string;
  priceUsd: number;
  perNight: boolean;
}

// Zod validation schemas aligned with firebase-blueprint.json boundaries
export const bookingFormSchema = z.object({
  guestName: z.string().trim().min(2, 'Please enter your full name').max(120),
  guestEmail: z.string().trim().email('Please enter a valid email address').max(180),
  guestPhone: z.string().trim().min(6, 'Please enter a reachable phone or WhatsApp number').max(40),
  nationality: z.string().trim().max(80),
  notes: z.string().trim().max(1000),
});

export type BookingFormValues = z.infer<typeof bookingFormSchema>;

export const reviewFormSchema = z.object({
  guestName: z.string().trim().min(2, 'Name is required').max(100),
  originCountry: z.string().trim().min(2, 'Country is required').max(80),
  roomType: z.string().trim().min(2).max(100),
  rating: z.number().min(1).max(5),
  title: z.string().trim().min(2, 'Headline is required').max(160),
  comment: z.string().trim().min(5, 'Please share a few details about your stay').max(1200),
});

export type ReviewFormValues = z.infer<typeof reviewFormSchema>;

export const contactFormSchema = z.object({
  name: z.string().trim().min(2, 'Name is required').max(120),
  email: z.string().trim().email('Valid email is required').max(180),
  phone: z.string().trim().max(40),
  subject: z.string().trim().min(2, 'Subject is required').max(140),
  message: z.string().trim().min(5, 'Please write your message').max(1500),
});

export type ContactFormValues = z.infer<typeof contactFormSchema>;
