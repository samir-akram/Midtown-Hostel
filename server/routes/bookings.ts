import { Router } from 'express';
import { z } from 'zod';
import { adminDb, requireFirebaseAuth, type AuthRequest } from '../middleware/security.ts';
import { firestoreBookingStore } from '../bookings/firestoreStore.ts';
import { blockRoomNights, cancelBooking, createGuestBooking, isValidCalendarDate, lookupGuestBooking, releaseRoomNights } from '../bookings/service.ts';

/**
 * Guest booking.
 *
 * No auth on create: the whole point is that a guest books without an account. The price
 * comes from the room document and the nights are claimed in a transaction, so an
 * anonymous caller cannot name its own total or double-book a room.
 */
export const bookingsRouter = Router();

const createSchema = z.object({
  roomId: z.string().min(1).max(128),
  checkIn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  checkOut: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  guestName: z.string().trim().min(2).max(120),
  guestEmail: z.string().trim().email().max(180),
  guestPhone: z.string().trim().min(6).max(40),
  nationality: z.string().trim().max(80).optional(),
  notes: z.string().trim().max(1000).optional(),
  guestsCount: z.number().int().min(1).max(10).optional(),
  extras: z.array(z.string().max(64)).max(10).optional(),
});

type StaffRole = 'owner' | 'manager' | 'frontdesk' | 'housekeeping';

async function getStaffRole(uid: string, email?: string): Promise<StaffRole | null> {
  if (email) {
    const cfg = await adminDb.doc('config/admin').get();
    const owners: string[] = Array.isArray(cfg.get('owners')) ? cfg.get('owners') : [];
    if (owners.some((owner) => owner.toLowerCase() === email.toLowerCase())) return 'owner';
  }
  const staff = await adminDb.doc(`admins/${uid}`).get();
  if (!staff.exists || staff.get('active') !== true) return null;
  const role = staff.get('role');
  return role === 'owner' || role === 'manager' || role === 'frontdesk' || role === 'housekeeping'
    ? role
    : null;
}

async function canManageBookings(uid: string, email?: string): Promise<boolean> {
  const role = await getStaffRole(uid, email);
  return role === 'owner' || role === 'manager' || role === 'frontdesk';
}

async function canManageInventory(uid: string, email?: string): Promise<boolean> {
  const role = await getStaffRole(uid, email);
  return role === 'owner' || role === 'manager';
}

bookingsRouter.post('/', async (req, res) => {
  const parsed = createSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'invalid_request', details: parsed.error.flatten() });
    return;
  }
  try {
    const result = await createGuestBooking(firestoreBookingStore, parsed.data);
    res.status(result.status).json(result.body);
  } catch (error) {
    console.error('Guest booking failed', error);
    res.status(502).json({ error: 'booking_unavailable' });
  }
});

const lookupSchema = z.object({
  bookingRef: z.string().trim().min(3).max(40),
  email: z.string().trim().email().max(180),
});

/** A guest finds their own booking again with the reference and the email they booked with. */
bookingsRouter.post('/lookup', async (req, res) => {
  const parsed = lookupSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'invalid_request', details: parsed.error.flatten() });
    return;
  }
  const result = await lookupGuestBooking(firestoreBookingStore, parsed.data);
  res.status(result.status).json(result.body);
});

bookingsRouter.post('/:bookingId/cancel', requireFirebaseAuth, async (req: AuthRequest, res) => {
  const user = req.user;
  if (!user || !(await canManageBookings(user.uid, user.email))) {
    res.status(403).json({ error: 'admin_only' });
    return;
  }
  const result = await cancelBooking(firestoreBookingStore, req.params.bookingId);
  res.status(result.status).json(result.body);
});

const blockSchema = z.object({
  roomId: z.string().min(1).max(128),
  from: z.string().refine(isValidCalendarDate, 'Invalid calendar date'),
  to: z.string().refine(isValidCalendarDate, 'Invalid calendar date'),
  reason: z.string().trim().max(120).optional(),
}).refine((value) => value.from < value.to, {
  message: 'End date must be after start date',
  path: ['to'],
});

/** Maintenance blocks, staff only, written with the same transaction as a booking. */
bookingsRouter.post('/admin/availability/block', requireFirebaseAuth, async (req: AuthRequest, res) => {
  const user = req.user;
  if (!user || !(await canManageInventory(user.uid, user.email))) {
    res.status(403).json({ error: 'admin_only' });
    return;
  }
  const parsed = blockSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'invalid_request', details: parsed.error.flatten() });
    return;
  }
  const result = await blockRoomNights(firestoreBookingStore, parsed.data);
  res.status(result.status).json(result.body);
});

bookingsRouter.post('/admin/availability/release', requireFirebaseAuth, async (req: AuthRequest, res) => {
  const user = req.user;
  if (!user || !(await canManageInventory(user.uid, user.email))) {
    res.status(403).json({ error: 'admin_only' });
    return;
  }
  const parsed = blockSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'invalid_request', details: parsed.error.flatten() });
    return;
  }
  const result = await releaseRoomNights(firestoreBookingStore, parsed.data);
  res.status(result.status).json(result.body);
});

