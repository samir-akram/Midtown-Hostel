import { FieldValue } from 'firebase-admin/firestore';
import { adminDb } from '../middleware/security.ts';
import type { BookingRecord, ChargeContext, PaymentStore } from './store.ts';
import type { PaymentEventType } from './provider.ts';

/**
 * Firestore-backed implementation of PaymentStore.
 *
 * Every write here runs through the Admin SDK, which bypasses firestore.rules. That is
 * deliberate: it is the only way a booking can become paid, and the client has no rule
 * that would let it write paymentStatus at all.
 */
function toIsoString(value: unknown): string | undefined {
  if (!value) return undefined;
  if (typeof value === 'string') return value;
  const asTimestamp = value as { toDate?: () => Date };
  if (typeof asTimestamp.toDate === 'function') return asTimestamp.toDate().toISOString();
  return undefined;
}

export class FirestorePaymentStore implements PaymentStore {
  private readonly bookings = adminDb.collection('bookings');
  private readonly events = adminDb.collection('paymentEvents');

  private toRecord(id: string, data: FirebaseFirestore.DocumentData): BookingRecord {
    return {
      id,
      bookingRef: String(data.bookingRef ?? ''),
      userId: String(data.userId ?? ''),
      totalUsd: Number(data.totalUsd ?? 0),
      status: String(data.status ?? 'pending'),
      paymentStatus: String(data.paymentStatus ?? 'pay_at_property'),
      paymentSessionId: data.paymentSessionId ? String(data.paymentSessionId) : undefined,
      paymentProvider: data.paymentProvider ? String(data.paymentProvider) : undefined,
      updatedAtIso: toIsoString(data.updatedAt),
    };
  }

  async getBooking(bookingId: string): Promise<BookingRecord | null> {
    const snap = await this.bookings.doc(bookingId).get();
    if (!snap.exists) return null;
    return this.toRecord(snap.id, snap.data() ?? {});
  }

  async getBookingBySession(sessionId: string): Promise<BookingRecord | null> {
    const snap = await this.bookings
      .where('paymentSessionId', '==', sessionId)
      .limit(1)
      .get();
    if (snap.empty) return null;
    const doc = snap.docs[0];
    return this.toRecord(doc.id, doc.data());
  }

  async getChargeContext(): Promise<ChargeContext> {
    const snap = await adminDb.collection('siteContent').doc('main').get();
    const data = snap.data() ?? {};
    return {
      chargeCurrency: String(data.chargeCurrency ?? 'EGP'),
      egpPerUsd: Number(data.egpPerUsd ?? 50),
    };
  }

  async attachSession(input: {
    bookingId: string;
    provider: string;
    sessionId: string;
  }): Promise<void> {
    await this.bookings.doc(input.bookingId).update({
      paymentSessionId: input.sessionId,
      paymentProvider: input.provider,
      paymentStatus: 'awaiting_payment',
      updatedAt: FieldValue.serverTimestamp(),
    });
  }

  async markPaid(input: {
    bookingId: string;
    provider: string;
    sessionId: string;
    eventId: string;
    amountMinorUnits: number;
    currency: string;
  }): Promise<void> {
    await this.bookings.doc(input.bookingId).update({
      paymentStatus: 'paid',
      status: 'confirmed',
      paymentProvider: input.provider,
      paymentSessionId: input.sessionId,
      paidAt: FieldValue.serverTimestamp(),
      paidAmountMinorUnits: input.amountMinorUnits,
      paidCurrency: input.currency,
      lastPaymentEventId: input.eventId,
      updatedAt: FieldValue.serverTimestamp(),
    });
  }

  async markFailed(input: { bookingId: string; eventId: string; reason: string }): Promise<void> {
    await this.bookings.doc(input.bookingId).update({
      paymentStatus: 'failed',
      lastPaymentEventId: input.eventId,
      lastPaymentFailure: input.reason,
      updatedAt: FieldValue.serverTimestamp(),
    });
    // A failed payment must put the nights back on sale without anyone editing Firestore
    // by hand. The booking stays as a record of the attempt; only its holds are released.
    const booking = await this.bookings.doc(input.bookingId).get();
    const slotIds: string[] = Array.isArray(booking.get('nightSlotIds'))
      ? booking.get('nightSlotIds')
      : [];
    if (slotIds.length === 0) return;
    const batch = adminDb.batch();
    for (const id of slotIds) {
      const slot = adminDb.collection('availability').doc(id);
      const snap = await slot.get();
      if (snap.exists && snap.get('bookingId') === input.bookingId) batch.delete(slot);
    }
    await batch.commit();
  }

  async markAmountMismatch(input: {
    bookingId: string;
    eventId: string;
    expectedMinorUnits: number;
    actualMinorUnits: number | null;
  }): Promise<void> {
    await this.bookings.doc(input.bookingId).update({
      paymentStatus: 'amount_mismatch',
      lastPaymentEventId: input.eventId,
      lastPaymentMismatch: {
        expectedMinorUnits: input.expectedMinorUnits,
        actualMinorUnits: input.actualMinorUnits,
      },
      updatedAt: FieldValue.serverTimestamp(),
    });
  }

  /**
   * One equality filter only, so this needs no composite index: the sweep filters by age
   * in memory. A hostel has a handful of open checkouts at a time, not thousands.
   */
  async listAwaitingPayment(limit: number): Promise<BookingRecord[]> {
    const snap = await this.bookings.where('paymentStatus', '==', 'awaiting_payment').limit(limit).get();
    return snap.docs
      .map((doc) => this.toRecord(doc.id, doc.data()))
      .sort((a, b) => String(a.updatedAtIso ?? '').localeCompare(String(b.updatedAtIso ?? '')));
  }

  async claimEvent(input: {
    eventId: string;
    type: PaymentEventType;
    bookingId: string;
  }): Promise<boolean> {
    const ref = this.events.doc(input.eventId);
    try {
      // create() fails when the document already exists, which is exactly the replay
      // guard: the second delivery of the same event id loses the race and is a no-op.
      await ref.create({
        eventId: input.eventId,
        type: input.type,
        bookingId: input.bookingId,
        receivedAt: FieldValue.serverTimestamp(),
      });
      return true;
    } catch (error) {
      const code = (error as { code?: number | string }).code;
      if (code === 6 || code === 'already-exists') return false;
      throw error;
    }
  }
}
