import { FieldValue, Timestamp } from 'firebase-admin/firestore';
import { adminDb } from '../middleware/security.ts';
import type { BookingDraft, BookingStore, ChargeSettings, RoomRate } from './store.ts';

/**
 * Firestore-backed BookingStore.
 *
 * createBookingAtomic is one transaction that reads every night slot, refuses if any is
 * taken, then writes the slots and the booking together. The client used to check
 * availability and then write, which two guests could both pass at the same moment; a
 * transaction is the only version of that check the database enforces.
 */
export class FirestoreBookingStore implements BookingStore {
  private readonly rooms = adminDb.collection('rooms');
  private readonly bookings = adminDb.collection('bookings');
  private readonly availability = adminDb.collection('availability');
  private readonly bookingNightSlots = adminDb.collection('bookingNightSlots');
  private readonly site = adminDb.collection('siteContent');

  async getRoom(roomId: string): Promise<RoomRate | null> {
    const snap = await this.rooms.doc(roomId).get();
    if (!snap.exists) return null;
    const data = snap.data() ?? {};
    const base = Number(data.basePriceUsd ?? 0);
    if (!Number.isFinite(base) || base <= 0) return null;
    return {
      id: snap.id,
      slug: String(data.slug ?? ''),
      nameEn: String(data.nameEn ?? ''),
      basePriceUsd: base,
      maxGuests: Number(data.maxGuests ?? 0),
      status: String(data.status ?? 'unavailable'),
    };
  }

  async getChargeSettings(): Promise<ChargeSettings> {
    const snap = await this.site.doc('main').get();
    const data = snap.data() ?? {};
    const multiplier = Number(data.seasonalMultiplier ?? 1);
    const egpPerUsd = Number(data.egpPerUsd ?? process.env.EGP_PER_USD ?? 50);
    return {
      seasonalMultiplier: Number.isFinite(multiplier) && multiplier > 0 ? multiplier : 1,
      egpPerUsd: Number.isFinite(egpPerUsd) && egpPerUsd > 0 ? egpPerUsd : 50,
    };
  }

  async nightsAreFree(_roomId: string, slotIds: string[]): Promise<boolean> {
    if (slotIds.length === 0) return false;
    const snaps = await adminDb.getAll(...slotIds.map((id) => this.availability.doc(id)));
    return snaps.every((snap) => !snap.exists);
  }

  async createBookingAtomic(
    draft: BookingDraft
  ): Promise<{ bookingId: string; bookingRef: string } | null> {
    const bookingRef = this.bookings.doc(draft.id);
    try {
      await adminDb.runTransaction(async (tx) => {
        const slots = draft.nightSlotIds.map((id) => this.availability.doc(id));
        const privateSlots = draft.nightSlotIds.map((id) => this.bookingNightSlots.doc(id));
        const snaps = await tx.getAll(...slots);
        if (snaps.some((snap) => snap.exists)) {
          throw new Error('SLOT_TAKEN');
        }
        const now = FieldValue.serverTimestamp();
        slots.forEach((slot, index) => {
          tx.set(slot, {
            id: slot.id,
            roomId: draft.roomId,
            date: draft.nightSlotIds[index].slice(draft.roomId.length + 1),
            status: 'held',
            createdAt: now,
            updatedAt: now,
          });
          tx.create(privateSlots[index], { bookingId: draft.id, roomId: draft.roomId, date: draft.nightSlotIds[index].slice(draft.roomId.length + 1), createdAt: now });
        });
        tx.set(bookingRef, {
          ...draft,
          userId: null,
          status: 'pending',
          paymentStatus: 'unpaid',
          source: 'web',
          createdAt: now,
          updatedAt: now,
        });
      });
      return { bookingId: draft.id, bookingRef: draft.bookingRef };
    } catch (error) {
      if (error instanceof Error && error.message === 'SLOT_TAKEN') return null;
      throw error;
    }
  }

