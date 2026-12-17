import { describe, expect, test } from 'bun:test';
import { blockRoomNights, cancelBooking, createGuestBooking, lookupGuestBooking, nightsBetween, priceStay, releaseRoomNights } from '../server/bookings/service.ts';
import type { BookingDraft, BookingStore, ChargeSettings, RoomRate } from '../server/bookings/store.ts';

/**
 * The guest booking path, exercised against an in-memory store that models the two things
 * that actually decide money and availability: the price computed from the room document,
 * and the night slots claimed in one transaction.
 */

class MemoryStore implements BookingStore {
  rooms: Record<string, RoomRate> = {
    'room-twin-balcony': { id: 'room-twin-balcony', slug: 'twin-balcony', nameEn: 'Twin Room with Balcony', basePriceUsd: 54, maxGuests: 2, status: 'available' },
  };
  settings: ChargeSettings = { seasonalMultiplier: 1, egpPerUsd: 50 };
  slots = new Map<string, string>();
  bookings = new Map<string, BookingDraft & { status: string }>();

  async getRoom(roomId: string) {
    return this.rooms[roomId] ?? null;
  }
  async getChargeSettings() {
    return this.settings;
  }
  async nightsAreFree(_roomId: string, slotIds: string[]) {
    return slotIds.every((id) => !this.slots.has(id));
  }
  async createBookingAtomic(draft: BookingDraft) {
    if (draft.nightSlotIds.some((id) => this.slots.has(id))) return null;
    draft.nightSlotIds.forEach((id) => this.slots.set(id, draft.id));
    this.bookings.set(draft.id, { ...draft, status: 'pending' });
    return { bookingId: draft.id, bookingRef: draft.bookingRef };
  }
  async blockNights(input: { roomId: string; dates: string[]; reason: string }) {
    let blocked = 0;
    const conflicts: string[] = [];
    for (const date of input.dates) {
      const id = `${input.roomId}_${date}`;
      if (this.slots.has(id)) {
        conflicts.push(date);
        continue;
      }
      this.slots.set(id, 'block');
      blocked += 1;
    }
    return { blocked, conflicts };
  }
  async releaseBlock(input: { roomId: string; dates: string[] }) {
    let released = 0;
    for (const date of input.dates) {
      const id = `${input.roomId}_${date}`;
      if (this.slots.get(id) === 'block') {
        this.slots.delete(id);
        released += 1;
      }
    }
    return { released };
  }
  async releaseNights(bookingId: string) {
    const booking = this.bookings.get(bookingId);
    if (!booking) return null;
    let released = 0;
    booking.nightSlotIds.forEach((id) => {
      if (this.slots.get(id) === bookingId) {
        this.slots.delete(id);
        released += 1;
      }
    });
    booking.status = 'cancelled';
    return { released, status: 'cancelled' };
  }
  async findBookingForGuest(input: { bookingRef: string; email: string }) {
    for (const [id, booking] of this.bookings) {
      if (
        booking.bookingRef.toUpperCase() === input.bookingRef.toUpperCase() &&
        booking.guestEmail.toLowerCase() === input.email.toLowerCase()
      ) {
        return {
          bookingId: id,
          bookingRef: booking.bookingRef,
          roomName: booking.roomName,
          checkIn: booking.checkIn,
          checkOut: booking.checkOut,
          nights: booking.nights,
          totalUsd: booking.totalUsd,
          status: booking.status,
          paymentStatus: 'unpaid',
        };
      }
    }
    return null;
  }
  async getBooking(bookingId: string) {
    const booking = this.bookings.get(bookingId);
    return booking ? { id: bookingId, userId: null, status: booking.status } : null;
  }
}

const stay = {
  roomId: 'room-twin-balcony',
  checkIn: '2027-03-10',
  checkOut: '2027-03-13',
  guestName: 'Nadia Mansour',
  guestEmail: 'nadia@example.com',
  guestPhone: '+20 100 000 0000',
};

