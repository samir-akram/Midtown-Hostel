import type { BookingDraft, BookingStore } from './store.ts';

/**
 * Guest booking, server-side.
 *
 * The price is computed here from the room document and the site's seasonal multiplier,
 * never taken from the request: a client that can name its own total can book a suite for
 * a pound. The nights are claimed in the same transaction that writes the booking, so two
 * guests racing the same dates cannot both win.
 */

export const EXTRAS_USD: Record<string, number> = {
  airport_pickup: 22,
  pyramids_tour: 55,
  late_checkout: 15,
  nile_felucca: 25,
};

export interface GuestBookingInput {
  roomId: string;
  checkIn: string;
  checkOut: string;
  guestName: string;
  guestEmail: string;
  guestPhone: string;
  nationality?: string;
  notes?: string;
  guestsCount?: number;
  extras?: string[];
}

export interface BookingResult {
  status: number;
  body: Record<string, unknown>;
}

const DAY_MS = 86_400_000;

export function isValidCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export function nightsBetween(checkIn: string, checkOut: string): number {
  if (!isValidCalendarDate(checkIn) || !isValidCalendarDate(checkOut)) return 0;
  const start = Date.parse(`${checkIn}T00:00:00Z`);
  const end = Date.parse(`${checkOut}T00:00:00Z`);
  return Math.round((end - start) / DAY_MS);
}

export function nightDates(checkIn: string, nights: number): string[] {
  const start = Date.parse(`${checkIn}T00:00:00Z`);
  return Array.from({ length: nights }, (_, index) =>
    new Date(start + index * DAY_MS).toISOString().slice(0, 10)
  );
}

export function slotId(roomId: string, date: string): string {
  return `${roomId}_${date}`;
}

export function priceStay(input: {
  basePriceUsd: number;
  seasonalMultiplier: number;
  nights: number;
  extras: string[];
}): { nightlyUsd: number; roomTotalUsd: number; extrasTotalUsd: number; totalUsd: number } {
  const multiplier = input.seasonalMultiplier > 0 ? input.seasonalMultiplier : 1;
  const nightlyUsd = Math.round(input.basePriceUsd * multiplier * 100) / 100;
  const roomTotalUsd = Math.round(nightlyUsd * input.nights * 100) / 100;
  const extrasTotalUsd = input.extras.reduce((sum, key) => sum + (EXTRAS_USD[key] ?? 0), 0);
  return {
    nightlyUsd,
    roomTotalUsd,
    extrasTotalUsd,
    totalUsd: Math.max(1, Math.round(roomTotalUsd + extrasTotalUsd)),
  };
}

function newId(prefix: string): string {
  const alphabet = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let out = '';
  for (let i = 0; i < 20; i += 1) out += alphabet[Math.floor(Math.random() * alphabet.length)];
  return `${prefix}_${out}`;
}

