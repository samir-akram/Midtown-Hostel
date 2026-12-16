import { describe, expect, it } from 'bun:test';
import { createGuestBooking, isValidCalendarDate, nightsBetween } from '../server/bookings/service.ts';
import type { BookingDraft, BookingStore, ChargeSettings, RoomRate } from '../server/bookings/store.ts';

class StubBookingStore implements BookingStore {
  room: RoomRate | null = {
    id: 'room-1', slug: 'room-one', nameEn: 'Room One', basePriceUsd: 50, maxGuests: 2, status: 'available',
  };
  async getRoom() { return this.room; }
  async getChargeSettings(): Promise<ChargeSettings> { return { seasonalMultiplier: 1, egpPerUsd: 50 }; }
  async nightsAreFree() { return true; }
  async createBookingAtomic(draft: BookingDraft) { return { bookingId: draft.id, bookingRef: draft.bookingRef }; }
  async findBookingForGuest() { return null; }
  async blockNights() { return { blocked: 0, conflicts: [] }; }
  async releaseBlock() { return { released: 0 }; }
  async releaseNights() { return null; }
  async getBooking() { return null; }
}

describe('trusted booking validation', () => {
  it('rejects impossible calendar dates', () => {
    expect(isValidCalendarDate('2026-02-30')).toBe(false);
    expect(isValidCalendarDate('2028-02-29')).toBe(true);
    expect(nightsBetween('2026-02-30', '2026-03-02')).toBe(0);
  });

  it('rejects guests above canonical room capacity', async () => {
    const result = await createGuestBooking(new StubBookingStore(), {
      roomId: 'room-1', checkIn: '2027-01-10', checkOut: '2027-01-12',
      guestName: 'Guest Name', guestEmail: 'guest@example.com', guestPhone: '+201000000000', guestsCount: 3,
    }, new Date('2026-12-01T00:00:00Z'));
    expect(result.status).toBe(400);
    expect(result.body.error).toBe('invalid_guest_count');
  });

  it('fails closed for maintenance rooms', async () => {
    const store = new StubBookingStore();
    store.room = { ...store.room!, status: 'maintenance' };
    const result = await createGuestBooking(store, {
      roomId: 'room-1', checkIn: '2027-01-10', checkOut: '2027-01-12',
      guestName: 'Guest Name', guestEmail: 'guest@example.com', guestPhone: '+201000000000',
    }, new Date('2026-12-01T00:00:00Z'));
    expect(result.status).toBe(409);
    expect(result.body.error).toBe('room_unavailable');
  });

  it('rejects unknown and duplicated extras', async () => {
    const store = new StubBookingStore();
    const input = {
      roomId: 'room-1', checkIn: '2027-01-10', checkOut: '2027-01-12',
      guestName: 'Guest Name', guestEmail: 'guest@example.com', guestPhone: '+201000000000',
    };
    const unknown = await createGuestBooking(store, { ...input, extras: ['unknown'] }, new Date('2026-12-01T00:00:00Z'));
    const duplicate = await createGuestBooking(store, { ...input, extras: ['airport_pickup', 'airport_pickup'] }, new Date('2026-12-01T00:00:00Z'));
    expect(unknown.body.error).toBe('invalid_extras');
    expect(duplicate.body.error).toBe('invalid_extras');
  });
});
