import { describe, expect, test } from 'bun:test';
import { MemoryPaymentStore } from '../server/payments/store.ts';
import type { BookingRecord } from '../server/payments/store.ts';
import type { BookingDraft, BookingStore } from '../server/bookings/store.ts';
import { cronAuthState, expireAbandonedCheckouts } from '../server/payments/expire.ts';

/**
 * Abandoned checkouts.
 *
 * XPay offers no session-expired event, so these tests stand in for the signal we never
 * get: a booking that is still waiting for payment after the grace window has to give its
 * nights back on its own.
 */

const HOUR = 3_600_000;
const NOW = Date.parse('2026-12-16T09:00:00.000Z');

class MemoryBookings implements BookingStore {
  slots = new Map<string, string>();
  released: string[] = [];

  async getRoom() {
    return null;
  }
  async getChargeSettings() {
    return { seasonalMultiplier: 1, egpPerUsd: 50 };
  }
  async nightsAreFree(_roomId: string, slotIds: string[]) {
    return slotIds.every((id) => !this.slots.has(id));
  }
  async createBookingAtomic(_draft: BookingDraft) {
    return null;
  }
  async blockNights() {
    return { blocked: 0, conflicts: [] as string[] };
  }
  async releaseBlock() {
    return { released: 0 };
  }
  async releaseNights(bookingId: string) {
    let released = 0;
    for (const [slot, holder] of [...this.slots]) {
      if (holder === bookingId) {
        this.slots.delete(slot);
        released += 1;
      }
    }
    this.released.push(bookingId);
    return { released, status: 'cancelled' };
  }
  async getBooking() {
    return null;
  }
  async findBookingForGuest() {
    return null;
  }
}

function booking(id: string, overrides: Partial<BookingRecord> = {}): BookingRecord {
  return {
    id,
    bookingRef: `NM-${id}`,
    userId: '',
    totalUsd: 108,
    status: 'pending',
    paymentStatus: 'awaiting_payment',
    paymentSessionId: `cs_${id}`,
    paymentProvider: 'xpay',
    updatedAtIso: new Date(NOW - 5 * HOUR).toISOString(),
    ...overrides,
  };
}

function setup(records: BookingRecord[]) {
  const store = new MemoryPaymentStore();
  const bookings = new MemoryBookings();
  for (const record of records) {
    store.bookings.set(record.id, record);
    for (const date of ['2026-12-20', '2026-12-21']) {
      bookings.slots.set(`${record.id}_${date}`, record.id);
    }
  }
  return { store, bookings };
}

describe('expireAbandonedCheckouts', () => {
  test('expires a checkout abandoned past the grace window and puts its nights back', async () => {
    const { store, bookings } = setup([booking('bkg_stale')]);

    const result = await expireAbandonedCheckouts({ store, bookings, now: NOW });

    expect(result.expired.map((entry) => entry.bookingId)).toEqual(['bkg_stale']);
    expect(result.released).toBe(2);
    expect(bookings.slots.size).toBe(0);
    expect(store.bookings.get('bkg_stale')?.paymentStatus).toBe('failed');
    expect(store.log).toContain('failed bkg_stale checkout_abandoned');
  });

  test('leaves a guest who is still on the payment page alone', async () => {
    const { store, bookings } = setup([
      booking('bkg_fresh', { updatedAtIso: new Date(NOW - 0.5 * HOUR).toISOString() }),
    ]);

    const result = await expireAbandonedCheckouts({ store, bookings, now: NOW });

    expect(result.expired).toEqual([]);
    expect(result.released).toBe(0);
    expect(bookings.slots.size).toBe(2);
    expect(store.bookings.get('bkg_fresh')?.paymentStatus).toBe('awaiting_payment');
  });

  test('never touches a booking that was paid', async () => {
    const { store, bookings } = setup([
      booking('bkg_paid', { paymentStatus: 'paid', status: 'confirmed' }),
    ]);

    const result = await expireAbandonedCheckouts({ store, bookings, now: NOW });

    expect(result.expired).toEqual([]);
    expect(bookings.slots.size).toBe(2);
    expect(store.bookings.get('bkg_paid')?.paymentStatus).toBe('paid');
  });

  test('skips a booking with no timestamp instead of guessing it is stale', async () => {
    const { store, bookings } = setup([booking('bkg_undated', { updatedAtIso: undefined })]);

    const result = await expireAbandonedCheckouts({ store, bookings, now: NOW });

    expect(result.examined).toBe(1);
    expect(result.expired).toEqual([]);
    expect(bookings.slots.size).toBe(2);
  });

  test('honours the grace window it is given', async () => {
    const { store, bookings } = setup([
      booking('bkg_two_hours', { updatedAtIso: new Date(NOW - 2 * HOUR).toISOString() }),
    ]);

    const withDefault = await expireAbandonedCheckouts({ store, bookings, now: NOW });
    expect(withDefault.expired).toEqual([]);

    const withTighterWindow = await expireAbandonedCheckouts({
      store,
      bookings,
      now: NOW,
      maxAgeHours: 1,
    });
    expect(withTighterWindow.expired.map((entry) => entry.bookingId)).toEqual(['bkg_two_hours']);
    expect(bookings.slots.size).toBe(0);
  });

  test('reports how stale each expired booking was', async () => {
    const { store, bookings } = setup([booking('bkg_old')]);

    const result = await expireAbandonedCheckouts({ store, bookings, now: NOW });

    expect(result.expired[0].ageHours).toBe(5);
  });
});

describe('cronAuthState', () => {
  test('accepts the bearer header Vercel sends', () => {
    expect(cronAuthState({ authorization: 'Bearer s3cret' }, 's3cret')).toBe('ok');
  });

  test('accepts an explicit header for a manual run', () => {
    expect(cronAuthState({ 'x-cron-secret': 's3cret' }, 's3cret')).toBe('ok');
  });

  test('refuses a missing or wrong secret', () => {
    expect(cronAuthState({}, 's3cret')).toBe('unauthorized');
    expect(cronAuthState({ authorization: 'Bearer nope' }, 's3cret')).toBe('unauthorized');
    expect(cronAuthState({ authorization: 'Bearer ' }, 's3cret')).toBe('unauthorized');
  });

  test('refuses to run at all when no secret is configured', () => {
    expect(cronAuthState({ authorization: 'Bearer anything' }, undefined)).toBe('not_configured');
    expect(cronAuthState({ authorization: 'Bearer anything' }, '   ')).toBe('not_configured');
  });
});
