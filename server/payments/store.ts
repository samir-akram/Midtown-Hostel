import type { PaymentEventType } from './provider.ts';

/**
 * Storage the payment flow needs, behind an interface so the same logic runs against
 * Firestore in production and an in-memory implementation in tests.
 *
 * Everything here is written with the Admin SDK, which bypasses Firestore rules. That is
 * the point: the paid state must be unreachable from the browser. The client-side rules
 * allow a guest to create a pending booking and cancel it, and nothing else.
 */

export interface BookingRecord {
  id: string;
  bookingRef: string;
  userId: string;
  totalUsd: number;
  status: string;
  paymentStatus: string;
  paymentSessionId?: string;
  paymentProvider?: string;
  updatedAtIso?: string;
}

export interface ChargeContext {
  chargeCurrency: string;
  egpPerUsd: number;
}

export interface PaymentStore {
  getBooking(bookingId: string): Promise<BookingRecord | null>;
  getBookingBySession(sessionId: string): Promise<BookingRecord | null>;
  getChargeContext(): Promise<ChargeContext>;
  attachSession(input: {
    bookingId: string;
    provider: string;
    sessionId: string;
  }): Promise<void>;
  markPaid(input: {
    bookingId: string;
    provider: string;
    sessionId: string;
    eventId: string;
    amountMinorUnits: number;
    currency: string;
  }): Promise<void>;
  markFailed(input: { bookingId: string; eventId: string; sessionId: string; reason: string }): Promise<number>;
  markAmountMismatch(input: {
    bookingId: string;
    eventId: string;
    sessionId: string;
    expectedMinorUnits: number;
    actualMinorUnits: number | null;
  }): Promise<void>;

  listAwaitingPayment(limit: number): Promise<BookingRecord[]>;
  claimEvent(input: { eventId: string; type: PaymentEventType; bookingId: string }): Promise<boolean>;
}

// ---------------------------------------------------------------------------
// In-memory implementation, used by the tests.
// ---------------------------------------------------------------------------

export class MemoryPaymentStore implements PaymentStore {
  bookings = new Map<string, BookingRecord>();
  events = new Map<string, { type: string; bookingId: string }>();
  chargeContext: ChargeContext = { chargeCurrency: 'EGP', egpPerUsd: 50 };
  log: string[] = [];
  releasedNightsByBooking = new Map<string, number>();

  async getBooking(bookingId: string): Promise<BookingRecord | null> {
    return this.bookings.get(bookingId) ?? null;
  }

  async getBookingBySession(sessionId: string): Promise<BookingRecord | null> {
    for (const booking of this.bookings.values()) {
      if (booking.paymentSessionId === sessionId) return booking;
    }
    return null;
  }

  async getChargeContext(): Promise<ChargeContext> {
    return this.chargeContext;
  }

  async attachSession(input: { bookingId: string; provider: string; sessionId: string }) {
    const booking = this.bookings.get(input.bookingId);
    if (!booking) throw new Error(`Unknown booking ${input.bookingId}`);
    // Only a pending booking can open a checkout. The status check below covers
    // cancelled and confirmed, which is why they are not listed again.
    if (
      !['pending', 'confirmed'].includes(booking.status) ||
      booking.paymentStatus === 'paid' ||
      booking.paymentStatus === 'cancelled'
    ) throw new Error('terminal_booking');
    if (booking.paymentStatus === 'awaiting_payment' && booking.paymentSessionId) {
      throw new Error('checkout_already_open');
    }
    booking.paymentSessionId = input.sessionId;
    booking.paymentProvider = input.provider;
    booking.paymentStatus = 'awaiting_payment';
    this.log.push(`attach ${input.bookingId} ${input.sessionId}`);
  }

  async markPaid(input: {
    bookingId: string;
    provider: string;
    sessionId: string;
    eventId: string;
    amountMinorUnits: number;
    currency: string;
  }) {
    if (this.events.has(input.eventId)) throw new Error('duplicate_event');
    const booking = this.bookings.get(input.bookingId);
    if (!booking) throw new Error(`Unknown booking ${input.bookingId}`);
    if (booking.status === 'cancelled' || booking.paymentStatus === 'paid') throw new Error('terminal_booking');
    if (booking.paymentSessionId !== input.sessionId) throw new Error('session_mismatch');
    this.events.set(input.eventId, { type: 'payment.succeeded', bookingId: input.bookingId });
    booking.paymentStatus = 'paid';
    booking.status = 'confirmed';
    booking.paymentSessionId = input.sessionId;
    booking.paymentProvider = input.provider;
    this.log.push(`paid ${input.bookingId} ${input.amountMinorUnits} ${input.currency}`);
  }

  async markFailed(input: { bookingId: string; eventId: string; sessionId: string; reason: string }): Promise<number> {
    if (this.events.has(input.eventId)) throw new Error('duplicate_event');
    const booking = this.bookings.get(input.bookingId);
    if (!booking) throw new Error(`Unknown booking ${input.bookingId}`);
    if (booking.status === 'cancelled' || booking.paymentStatus === 'paid') throw new Error('terminal_booking');
    if (booking.paymentSessionId !== input.sessionId) throw new Error('session_mismatch');
    this.events.set(input.eventId, { type: 'payment.failed', bookingId: input.bookingId });
    booking.paymentStatus = 'failed';
    booking.status = 'cancelled';
    this.log.push(`failed ${input.bookingId} ${input.reason}`);
    return this.releasedNightsByBooking.get(input.bookingId) ?? 0;
  }

  async markAmountMismatch(input: {
    bookingId: string;
    eventId: string;
    sessionId: string;
    expectedMinorUnits: number;
    actualMinorUnits: number | null;
  }) {
    if (this.events.has(input.eventId)) throw new Error('duplicate_event');
    const booking = this.bookings.get(input.bookingId);
    if (!booking) throw new Error(`Unknown booking ${input.bookingId}`);
    if (booking.status === 'cancelled' || booking.paymentStatus === 'paid') throw new Error('terminal_booking');
    if (booking.paymentSessionId !== input.sessionId) throw new Error('session_mismatch');
    this.events.set(input.eventId, { type: 'payment.amount_mismatch', bookingId: input.bookingId });
    booking.paymentStatus = 'amount_mismatch';
    // The amount charged is not the amount owed, so the stay cannot go ahead and the
    // nights go back on sale. Leaving it pending would hold the room forever: the
    // abandoned-checkout sweep only ages out bookings still awaiting payment.
    booking.status = 'cancelled';
    this.log.push(`mismatch ${input.bookingId} ${input.actualMinorUnits}/${input.expectedMinorUnits}`);
  }

  async listAwaitingPayment(limit: number): Promise<BookingRecord[]> {
    return [...this.bookings.values()]
      .filter((booking) => booking.paymentStatus === 'awaiting_payment')
      .sort((a, b) => String(a.updatedAtIso ?? '').localeCompare(String(b.updatedAtIso ?? '')))
      .slice(0, limit);
  }

  async claimEvent(input: { eventId: string; type: PaymentEventType; bookingId: string }): Promise<boolean> {
    if (this.events.has(input.eventId)) return false;
    this.events.set(input.eventId, { type: input.type, bookingId: input.bookingId });
    return true;
  }

}
