import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase.ts';
import {
  DEFAULT_SITE_CONTENT,
  SEED_REVIEWS,
  SEED_ROOMS,
} from '../data/seedCatalog.ts';
import type {
  AvailabilitySlot,
  Booking,
  BookingStatus,
  GuestProfile,
  PaymentStatus,
  Review,
  ReviewStatus,
  Room,
  SiteContent,
  StaffAdmin,
} from '../domain/types.ts';
import { generateBookingRef, generateSafeId, isRoomAvailableForRange } from '../lib/utils.ts';

export async function fetchRooms(): Promise<Room[]> {
  try {
    const q = query(collection(db, 'rooms'), limit(50));
    const snap = await getDocs(q);
    if (snap.empty) {
      return SEED_ROOMS;
    }
    const items = snap.docs.map((d) => d.data() as Room);
    return items.sort((a, b) => a.roomNumber.localeCompare(b.roomNumber));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'rooms');
  }
}

export async function fetchAvailability(): Promise<AvailabilitySlot[]> {
  try {
    const q = query(collection(db, 'availability'), limit(200));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as AvailabilitySlot);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'availability');
  }
}

export async function fetchSiteContent(): Promise<SiteContent> {
  try {
    const docRef = doc(db, 'siteContent', 'main');
    const snap = await getDoc(docRef);
    if (!snap.exists()) {
      return DEFAULT_SITE_CONTENT;
    }
    return { ...DEFAULT_SITE_CONTENT, ...(snap.data() as SiteContent) };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, 'siteContent/main');
  }
}

export async function fetchApprovedReviews(): Promise<Review[]> {
  try {
    const q = query(
      collection(db, 'reviews'),
      where('status', '==', 'approved'),
      limit(50)
    );
    const snap = await getDocs(q);
    if (snap.empty) {
      return SEED_REVIEWS;
    }
    return snap.docs.map((d) => d.data() as Review);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'reviews');
  }
}

export async function fetchMyBookings(uid: string): Promise<Booking[]> {
  try {
    const q = query(
      collection(db, 'bookings'),
      where('userId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Booking);
  } catch (error) {
    // Fallback without orderBy if composite index isn't built yet
    try {
      const qFallback = query(
        collection(db, 'bookings'),
        where('userId', '==', uid),
        limit(50)
      );
      const snap = await getDocs(qFallback);
      return snap.docs.map((d) => d.data() as Booking);
    } catch (innerError) {
      handleFirestoreError(innerError, OperationType.LIST, 'bookings');
    }
  }
}

export interface CreateBookingPayload {
  userId: string;
  room: Room;
  guestName: string;
  guestEmail: string;
  guestPhone: string;
  nationality?: string;
  checkIn: string;
  checkOut: string;
  nights: number;
  guestsCount: number;
  extras: string[];
  totalUsd: number;
  notes?: string;
}

export async function createBookingAtomic(payload: CreateBookingPayload): Promise<Booking> {
  const existingSlots = await fetchAvailability();
  if (!isRoomAvailableForRange(payload.room.id, payload.checkIn, payload.checkOut, existingSlots)) {
    throw new Error('This room is already booked for the selected dates. Please choose different dates or another room.');
  }

  const bookingId = generateSafeId('bkg');
  const slotId = generateSafeId('slot');
  const bookingRef = generateBookingRef();
  const now = serverTimestamp();

  const bookingDoc: Record<string, unknown> = {
    id: bookingId,
    bookingRef,
    userId: payload.userId,
    roomId: payload.room.id,
    roomSlug: payload.room.slug,
    roomName: payload.room.nameEn,
    guestName: payload.guestName.slice(0, 120),
    guestEmail: payload.guestEmail.slice(0, 180),
    guestPhone: payload.guestPhone.slice(0, 40),
    checkIn: payload.checkIn,
    checkOut: payload.checkOut,
    nights: payload.nights,
    guestsCount: payload.guestsCount,
    extras: payload.extras.slice(0, 10),
    totalUsd: Math.max(1, Math.round(payload.totalUsd)),
    status: 'pending',
    paymentStatus: 'pay_at_property',
    createdAt: now,
    updatedAt: now,
  };

  if (payload.nationality && payload.nationality.trim()) {
    bookingDoc.nationality = payload.nationality.trim().slice(0, 80);
  }
  if (payload.notes && payload.notes.trim()) {
    bookingDoc.notes = payload.notes.trim().slice(0, 1000);
  }

  const slotDoc = {
    id: slotId,
    bookingId,
    roomId: payload.room.id,
    roomSlug: payload.room.slug,
    checkIn: payload.checkIn,
    checkOut: payload.checkOut,
    status: 'pending',
    userId: payload.userId,
    createdAt: now,
  };

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'bookings', bookingId), bookingDoc);
    batch.set(doc(db, 'availability', slotId), slotDoc);

    // Ensure guest profile exists or updates phone/name safely
    const guestRef = doc(db, 'guests', payload.userId);
    const existingGuest = await getDoc(guestRef);
    if (!existingGuest.exists()) {
      const newGuest: Record<string, unknown> = {
        uid: payload.userId,
        fullName: payload.guestName.slice(0, 120),
        email: payload.guestEmail.slice(0, 180),
        phone: payload.guestPhone.slice(0, 40),
        vipTier: 'standard',
        totalStays: 0,
        totalSpentUsd: 0,
        createdAt: now,
        updatedAt: now,
      };
      if (payload.nationality && payload.nationality.trim()) {
        newGuest.nationality = payload.nationality.trim().slice(0, 80);
      }
      batch.set(guestRef, newGuest);
    } else {
      const patch: Record<string, unknown> = {
        fullName: payload.guestName.slice(0, 120),
        phone: payload.guestPhone.slice(0, 40),
        updatedAt: now,
      };
      if (payload.nationality && payload.nationality.trim()) {
        patch.nationality = payload.nationality.trim().slice(0, 80);
      }
      batch.update(guestRef, patch);
    }

    await batch.commit();
    return {
      ...(bookingDoc as unknown as Booking),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'bookings');
  }
}