const NOW = new Date('2027-01-05T09:00:00Z');

describe('guest booking without an account', () => {
  test('creates a booking and returns a reference', async () => {
    const store = new MemoryStore();
    const result = await createGuestBooking(store, stay, NOW);
    expect(result.status).toBe(201);
    expect(String(result.body.bookingRef)).toMatch(/^NM-\d{6}-[A-Z0-9]{4}$/);
    expect(result.body.nights).toBe(3);
    expect(store.bookings.size).toBe(1);
  });

  test('prices from the room document, not from anything the caller sent', async () => {
    const store = new MemoryStore();
    store.settings = { seasonalMultiplier: 1.5, egpPerUsd: 50 };
    const result = await createGuestBooking(
      store,
      { ...stay, extras: ['airport_pickup'], totalUsd: 1 } as typeof stay,
      NOW
    );
    expect(result.status).toBe(201);
    // 54 * 1.5 = 81 a night, 3 nights = 243, plus a 22 airport pickup.
    expect(result.body.totalUsd).toBe(265);
  });

  test('claims one night slot per night', async () => {
    const store = new MemoryStore();
    await createGuestBooking(store, stay, NOW);
    expect([...store.slots.keys()].sort()).toEqual([
      'room-twin-balcony_2027-03-10',
      'room-twin-balcony_2027-03-11',
      'room-twin-balcony_2027-03-12',
    ]);
  });

  test('a second booking for the same nights is refused with 409', async () => {
    const store = new MemoryStore();
    await createGuestBooking(store, stay, NOW);
    const second = await createGuestBooking(store, { ...stay, guestEmail: 'other@example.com' }, NOW);
    expect(second.status).toBe(409);
    expect(second.body.error).toBe('dates_unavailable');
    expect(store.bookings.size).toBe(1);
  });

  test('back-to-back nights that do not overlap still book', async () => {
    const store = new MemoryStore();
    await createGuestBooking(store, stay, NOW);
    const next = await createGuestBooking(
      store,
      { ...stay, checkIn: '2027-03-13', checkOut: '2027-03-15' },
      NOW
    );
    expect(next.status).toBe(201);
  });

  test('cancelling releases the nights for the next guest', async () => {
    const store = new MemoryStore();
    const first = await createGuestBooking(store, stay, NOW);
    const cancel = await cancelBooking(store, String(first.body.bookingId));
    expect(cancel.status).toBe(200);
    expect(cancel.body.nightsReleased).toBe(3);
    expect(store.slots.size).toBe(0);
    const second = await createGuestBooking(store, { ...stay, guestEmail: 'other@example.com' }, NOW);
    expect(second.status).toBe(201);
  });

  test('cancelling an unknown booking is a 404, not a silent success', async () => {
    const store = new MemoryStore();
    const result = await cancelBooking(store, 'bkg_missing');
    expect(result.status).toBe(404);
  });
});

describe('a guest finds their booking again', () => {
  test('the reference plus the email returns the booking', async () => {
    const store = new MemoryStore();
    const created = await createGuestBooking(store, stay, NOW);
    const found = await lookupGuestBooking(store, {
      bookingRef: String(created.body.bookingRef).toLowerCase(),
      email: 'Nadia@Example.com',
    });
    expect(found.status).toBe(200);
    expect(found.body.bookingId).toBe(created.body.bookingId);
    expect(found.body.totalUsd).toBe(162);
  });

  test('the right reference with a different email finds nothing', async () => {
    const store = new MemoryStore();
    const created = await createGuestBooking(store, stay, NOW);
    const found = await lookupGuestBooking(store, {
      bookingRef: String(created.body.bookingRef),
      email: 'someone-else@example.com',
    });
    expect(found.status).toBe(404);
    expect(found.body).toEqual({ error: 'not_found' });
  });

  test('an unknown reference is the same 404, so references cannot be probed', async () => {
    const store = new MemoryStore();
    const found = await lookupGuestBooking(store, { bookingRef: 'NM-202612-ZZZZ', email: 'a@b.com' });
    expect(found.status).toBe(404);
  });
});

