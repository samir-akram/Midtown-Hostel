import { Router } from 'express';
import { z } from 'zod';
import { adminDb, requireFirebaseAuth, type AuthRequest } from '../middleware/security.ts';
import { firestoreBookingStore } from '../bookings/firestoreStore.ts';
import { cancelBooking, createGuestBooking } from '../bookings/service.ts';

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
  guestsCount: z.number().int().min(1).max(8).optional(),
  extras: z.array(z.string().max(64)).max(10).optional(),
});

async function isAdminUid(uid: string, email?: string): Promise<boolean> {
  if (email) {
    const cfg = await adminDb.doc('config/admin').get();
    const owners: string[] = Array.isArray(cfg.get('owners')) ? cfg.get('owners') : [];
    if (owners.some((owner) => owner.toLowerCase() === email.toLowerCase())) return true;
  }
  const staff = await adminDb.doc(`admins/${uid}`).get();
  return staff.exists && staff.get('active') === true;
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

bookingsRouter.post('/:bookingId/cancel', requireFirebaseAuth, async (req: AuthRequest, res) => {
  const user = req.user;
  if (!user || !(await isAdminUid(user.uid, user.email))) {
    res.status(403).json({ error: 'admin_only' });
    return;
  }
  const result = await cancelBooking(firestoreBookingStore, req.params.bookingId);
  res.status(result.status).json(result.body);
});