export async function cancelGuestBooking(bookingId: string): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'bookings', bookingId), {
      status: 'cancelled',
      updatedAt: serverTimestamp(),
    });
    const slotQ = query(
      collection(db, 'availability'),
      where('bookingId', '==', bookingId),
      limit(5)
    );
    const slotSnap = await getDocs(slotQ);
    slotSnap.docs.forEach((d) => batch.delete(d.ref));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `bookings/${bookingId}`);
  }
}

export async function submitGuestReview(input: {
  userId: string;
  guestName: string;
  originCountry: string;
  roomType: string;
  rating: number;
  title: string;
  comment: string;
}): Promise<void> {
  const id = generateSafeId('rev');
  const monthYear = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' }).format(
    new Date()
  );
  try {
    await setDoc(doc(db, 'reviews', id), {
      id,
      userId: input.userId,
      guestName: input.guestName.slice(0, 100),
      originCountry: input.originCountry.slice(0, 80),
      roomType: input.roomType.slice(0, 100),
      rating: Math.min(5, Math.max(1, input.rating)),
      title: input.title.slice(0, 160),
      comment: input.comment.slice(0, 1200),
      stayDate: monthYear,
      status: 'pending',
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `reviews/${id}`);
  }
}

// ==========================================
// ADMIN OPERATIONS REPOSITORY
// ==========================================

export async function checkIsUserAdmin(uid: string, email?: string | null): Promise<boolean> {
  if (email && email === 'samirmustafa704@gmail.com') return true;
  try {
    const snap = await getDoc(doc(db, 'admins', uid));
    return snap.exists() && snap.data()?.active === true;
  } catch {
    return false;
  }
}

export async function seedInitialHotelData(): Promise<{ seeded: boolean }> {
  try {
    const existingRooms = await getDocs(query(collection(db, 'rooms'), limit(1)));
    const batch = writeBatch(db);
    let writes = 0;

    if (existingRooms.empty) {
      for (const room of SEED_ROOMS) {
        batch.set(doc(db, 'rooms', room.id), {
          ...room,
          updatedAt: serverTimestamp(),
        });
        writes++;
      }
    }

    const siteRef = doc(db, 'siteContent', 'main');
    const siteSnap = await getDoc(siteRef);
    if (!siteSnap.exists()) {
      batch.set(siteRef, {
        ...DEFAULT_SITE_CONTENT,
        updatedAt: serverTimestamp(),
      });
      writes++;
    }

    const revSnap = await getDocs(query(collection(db, 'reviews'), limit(1)));
    if (revSnap.empty) {
      for (const rev of SEED_REVIEWS) {
        batch.set(doc(db, 'reviews', rev.id), {
          ...rev,
          createdAt: serverTimestamp(),
        });
        writes++;
      }
    }

    if (writes > 0) {
      await batch.commit();
      return { seeded: true };
    }
    return { seeded: false };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'seed');
  }
}

export async function fetchAllBookingsAdmin(): Promise<Booking[]> {
  try {
    const q = query(collection(db, 'bookings'), limit(150));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Booking);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'bookings');
  }
}

export async function fetchAllGuestsAdmin(): Promise<GuestProfile[]> {
  try {
    const q = query(collection(db, 'guests'), limit(150));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as GuestProfile);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'guests');
  }
}

export async function fetchAllReviewsAdmin(): Promise<Review[]> {
  try {
    const q = query(collection(db, 'reviews'), limit(100));
    const snap = await getDocs(q);
    if (snap.empty) return SEED_REVIEWS;
    return snap.docs.map((d) => d.data() as Review);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'reviews');
  }
}

export async function fetchStaffAdmins(): Promise<StaffAdmin[]> {
  try {
    const q = query(collection(db, 'admins'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as StaffAdmin);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'admins');
  }
}

