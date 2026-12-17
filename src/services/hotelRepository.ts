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
import { auth, db, handleFirestoreError, OWNER_ADMIN_EMAIL, OperationType } from '../lib/firebase.ts';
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
import { addDays, format, parseISO } from 'date-fns';
import { generateBookingRef, generateSafeId, isRoomAvailableForRange } from '../lib/utils.ts';

// Every night of a stay as an ISO date, so occupancy can be locked one night at a time.
function eachNight(checkIn: string, checkOut: string): string[] {
  const nights: string[] = [];
  const end = parseISO(checkOut);
  let cursor = parseISO(checkIn);
  if (Number.isNaN(cursor.getTime()) || Number.isNaN(end.getTime())) return nights;
  // Hard stop at the 90-night booking limit so bad input can never spin here.
  for (let i = 0; i < 90 && cursor < end; i++) {
    nights.push(format(cursor, 'yyyy-MM-dd'));
    cursor = addDays(cursor, 1);
  }
  return nights;
}

export async function fetchRooms(): Promise<Room[]> {
  try {
    const q = query(collection(db, 'rooms'), limit(50));
    const snap = await getDocs(q);
    // An empty collection is a real answer: a room the owner deleted must stop showing on
    // the site. The bundled catalog is only a safety net for a failed read.
    const items = snap.docs.map((d) => d.data() as Room);
    return items.sort((a, b) => a.roomNumber.localeCompare(b.roomNumber));
  } catch (error) {
    console.error('Rooms read failed, serving bundled catalog instead.', error);
    return SEED_ROOMS;
  }
}

export async function fetchAvailability(): Promise<AvailabilitySlot[]> {
  try {
    const today = format(new Date(), 'yyyy-MM-dd');
    const [nightSlots, legacyRanges] = await Promise.all([
      getDocs(query(collection(db, 'availability'), where('date', '>=', today), limit(1000))),
      getDocs(query(collection(db, 'availability'), where('checkOut', '>=', today), limit(1000))),
    ]);
    const byId = new Map<string, AvailabilitySlot>();
    for (const snapshot of [...nightSlots.docs, ...legacyRanges.docs]) {
      const data = snapshot.data();
      byId.set(snapshot.id, {
        id: snapshot.id,
        roomId: String(data.roomId ?? ''),
        ...(typeof data.date === 'string' ? { date: data.date } : {}),
        ...(typeof data.checkIn === 'string' ? { checkIn: data.checkIn } : {}),
        ...(typeof data.checkOut === 'string' ? { checkOut: data.checkOut } : {}),
        status: data.status,
        createdAt: data.createdAt,
      } as AvailabilitySlot);
    }
    return [...byId.values()];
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
    // Never substitute the bundled sample reviews here: they are not real guest
    // testimonials and must not be shown as if they were.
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

/**
 * Guest booking, written by the server.
 *
 * The browser no longer writes bookings or availability: the API validates the stay,
 * prices it from the room document and claims the nights in one transaction. That is what
 * lets a guest book without an account and stops two guests taking the same night.
 */
export async function createBookingAtomic(payload: CreateBookingPayload): Promise<Booking> {
  const response = await fetch('/api/bookings', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      roomId: payload.room.id,
      checkIn: payload.checkIn,
      checkOut: payload.checkOut,
      guestName: payload.guestName,
      guestEmail: payload.guestEmail,
      guestPhone: payload.guestPhone,
      nationality: payload.nationality ?? '',
      notes: payload.notes ?? '',
      guestsCount: payload.guestsCount,
      extras: payload.extras,
    }),
  });

  const body = (await response.json().catch(() => ({}))) as Record<string, unknown>;
  if (!response.ok) {
    if (response.status === 409) {
      throw new Error(
        'Those nights were just taken for this room. Please choose different dates or another room.'
      );
    }
    if (response.status === 400) {
      throw new Error(String(body.message ?? 'Please check the dates and guest details.'));
    }
    throw new Error('We could not save your reservation. Please try again or contact reception.');
  }

  const now = new Date().toISOString();
  return {
    id: String(body.bookingId),
    bookingRef: String(body.bookingRef),
    userId: payload.userId,
    roomId: payload.room.id,
    roomSlug: payload.room.slug,
    roomName: payload.room.nameEn,
    guestName: payload.guestName,
    guestEmail: payload.guestEmail,
    guestPhone: payload.guestPhone,
    checkIn: payload.checkIn,
    checkOut: payload.checkOut,
    nights: Number(body.nights ?? payload.nights),
    guestsCount: payload.guestsCount,
    extras: payload.extras,
    totalUsd: Number(body.totalUsd ?? payload.totalUsd),
    status: 'pending',
    paymentStatus: 'unpaid',
    createdAt: now,
    updatedAt: now,
  } as unknown as Booking;
}

/**
 * Start the hosted payment for a booking and return the page to send the guest to.
 *
 * The server owns the amount: it reads the booking's own total and opens the XPay session
 * itself, so the browser cannot ask to pay less than the stay costs.
 */
