import { describe, expect, it } from 'bun:test';
import { MemoryPaymentStore } from '../server/payments/store.ts';

describe('payment settlement state guards', () => {
  it('does not resurrect a cancelled booking after a successful callback', async () => {
    const store = new MemoryPaymentStore();
    store.bookings.set('booking-1', {
      id: 'booking-1', bookingRef: 'NM-TEST', userId: '', totalUsd: 100,
      status: 'cancelled', paymentStatus: 'cancelled', paymentSessionId: 'session-1',
    });
    await expect(store.markPaid({
      bookingId: 'booking-1', provider: 'xpay', sessionId: 'session-1',
      eventId: 'event-1', amountMinorUnits: 500000, currency: 'EGP',
    })).rejects.toThrow('terminal_booking');
    expect(store.bookings.get('booking-1')?.status).toBe('cancelled');
    expect(store.bookings.get('booking-1')?.paymentStatus).toBe('cancelled');
  });

  it('rejects a callback for another checkout session', async () => {
    const store = new MemoryPaymentStore();
    store.bookings.set('booking-1', {
      id: 'booking-1', bookingRef: 'NM-TEST', userId: '', totalUsd: 100,
      status: 'pending', paymentStatus: 'awaiting_payment', paymentSessionId: 'session-1',
    });
    await expect(store.markPaid({
      bookingId: 'booking-1', provider: 'xpay', sessionId: 'session-2',
      eventId: 'event-2', amountMinorUnits: 500000, currency: 'EGP',
    })).rejects.toThrow('session_mismatch');
  });

  it('rejects duplicate provider event ids', async () => {
    const store = new MemoryPaymentStore();
    store.bookings.set('booking-1', {
      id: 'booking-1', bookingRef: 'NM-TEST', userId: '', totalUsd: 100,
      status: 'pending', paymentStatus: 'awaiting_payment', paymentSessionId: 'session-1',
    });
    const input = {
      bookingId: 'booking-1', provider: 'xpay', sessionId: 'session-1',
      eventId: 'event-3', amountMinorUnits: 500000, currency: 'EGP',
    };
    await store.markPaid(input);
    await expect(store.markPaid(input)).rejects.toThrow('duplicate_event');
  });
});