export async function upsertRoomAdmin(room: Room): Promise<void> {
  try {
    await setDoc(doc(db, 'rooms', room.id), {
      id: room.id,
      slug: room.slug,
      nameEn: room.nameEn.slice(0, 140),
      nameAr: room.nameAr.slice(0, 140),
      category: room.category,
      roomNumber: room.roomNumber.slice(0, 20),
      floor: Number(room.floor),
      status: room.status,
      basePriceUsd: Number(room.basePriceUsd),
      basePriceEgp: Number(room.basePriceEgp),
      maxGuests: Number(room.maxGuests),
      sizeSqm: Number(room.sizeSqm),
      bedConfigEn: room.bedConfigEn.slice(0, 120),
      bedConfigAr: room.bedConfigAr.slice(0, 120),
      viewType: room.viewType,
      hasFireplace: Boolean(room.hasFireplace),
      hasBalcony: Boolean(room.hasBalcony),
      descriptionEn: room.descriptionEn.slice(0, 2000),
      descriptionAr: room.descriptionAr.slice(0, 2000),
      amenities: room.amenities.slice(0, 20),
      images: room.images.slice(0, 8),
      featured: Boolean(room.featured),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `rooms/${room.id}`);
  }
}

export async function deleteRoomAdmin(roomId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'rooms', roomId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `rooms/${roomId}`);
  }
}

export async function updateBookingAdmin(
  bookingId: string,
  patch: {
    status?: BookingStatus;
    paymentStatus?: PaymentStatus;
    assignedRoomNumber?: string;
    notes?: string;
  }
): Promise<void> {
  try {
    const batch = writeBatch(db);
    const updatePayload: Record<string, unknown> = {
      ...patch,
      updatedAt: serverTimestamp(),
    };
    batch.update(doc(db, 'bookings', bookingId), updatePayload);

    if (patch.status) {
      const slotSnap = await getDocs(
        query(collection(db, 'availability'), where('bookingId', '==', bookingId), limit(5))
      );
      slotSnap.docs.forEach((slotDoc) => {
        if (patch.status === 'cancelled' || patch.status === 'checked_out') {
          batch.delete(slotDoc.ref);
        } else if (
          patch.status === 'pending' ||
          patch.status === 'confirmed' ||
          patch.status === 'checked_in'
        ) {
          batch.update(slotDoc.ref, { status: patch.status });
        }
      });
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `bookings/${bookingId}`);
  }
}

export async function createBlockedSlotAdmin(input: {
  room: Room;
  checkIn: string;
  checkOut: string;
  adminUid: string;
}): Promise<void> {
  const id = generateSafeId('blk');
  try {
    await setDoc(doc(db, 'availability', id), {
      id,
      bookingId: `manual_${id}`,
      roomId: input.room.id,
      roomSlug: input.room.slug,
      checkIn: input.checkIn,
      checkOut: input.checkOut,
      status: 'blocked',
      userId: input.adminUid,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `availability/${id}`);
  }
}

export async function deleteAvailabilitySlotAdmin(slotId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'availability', slotId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `availability/${slotId}`);
  }
}

export async function updateGuestAdmin(
  guestUid: string,
  patch: {
    vipTier: 'standard' | 'returning' | 'vip';
    notes?: string;
    totalStays?: number;
    totalSpentUsd?: number;
  }
): Promise<void> {
  try {
    await updateDoc(doc(db, 'guests', guestUid), {
      ...patch,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `guests/${guestUid}`);
  }
}

export async function moderateReviewAdmin(
  reviewId: string,
  status: ReviewStatus,
  managerReply?: string
): Promise<void> {
  try {
    const patch: Record<string, unknown> = { status };
    if (managerReply !== undefined) {
      patch.managerReply = managerReply.slice(0, 800);
    }
    await updateDoc(doc(db, 'reviews', reviewId), patch);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `reviews/${reviewId}`);
  }
}

export async function upsertStaffAdmin(staff: {
  uid: string;
  email: string;
  name: string;
  role: StaffAdmin['role'];
  active: boolean;
  isNew: boolean;
}): Promise<void> {
  try {
    const ref = doc(db, 'admins', staff.uid);
    if (staff.isNew) {
      await setDoc(ref, {
        uid: staff.uid,
        email: staff.email.slice(0, 180),
        name: staff.name.slice(0, 120),
        role: staff.role,
        active: staff.active,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        name: staff.name.slice(0, 120),
        role: staff.role,
        active: staff.active,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `admins/${staff.uid}`);
  }
}

export async function deleteStaffAdmin(uid: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'admins', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `admins/${uid}`);
  }
}

export async function updateSiteContentAdmin(content: Partial<SiteContent>): Promise<void> {
  try {
    const ref = doc(db, 'siteContent', 'main');
    const snap = await getDoc(ref);
    const payload = {
      ...DEFAULT_SITE_CONTENT,
      ...content,
      id: 'main',
      updatedAt: serverTimestamp(),
    };
    if (!snap.exists()) {
      await setDoc(ref, payload);
    } else {
      await updateDoc(ref, {
        ...content,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, 'siteContent/main');
  }
}