/**
 * Maintenance blocks go through the API now, with the same night-slot ids the booking
 * transaction claims. The old client-side block wrote `avail_<room>_<date>` documents,
 * which a booking never looked at, so a blocked room could still be booked.
 */
export async function blockRoomDates(input: {
  roomId: string;
  from: string;
  to: string;
  reason?: string;
}): Promise<{ blocked: number; conflicts: string[] }> {
  const response = await fetch('/api/bookings/admin/availability/block', {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(await authHeader()) },
    body: JSON.stringify(input),
  });
  const body = (await response.json().catch(() => ({}))) as {
    blocked?: number;
    conflicts?: string[];
    error?: string;
  };
  if (response.status === 409) {
    return { blocked: body.blocked ?? 0, conflicts: body.conflicts ?? [] };
  }
  if (!response.ok) throw new Error(body.error ?? 'The block could not be saved.');
  return { blocked: body.blocked ?? 0, conflicts: body.conflicts ?? [] };
}

export async function releaseRoomDates(input: {
  roomId: string;
  from: string;
  to: string;
}): Promise<{ released: number }> {
  const response = await fetch('/api/bookings/admin/availability/release', {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(await authHeader()) },
    body: JSON.stringify(input),
  });
  const body = (await response.json().catch(() => ({}))) as { released?: number; error?: string };
  if (!response.ok) throw new Error(body.error ?? 'The block could not be released.');
  return { released: body.released ?? 0 };
}

async function authHeader(): Promise<Record<string, string>> {
  const current = auth.currentUser;
  if (!current) return {};
  return { authorization: `Bearer ${await current.getIdToken()}` };
}

export interface GuestBookingLookup {
  bookingId: string;
  bookingRef: string;
  roomName: string;
  checkIn: string;
  checkOut: string;
  nights: number;
  totalUsd: number;
  status: string;
  paymentStatus: string;
}

/** Find a booking made without an account, using its reference and the email it was booked with. */
export async function lookupGuestBooking(input: {
  bookingRef: string;
  email: string;
}): Promise<GuestBookingLookup | null> {
  const response = await fetch('/api/bookings/lookup', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(input),
  });
  if (response.status === 404) return null;
  const body = (await response.json().catch(() => ({}))) as GuestBookingLookup & { error?: string };
  if (!response.ok) throw new Error(body.error ?? 'The booking could not be looked up.');
  return body;
}

export async function startBookingPayment(bookingId: string): Promise<string> {
  const response = await fetch('/api/payments/checkout', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ bookingId }),
  });
  const body = (await response.json().catch(() => ({}))) as { url?: string; error?: string };
  if (!response.ok || !body.url) {
    if (body.error === 'already_paid') {
      throw new Error('This booking is already paid.');
    }
    throw new Error('The payment page could not be opened. Please try again or contact reception.');
  }
  return body.url;
}

export async function cancelGuestBooking(bookingId: string): Promise<void> {
  const response = await fetch(`/api/bookings/${encodeURIComponent(bookingId)}/cancel`, {
    method: 'POST',
  });
  if (!response.ok) {
    throw new Error('We could not cancel that reservation. Please contact reception.');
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
  if (email && OWNER_ADMIN_EMAIL && email.toLowerCase() === OWNER_ADMIN_EMAIL.toLowerCase()) {
    return true;
  }
  try {
    const snap = await getDoc(doc(db, 'admins', uid));
    const staff = snap.data();
    return snap.exists() && staff?.active === true && (staff.role === 'owner' || staff.role === 'manager');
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

async function postAdminAvailability(path: string, body: Record<string, string>): Promise<void> {
  const user = auth.currentUser;
  if (!user) throw new Error('Sign in is required to manage room availability.');
  const token = await user.getIdToken();
  const response = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    const payload = await response.json().catch(() => ({}));
    throw new Error(typeof payload.message === 'string' ? payload.message : 'Unable to update room availability.');
  }
}

export async function createBlockedSlotAdmin(input: {
  room: Room;
  checkIn: string;
  checkOut: string;
  adminUid: string;
}): Promise<void> {
  await postAdminAvailability('/api/bookings/admin/availability/block', {
    roomId: input.room.id,
    from: input.checkIn,
    to: input.checkOut,
    reason: 'maintenance',
  });
}

export async function deleteAvailabilitySlotAdmin(slotId: string): Promise<void> {
  const snap = await getDoc(doc(db, 'availability', slotId));
  if (!snap.exists()) throw new Error('Availability block was not found.');
  const data = snap.data();
  const from = typeof data.date === 'string' ? data.date : String(data.checkIn ?? '');
  const to = typeof data.date === 'string'
    ? format(addDays(parseISO(data.date), 1), 'yyyy-MM-dd')
    : String(data.checkOut ?? '');
  if (!data.roomId || !from || !to) throw new Error('Availability block has invalid date metadata.');
  await postAdminAvailability('/api/bookings/admin/availability/release', {
    roomId: String(data.roomId),
    from,
    to,
  });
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