describe('blocking nights for maintenance', () => {
  test('a block stops a guest booking those nights', async () => {
    const store = new MemoryStore();
    const block = await blockRoomNights(store, { roomId: 'room-twin-balcony', from: '2027-06-01', to: '2027-06-04', reason: 'paint' });
    expect(block.status).toBe(201);
    expect(block.body.blocked).toBe(3);
    const attempt = await createGuestBooking(
      store,
      { ...stay, checkIn: '2027-06-02', checkOut: '2027-06-03' },
      NOW
    );
    expect(attempt.status).toBe(409);
  });

  test('a block over booked nights reports the conflict instead of half-succeeding', async () => {
    const store = new MemoryStore();
    await createGuestBooking(store, stay, NOW);
    const block = await blockRoomNights(store, { roomId: 'room-twin-balcony', from: '2027-03-11', to: '2027-03-14' });
    expect(block.status).toBe(409);
    expect(block.body.conflicts).toEqual(['2027-03-11', '2027-03-12']);
  });

  test('releasing a block puts the nights back on sale', async () => {
    const store = new MemoryStore();
    await blockRoomNights(store, { roomId: 'room-twin-balcony', from: '2027-07-01', to: '2027-07-03' });
    const release = await releaseRoomNights(store, { roomId: 'room-twin-balcony', from: '2027-07-01', to: '2027-07-03' });
    expect(release.status).toBe(200);
    expect(release.body.released).toBe(2);
    const attempt = await createGuestBooking(
      store,
      { ...stay, checkIn: '2027-07-01', checkOut: '2027-07-03' },
      NOW
    );
    expect(attempt.status).toBe(201);
  });

  test('a block cannot be used to erase a paid guest stay', async () => {
    const store = new MemoryStore();
    await createGuestBooking(store, stay, NOW);
    const release = await releaseRoomNights(store, { roomId: 'room-twin-balcony', from: '2027-03-10', to: '2027-03-13' });
    expect(release.body.released).toBe(0);
  });
});

describe('stay validation', () => {
  test('refuses a check-out on or before check-in', async () => {
    const store = new MemoryStore();
    const same = await createGuestBooking(store, { ...stay, checkOut: stay.checkIn }, NOW);
    expect(same.status).toBe(400);
    expect(store.slots.size).toBe(0);
  });

  test('refuses a stay longer than 90 nights', async () => {
    const store = new MemoryStore();
    const long = await createGuestBooking(store, { ...stay, checkOut: '2027-09-01' }, NOW);
    expect(long.status).toBe(400);
  });

  test('refuses a check-in in the past', async () => {
    const store = new MemoryStore();
    const past = await createGuestBooking(
      store,
      { ...stay, checkIn: '2026-12-01', checkOut: '2026-12-03' },
      NOW
    );
    expect(past.status).toBe(400);
    expect(past.body.error).toBe('invalid_stay');
  });

  test('refuses an unknown room', async () => {
    const store = new MemoryStore();
    const result = await createGuestBooking(store, { ...stay, roomId: 'room-nope' }, NOW);
    expect(result.status).toBe(404);
  });

  test('counts nights across a DST change', () => {
    expect(nightsBetween('2027-04-28', '2027-04-30')).toBe(2);
    expect(nightsBetween('2027-10-28', '2027-10-30')).toBe(2);
  });

  test('a zero multiplier falls back to the base rate instead of selling a free night', () => {
    const price = priceStay({ basePriceUsd: 54, seasonalMultiplier: 0, nights: 2, extras: [] });
    expect(price.nightlyUsd).toBe(54);
    expect(price.totalUsd).toBe(108);
  });
});
