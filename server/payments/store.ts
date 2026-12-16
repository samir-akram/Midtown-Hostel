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
  /** When the booking was last touched, ISO. Used to age out abandoned checkouts. */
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
  markFailed(input: { bookingId: string; eventId: string; reason: string }): Promise<void>;
  markAmountMismatch(input: {
    bookingId: string;
    eventId: string;
    expectedMinorUnits: number;
    actualMinorUnits: number | null;
  }): Promise<void>;
  /**
   * Bookings still waiting for a payment, oldest first. The sweep ages them out, because
   * XPay never tells us that a guest closed the tab on its checkout page.
   */
  listAwaitingPayment(limit: number): Promise<BookingRecord[]>;
  /** True when this event id was not seen before. False means a replay. */
  claimEvent(input: {
    eventId: string;
    type: PaymentEventType;
    bookingId: string;
  }): Promise<boolean>;
}

// ---------------------------------------------------------------------------
// In-memory implementation, used by the tests.
// ---------------------------------------------------------------------------

export class MemoryPaymentStore implements PaymentStore {
  bookings = new Map<string, BookingRecord>();
  events = new Map<string, { type: string; bookingId: string }>();
  chargeContext: ChargeContext = { chargeCurrency: 'EGP', egpPerUsd: 50 };
  log: string[] = [];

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
    booking.paymentSessionId = input.sessionId;
    booking.paymentProvider = input.provider;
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
    const booking = this.bookings.get(input.bookingId);
    if (!booking) throw new Error(`Unknown booking ${input.bookingId}`);
    booking.paymentStatus = 'paid';
    booking.status = 'confirmed';
    booking.paymentSessionId = input.sessionId;
    booking.paymentProvider = input.provider;
    this.log.push(`paid ${input.bookingId} ${input.amountMinorUnits} ${input.currency}`);
  }

  async markFailed(input: { bookingId: string; eventId: string; reason: string }) {
    const booking = this.bookings.get(input.bookingId);
    if (!booking) throw new Error(`Unknown booking ${input.bookingId}`);
    booking.paymentStatus = 'failed';
    this.log.push(`failed ${input.bookingId} ${input.reason}`);
  }

  async markAmountMismatch(input: {
    bookingId: string;
    eventId: string;
    expectedMinorUnits: number;
    actualMinorUnits: number | null;
  }) {
    const booking = this.bookings.get(input.bookingId);
    if (!booking) throw new Error(`Unknown booking ${input.bookingId}`);
    booking.paymentStatus = 'amount_mismatch';
    this.log.push(`mismatch ${input.bookingId} ${input.actualMinorUnits}/${input.expectedMinorUnits}`);
  }

  async listAwaitingPayment(limit: number): Promise<BookingRecord[]> {
    return [...this.bookings.values()]
      .filter((booking) => booking.paymentStatus === 'awaiting_payment')
      .sort((a, b) => String(a.updatedAtIso ?? '').localeCompare(String(b.updatedAtIso ?? '')))
      .slice(0, limit);
  }

  async claimEvent(input: { eventId: string; type: string; bookingId: string }): Promise<boolean> {
    if (this.events.has(input.eventId)) return false;
    this.events.set(input.eventId, { type: input.type, bookingId: input.bookingId });
    return true;
  }
}
