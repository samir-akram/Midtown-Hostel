import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { addDays, differenceInCalendarDays, format, parseISO } from 'date-fns';
import type { AvailabilitySlot, Currency, Locale } from '../domain/types.ts';

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

export function formatMoney(
  amountUsd: number,
  currency: Currency,
  egpPerUsd = 50,
  locale: Locale = 'en'
): string {
  const value = currency === 'EGP' ? Math.round(amountUsd * egpPerUsd) : Math.round(amountUsd);
  if (currency === 'EGP') {
    return locale === 'ar'
      ? `${value.toLocaleString('ar-EG')} ج.م`
      : `${value.toLocaleString('en-US')} EGP`;
  }
  return locale === 'ar'
    ? `$${value.toLocaleString('en-US')}`
    : `$${value.toLocaleString('en-US')}`;
}

export function calculateNights(checkIn: string, checkOut: string): number {
  try {
    const diff = differenceInCalendarDays(parseISO(checkOut), parseISO(checkIn));
    return diff > 0 ? diff : 0;
  } catch {
    return 0;
  }
}

export function getDefaultStayDates(): { checkIn: string; checkOut: string } {
  const today = new Date();
  return {
    checkIn: format(addDays(today, 2), 'yyyy-MM-dd'),
    checkOut: format(addDays(today, 5), 'yyyy-MM-dd'),
  };
}

export function datesOverlap(
  aStart: string,
  aEnd: string,
  bStart: string,
  bEnd: string
): boolean {
  return aStart < bEnd && bStart < aEnd;
}

export function isRoomAvailableForRange(
  roomId: string,
  checkIn: string,
  checkOut: string,
  slots: AvailabilitySlot[]
): boolean {
  if (!checkIn || !checkOut || checkIn >= checkOut) return false;
  return !slots.some(
    (slot) =>
      slot.roomId === roomId &&
      datesOverlap(checkIn, checkOut, slot.checkIn, slot.checkOut)
  );
}

export function generateSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  const ts = Date.now().toString(36);
  return `${prefix}_${ts}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

export function generateBookingRef(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = 'NMC-';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

export function sanitizeExternalUrl(url: string): string {
  try {
    const parsed = new URL(url);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return '#';
  } catch {
    return '#';
  }
}