export async function createGuestBooking(
  store: BookingStore,
  input: GuestBookingInput,
  now: Date = new Date()
): Promise<BookingResult> {
  const nights = nightsBetween(input.checkIn, input.checkOut);
  if (nights < 1) {
    return { status: 400, body: { error: 'invalid_stay', message: 'Check-out must be after check-in' } };
  }
  if (nights > 90) {
    return { status: 400, body: { error: 'invalid_stay', message: 'Stays longer than 90 nights are not bookable online' } };
  }
  if (Date.parse(`${input.checkIn}T00:00:00Z`) < Date.parse(`${now.toISOString().slice(0, 10)}T00:00:00Z`)) {
    return { status: 400, body: { error: 'invalid_stay', message: 'Check-in cannot be in the past' } };
  }

  const room = await store.getRoom(input.roomId);
  if (!room) {
    return { status: 404, body: { error: 'unknown_room' } };
  }

  if (!['available', 'occupied'].includes(room.status) || room.maxGuests < 1) {
    return { status: 409, body: { error: 'room_unavailable' } };
  }

  const guestsCount = input.guestsCount ?? 1;
  if (!Number.isInteger(guestsCount) || guestsCount < 1 || guestsCount > room.maxGuests) {
    return {
      status: 400,
      body: { error: 'invalid_guest_count', maxGuests: room.maxGuests },
    };
  }

  const requestedExtras = input.extras ?? [];
  if (
    requestedExtras.length > 10 ||
    new Set(requestedExtras).size !== requestedExtras.length ||
    requestedExtras.some((key) => !Object.prototype.hasOwnProperty.call(EXTRAS_USD, key))
  ) {
    return { status: 400, body: { error: 'invalid_extras' } };
  }

  const settings = await store.getChargeSettings();
  const extras = requestedExtras;
  const price = priceStay({
    basePriceUsd: room.basePriceUsd,
    seasonalMultiplier: settings.seasonalMultiplier,
    nights,
    extras,
  });

  const dates = nightDates(input.checkIn, nights);
  const slots = dates.map((date) => slotId(room.id, date));

  const draft: BookingDraft = {
    id: newId('bkg'),
    bookingRef: `NM-${now.getUTCFullYear()}${String(now.getUTCMonth() + 1).padStart(2, '0')}-${Math.random()
      .toString(36)
      .slice(2, 6)
      .toUpperCase()}`,
    roomId: room.id,
    roomSlug: room.slug,
    roomName: room.nameEn,
    guestName: input.guestName.trim().slice(0, 120),
    guestEmail: input.guestEmail.trim().slice(0, 180),
    guestPhone: input.guestPhone.trim().slice(0, 40),
    checkIn: input.checkIn,
    checkOut: input.checkOut,
    nights,
    guestsCount,
    extras,
    totalUsd: price.totalUsd,
    nightSlotIds: slots,
  };
  if (input.nationality?.trim()) draft.nationality = input.nationality.trim().slice(0, 80);
  if (input.notes?.trim()) draft.notes = input.notes.trim().slice(0, 1000);

  const created = await store.createBookingAtomic(draft);
  if (!created) {
    return {
      status: 409,
      body: {
        error: 'dates_unavailable',
        message: 'Those nights were taken while you were booking. Please pick different dates.',
      },
    };
  }

  return {
    status: 201,
    body: {
      bookingId: created.bookingId,
      bookingRef: created.bookingRef,
      nights,
      totalUsd: draft.totalUsd,
      checkIn: draft.checkIn,
      checkOut: draft.checkOut,
    },
  };
}

/** A guest looks up their own booking without an account. */
export async function lookupGuestBooking(
  store: BookingStore,
  input: { bookingRef: string; email: string }
): Promise<BookingResult> {
  const ref = input.bookingRef.trim().toUpperCase();
  const email = input.email.trim().toLowerCase();
  if (!ref || !email) {
    return { status: 400, body: { error: 'invalid_request' } };
  }
  const booking = await store.findBookingForGuest({ bookingRef: ref, email });
  if (!booking) {
    // Same answer whether the reference is wrong or the email does not match it.
    return { status: 404, body: { error: 'not_found' } };
  }
  return { status: 200, body: { ...booking } };
}

export async function blockRoomNights(
  store: BookingStore,
  input: { roomId: string; from: string; to: string; reason?: string }
): Promise<BookingResult> {
  const nights = nightsBetween(input.from, input.to);
  if (nights < 1 || nights > 120) {
    return { status: 400, body: { error: 'invalid_range', message: 'Choose a range of 1 to 120 nights' } };
  }
  const room = await store.getRoom(input.roomId);
  if (!room) return { status: 404, body: { error: 'unknown_room' } };

  const dates = nightDates(input.from, nights);
  const result = await store.blockNights({
    roomId: room.id,
    dates,
    reason: (input.reason ?? 'maintenance').slice(0, 120),
  });
  return {
    status: result.conflicts.length ? 409 : 201,
    body: { blocked: result.blocked, conflicts: result.conflicts },
  };
}

export async function releaseRoomNights(
  store: BookingStore,
  input: { roomId: string; from: string; to: string }
): Promise<BookingResult> {
  const nights = nightsBetween(input.from, input.to);
  if (nights < 1 || nights > 120) {
    return { status: 400, body: { error: 'invalid_range' } };
  }
  const dates = nightDates(input.from, nights);
  const result = await store.releaseBlock({ roomId: input.roomId, dates });
  return { status: 200, body: { released: result.released } };
}

export async function cancelBooking(
  store: BookingStore,
  bookingId: string
): Promise<BookingResult> {
  const result = await store.releaseNights(bookingId);
  if (!result) return { status: 404, body: { error: 'unknown_booking' } };
  if (result.status === 'paid_requires_refund') return { status: 409, body: { error: 'refund_required_before_cancellation' } };
  return { status: 200, body: { bookingId, status: result.status, nightsReleased: result.released } };
}