  async findBookingForGuest(input: { bookingRef: string; email: string }) {
    const snap = await this.bookings
      .where('bookingRef', '==', input.bookingRef)
      .limit(5)
      .get();
    const match = snap.docs.find(
      (doc) => String(doc.get('guestEmail') ?? '').toLowerCase() === input.email
    );
    if (!match) return null;
    const data = match.data();
    return {
      bookingId: match.id,
      bookingRef: String(data.bookingRef ?? ''),
      roomName: String(data.roomName ?? ''),
      checkIn: String(data.checkIn ?? ''),
      checkOut: String(data.checkOut ?? ''),
      nights: Number(data.nights ?? 0),
      totalUsd: Number(data.totalUsd ?? 0),
      status: String(data.status ?? 'pending'),
      paymentStatus: String(data.paymentStatus ?? 'unpaid'),
    };
  }

  async blockNights(input: {
    roomId: string;
    dates: string[];
    reason: string;
  }): Promise<{ blocked: number; conflicts: string[] }> {
    const slots = input.dates.map((date) => this.availability.doc(`${input.roomId}_${date}`));
    let blocked = 0;
    const conflicts: string[] = [];
    await adminDb.runTransaction(async (tx) => {
      const snaps = await tx.getAll(...slots);
      snaps.forEach((snap, index) => {
        if (snap.exists) {
          conflicts.push(input.dates[index]);
          return;
        }
        tx.set(slots[index], {
          id: slots[index].id,
          roomId: input.roomId,
          date: input.dates[index],
          status: 'blocked',
          createdAt: FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp(),
        });
        blocked += 1;
      });
    });
    return { blocked, conflicts };
  }

  async releaseBlock(input: { roomId: string; dates: string[] }): Promise<{ released: number }> {
    const slots = input.dates.map((date) => this.availability.doc(`${input.roomId}_${date}`));
    let released = 0;
    await adminDb.runTransaction(async (tx) => {
      const snaps = await tx.getAll(...slots);
      snaps.forEach((snap, index) => {
        // Only a maintenance block is removable here; a booked night belongs to a booking.
        if (snap.exists && snap.get('status') === 'blocked') {
          tx.delete(slots[index]);
          released += 1;
        }
      });
    });
    return { released };
  }

  async releaseNights(bookingId: string): Promise<{ released: number; status: string } | null> {
    const bookingRef = this.bookings.doc(bookingId);
    const result = await adminDb.runTransaction(async (tx) => {
      const bookingSnap = await tx.get(bookingRef);
      if (!bookingSnap.exists) return null;
      const data = bookingSnap.data() ?? {};
      if (data.paymentStatus === 'paid' || data.status === 'confirmed' || data.status === 'checked_in') {
        return { released: 0, status: 'paid_requires_refund' };
      }
      const slotIds: string[] = Array.isArray(data.nightSlotIds) ? data.nightSlotIds : [];
      const slots = slotIds.map((id) => this.availability.doc(id));
      const privateSlots = slotIds.map((id) => this.bookingNightSlots.doc(id));
      const refs = [...privateSlots, ...slots];
      const snaps = refs.length ? await tx.getAll(...refs) : [];
      const privateSnaps = snaps.slice(0, privateSlots.length);
      const publicSnaps = snaps.slice(privateSlots.length);
      let count = 0;
      privateSnaps.forEach((privateSnap, index) => {
        if (!privateSnap.exists || privateSnap.get('bookingId') !== bookingId) return;
        if (publicSnaps[index]?.exists && publicSnaps[index].get('status') !== 'blocked') {
          tx.delete(slots[index]);
          count += 1;
        }
        tx.delete(privateSlots[index]);
      });
      tx.update(bookingRef, {
        status: 'cancelled', paymentStatus: 'cancelled',
        cancelledAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp(),
      });
      return { released: count, status: 'cancelled' };
    });
    return result;
  }


  async getBooking(
    bookingId: string
  ): Promise<{ id: string; userId: string | null; status: string } | null> {
    const snap = await this.bookings.doc(bookingId).get();
    if (!snap.exists) return null;
    const data = snap.data() ?? {};
    return {
      id: snap.id,
      userId: data.userId ? String(data.userId) : null,
      status: String(data.status ?? 'pending'),
    };
  }
}

export const firestoreBookingStore = new FirestoreBookingStore();
export type { Timestamp };
