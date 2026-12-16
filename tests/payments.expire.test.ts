import { describe, expect, test } from 'bun:test';
import { MemoryPaymentStore, type BookingRecord } from '../server/payments/store.ts';
import { cronAuthState, expireAbandonedCheckouts } from '../server/payments/expire.ts';

const HOUR = 3_600_000;
const NOW = Date.parse('2026-12-16T09:00:00.000Z');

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
  for (const record of records) {
    store.bookings.set(record.id, record);
    store.releasedNightsByBooking.set(record.id, 2);
  }
  return { store };
}

describe('expireAbandonedCheckouts', () => {
  test('expires an abandoned checkout and reports its atomically released nights', async () => {
    const { store } = setup([booking('bkg_stale')]);
    const result = await expireAbandonedCheckouts({ store, now: NOW });
    expect(result.expired.map((entry) => entry.bookingId)).toEqual(['bkg_stale']);
    expect(result.released).toBe(2);
    expect(store.bookings.get('bkg_stale')?.paymentStatus).toBe('failed');
    expect(store.bookings.get('bkg_stale')?.status).toBe('cancelled');
    expect(store.log).toContain('failed bkg_stale checkout_abandoned');
  });

  test('leaves a guest who is still on the payment page alone', async () => {
    const { store } = setup([
      booking('bkg_fresh', { updatedAtIso: new Date(NOW - 0.5 * HOUR).toISOString() }),
    ]);
    const result = await expireAbandonedCheckouts({ store, now: NOW });
    expect(result.expired).toEqual([]);
    expect(result.released).toBe(0);
    expect(store.bookings.get('bkg_fresh')?.paymentStatus).toBe('awaiting_payment');
  });

  test('never touches a booking that was paid', async () => {
    const { store } = setup([
      booking('bkg_paid', { paymentStatus: 'paid', status: 'confirmed' }),
    ]);
    const result = await expireAbandonedCheckouts({ store, now: NOW });
    expect(result.expired).toEqual([]);
    expect(store.bookings.get('bkg_paid')?.paymentStatus).toBe('paid');
  });

  test('skips a booking with no timestamp instead of guessing it is stale', async () => {
    const { store } = setup([booking('bkg_undated', { updatedAtIso: undefined })]);
    const result = await expireAbandonedCheckouts({ store, now: NOW });
    expect(result.examined).toBe(1);
    expect(result.expired).toEqual([]);
  });

  test('honours the grace window it is given', async () => {
    const { store } = setup([
      booking('bkg_two_hours', { updatedAtIso: new Date(NOW - 2 * HOUR).toISOString() }),
    ]);
    const withDefault = await expireAbandonedCheckouts({ store, now: NOW });
    expect(withDefault.expired).toEqual([]);
    const withTighterWindow = await expireAbandonedCheckouts({
      store, now: NOW, maxAgeHours: 1,
    });
    expect(withTighterWindow.expired.map((entry) => entry.bookingId)).toEqual(['bkg_two_hours']);
  });

  test('reports how stale each expired booking was', async () => {
    const { store } = setup([booking('bkg_old')]);
    const result = await expireAbandonedCheckouts({ store, now: NOW });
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
  test('refuses to run when no secret is configured', () => {
    expect(cronAuthState({ authorization: 'Bearer anything' }, undefined)).toBe('not_configured');
    expect(cronAuthState({ authorization: 'Bearer anything' }, '   ')).toBe('not_configured');
  });
});
