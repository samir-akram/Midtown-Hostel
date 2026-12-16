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
  const timestamp = value as { toDate?: () => Date };
  return typeof timestamp.toDate === 'function' ? timestamp.toDate().toISOString() : undefined;
}

export class FirestorePaymentStore implements PaymentStore {
  private readonly bookings = adminDb.collection('bookings');
  private readonly events = adminDb.collection('paymentEvents');
  private readonly bookingNightSlots = adminDb.collection('bookingNightSlots');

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
    const bookingRef = this.bookings.doc(input.bookingId);
    await adminDb.runTransaction(async (tx) => {
      const booking = await tx.get(bookingRef);
      if (!booking.exists) throw new Error('unknown_booking');
      const data = booking.data() ?? {};
      if (
        data.status !== 'pending' ||
        data.paymentStatus === 'paid' ||
        data.paymentStatus === 'cancelled' ||
        data.status === 'cancelled' ||
        data.status === 'confirmed'
      ) throw new Error('terminal_booking');
      if (data.paymentStatus === 'awaiting_payment' && data.paymentSessionId) {
        throw new Error('checkout_already_open');
      }
      tx.update(bookingRef, {
        paymentSessionId: input.sessionId,
        paymentProvider: input.provider,
        paymentStatus: 'awaiting_payment',
        updatedAt: FieldValue.serverTimestamp(),
      });
    });
  }

  async markPaid(input: {
    bookingId: string; provider: string; sessionId: string; eventId: string;
    amountMinorUnits: number; currency: string;
  }): Promise<void> {
    const bookingRef = this.bookings.doc(input.bookingId);
    const eventRef = this.events.doc(input.eventId);
    await adminDb.runTransaction(async (tx) => {
      const [booking, event] = await tx.getAll(bookingRef, eventRef);
      if (event.exists) throw new Error('duplicate_event');
      if (!booking.exists) throw new Error('unknown_booking');
      const data = booking.data() ?? {};
      if (data.status === 'cancelled' || data.status === 'refunded' || data.paymentStatus === 'refunded' || data.paymentStatus === 'cancelled' || data.paymentStatus === 'paid') throw new Error('terminal_booking');
      if (!data.paymentSessionId || data.paymentSessionId !== input.sessionId) throw new Error('session_mismatch');
      tx.create(eventRef, {
        eventId: input.eventId, type: 'payment.succeeded', bookingId: input.bookingId,
        sessionId: input.sessionId, processedAt: FieldValue.serverTimestamp(),
      });
      tx.update(bookingRef, {
        paymentStatus: 'paid', status: 'confirmed', paymentProvider: input.provider,
        paymentSessionId: input.sessionId, paidAt: FieldValue.serverTimestamp(),
        paidAmountMinorUnits: input.amountMinorUnits, paidCurrency: input.currency,
        lastPaymentEventId: input.eventId, updatedAt: FieldValue.serverTimestamp(),
      });
    });
  }

  async markFailed(input: { bookingId: string; eventId: string; sessionId: string; reason: string }): Promise<number> {
    const bookingRef = this.bookings.doc(input.bookingId);
    const eventRef = this.events.doc(input.eventId);
    const released = await adminDb.runTransaction(async (tx) => {
      const [booking, event] = await tx.getAll(bookingRef, eventRef);
      if (event.exists) throw new Error('duplicate_event');
      if (!booking.exists) throw new Error('unknown_booking');
      const data = booking.data() ?? {};
      if (data.status === 'cancelled' || data.status === 'refunded' || data.paymentStatus === 'paid') throw new Error('terminal_booking');
      if (!data.paymentSessionId || data.paymentSessionId !== input.sessionId) throw new Error('session_mismatch');
      const slotIds: string[] = Array.isArray(data.nightSlotIds) ? data.nightSlotIds : [];
      const privateRefs = slotIds.map((id) => this.bookingNightSlots.doc(id));
      const publicRefs = slotIds.map((id) => adminDb.collection('availability').doc(id));
      const snapshots = privateRefs.length ? await tx.getAll(...privateRefs, ...publicRefs) : [];
      const privateSnapshots = snapshots.slice(0, privateRefs.length);
      const publicSnapshots = snapshots.slice(privateRefs.length);
      tx.create(eventRef, {
        eventId: input.eventId, type: 'payment.failed', bookingId: input.bookingId,
        processedAt: FieldValue.serverTimestamp(),
      });
      tx.update(bookingRef, {
        paymentStatus: 'failed', status: 'cancelled', cancelledAt: FieldValue.serverTimestamp(), lastPaymentEventId: input.eventId,
        lastPaymentFailure: input.reason, updatedAt: FieldValue.serverTimestamp(),
      });
      let releasedCount = 0;
      privateSnapshots.forEach((privateSnap, index) => {
        if (privateSnap.exists && privateSnap.get('bookingId') === input.bookingId) {
          if (publicSnapshots[index]?.exists && publicSnapshots[index].get('status') !== 'blocked') {
            tx.delete(publicRefs[index]);
            releasedCount += 1;
          }
          tx.delete(privateRefs[index]);
        }
      });
      return releasedCount;
    });
    return released;
  }

  async markAmountMismatch(input: {
    bookingId: string; eventId: string; sessionId: string; expectedMinorUnits: number; actualMinorUnits: number | null;
  }): Promise<void> {
    const bookingRef = this.bookings.doc(input.bookingId);
    const eventRef = this.events.doc(input.eventId);
    await adminDb.runTransaction(async (tx) => {
      const [booking, event] = await tx.getAll(bookingRef, eventRef);
      if (event.exists) throw new Error('duplicate_event');
      if (!booking.exists) throw new Error('unknown_booking');
      const data = booking.data() ?? {};
      if (data.status === 'cancelled' || data.status === 'refunded' || data.paymentStatus === 'paid') throw new Error('terminal_booking');
      if (!data.paymentSessionId || data.paymentSessionId !== input.sessionId) throw new Error('session_mismatch');
      const slotIds: string[] = Array.isArray(data.nightSlotIds) ? data.nightSlotIds : [];
      const privateRefs = slotIds.map((id) => this.bookingNightSlots.doc(id));
      const publicRefs = slotIds.map((id) => adminDb.collection('availability').doc(id));
      const snapshots = privateRefs.length ? await tx.getAll(...privateRefs, ...publicRefs) : [];
      const privateSnapshots = snapshots.slice(0, privateRefs.length);
      const publicSnapshots = snapshots.slice(privateRefs.length);
      tx.create(eventRef, {
        eventId: input.eventId, type: 'payment.amount_mismatch', bookingId: input.bookingId,
        processedAt: FieldValue.serverTimestamp(),
      });
      tx.update(bookingRef, {
        paymentStatus: 'amount_mismatch', status: 'cancelled', cancelledAt: FieldValue.serverTimestamp(),
        lastPaymentEventId: input.eventId,
        lastPaymentMismatch: { expectedMinorUnits: input.expectedMinorUnits, actualMinorUnits: input.actualMinorUnits },
        updatedAt: FieldValue.serverTimestamp(),
      });
      // Same reasoning as a failed payment: a mismatch must not keep holding the room.
      privateSnapshots.forEach((privateSnap, index) => {
        if (privateSnap.exists && privateSnap.get('bookingId') === input.bookingId) {
          if (publicSnapshots[index]?.exists && publicSnapshots[index].get('status') !== 'blocked') {
            tx.delete(publicRefs[index]);
          }
          tx.delete(privateRefs[index]);
        }
      });
    });
  }

  async listAwaitingPayment(limit: number): Promise<BookingRecord[]> {
    const snapshot = await this.bookings.where('paymentStatus', '==', 'awaiting_payment').limit(limit).get();
    return snapshot.docs
      .map((document) => this.toRecord(document.id, document.data()))
      .sort((a, b) => String(a.updatedAtIso ?? '').localeCompare(String(b.updatedAtIso ?? '')));
  }

  async claimEvent(input: { eventId: string; type: PaymentEventType; bookingId: string }): Promise<boolean> {
    const eventRef = this.events.doc(input.eventId);
    try {
      await eventRef.create({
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
