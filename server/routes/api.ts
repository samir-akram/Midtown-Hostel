import { Router } from 'express';
import { z } from 'zod';
import { requireFirebaseAuth, type AuthRequest, adminDb } from '../middleware/security.ts';
import { OPENAPI_SPEC, SWAGGER_HTML } from '../docs/openapi.ts';
import { isValidCalendarDate, nightsBetween, priceStay } from '../bookings/service.ts';

const ROOM_RATES_USD: Record<string, { name: string; basePriceUsd: number }> = {
  'room-budget-single': { name: 'Budget Single Room', basePriceUsd: 28 },
  'room-deluxe-single-fireplace': { name: 'Deluxe Single Room with Fireplace & Balcony', basePriceUsd: 39 },
  'room-deluxe-double-balcony': { name: 'Deluxe Double Room with Balcony', basePriceUsd: 52 },
  'room-twin-city-view': { name: 'Twin Room with City View', basePriceUsd: 48 },
  'room-twin-balcony': { name: 'Twin Room with Balcony', basePriceUsd: 54 },
  'room-triple-balcony': { name: 'Triple Room with Balcony & City View', basePriceUsd: 68 },
  'room-luxury-quadruple': { name: 'Luxury Quadruple Room', basePriceUsd: 84 },
};

const EXTRAS_USD: Record<string, number> = {
  airport_pickup: 22,
  pyramids_tour: 55,
  late_checkout: 15,
  nile_felucca: 25,
};

const quoteSchema = z.object({
  roomId: z.string().min(1).max(128),
  checkIn: z.string().refine(isValidCalendarDate, 'Invalid calendar date'),
  checkOut: z.string().refine(isValidCalendarDate, 'Invalid calendar date'),
  guestsCount: z.number().int().min(1).max(10).optional().default(1),
  extras: z.array(z.string().max(64)).max(10).optional().default([]),
});

const contactSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(180),
  phone: z.string().trim().max(40).optional().default(''),
  subject: z.string().trim().min(2).max(140),
  message: z.string().trim().min(5).max(1500),
});

export const apiRouter = Router();

apiRouter.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    property: 'New Midtown Cairo',
    timestamp: new Date().toISOString(),
  });
});

apiRouter.get('/hotel-info', (_req, res) => {
  res.json({
    name: 'New Midtown',
    address: '8 Gawad Housny, 4th Floor, 11613 Cairo, Egypt',
    phones: ['+20 2 23900304', '+20 1 017092217'],
    checkIn: '15:00',
    checkOut: '11:00',
    rooms: Object.entries(ROOM_RATES_USD).map(([id, info]) => ({ id, ...info })),
  });
});

apiRouter.post('/bookings/quote', async (req, res) => {
  const parsed = quoteSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid quote request', details: parsed.error.flatten() });
    return;
  }

  const { roomId, checkIn, checkOut, guestsCount, extras } = parsed.data;
  if (new Set(extras).size !== extras.length || extras.some((key) => !Object.prototype.hasOwnProperty.call(EXTRAS_USD, key))) {
    res.status(400).json({ error: 'Invalid extras' });
    return;
  }
  const nights = nightsBetween(checkIn, checkOut);
  if (checkIn < new Date().toISOString().slice(0, 10)) {
    res.status(400).json({ error: 'Check-in cannot be in the past' });
    return;
  }
  if (nights < 1 || nights > 90) {
    res.status(400).json({ error: 'Stay must be between 1 and 90 nights' });
    return;
  }

  try {
    const roomSnap = await adminDb.collection('rooms').doc(roomId).get();
    if (!roomSnap.exists) {
      res.status(404).json({ error: 'Room not found' });
      return;
    }
    const roomData = roomSnap.data() ?? {};
    const maxGuests = Number(roomData.maxGuests ?? 0);
    if (!['available', 'occupied'].includes(String(roomData.status ?? '')) || maxGuests < 1) {
      res.status(409).json({ error: 'Room unavailable' });
      return;
    }
    if (guestsCount > maxGuests) {
      res.status(400).json({ error: 'Guest count exceeds room capacity', maxGuests });
      return;
    }
    const settingsSnap = await adminDb.collection('siteContent').doc('main').get();
    const settings = settingsSnap.data() ?? {};
    const basePriceUsd = Number(roomData.basePriceUsd ?? 0);
    const seasonalMultiplier = Number(settings.seasonalMultiplier ?? 1);
    const egpPerUsd = Number(settings.egpPerUsd ?? process.env.EGP_PER_USD ?? 50);
    if (!Number.isFinite(basePriceUsd) || basePriceUsd <= 0 || !Number.isFinite(seasonalMultiplier) || seasonalMultiplier <= 0 || !Number.isFinite(egpPerUsd) || egpPerUsd <= 0) {
      res.status(503).json({ error: 'Pricing is not configured' });
      return;
    }
    const quote = priceStay({ basePriceUsd, seasonalMultiplier, nights, extras });
    res.json({
      roomId,
      roomName: String(roomData.nameEn ?? ''),
      nights,
      ...quote,
      totalEgp: quote.totalUsd * egpPerUsd,
      currencyRate: egpPerUsd,
    });
  } catch (error) {
    console.error('Quote generation failed', error);
    res.status(503).json({ error: 'quote_unavailable' });
  }
});

apiRouter.post('/contact', async (req, res) => {
  const parsed = contactSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid inquiry fields', details: parsed.error.flatten() });
    return;
  }

  try {
    const inquiryRef = adminDb.collection('contactInquiries').doc();
    await inquiryRef.create({
      name: parsed.data.name,
      email: parsed.data.email,
      phone: parsed.data.phone || null,
      subject: parsed.data.subject,
      message: parsed.data.message,
      status: 'received',
      deliveryStatus: 'not_configured',
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    res.status(201).json({
      accepted: true,
      referenceId: inquiryRef.id,
      deliveryStatus: 'not_configured',
      message: `Your inquiry was received and saved (reference ${inquiryRef.id}). Reception will review it.`,
    });
  } catch (error) {
    console.error('Contact inquiry persistence failed', error);
    res.status(503).json({ error: 'inquiry_unavailable' });
  }
});

/** Reception inbox API: only active owner/manager/frontdesk staff may read inquiries. */
apiRouter.get('/contact-inquiries', requireFirebaseAuth, async (req: AuthRequest, res) => {
  const user = req.user;
  if (!user) {
    res.status(401).json({ error: 'unauthorized' });
    return;
  }

  try {
    const [staff, config] = await Promise.all([
      adminDb.doc(`admins/${user.uid}`).get(),
      adminDb.doc('config/admin').get(),
    ]);
    const ownerEmails: string[] = Array.isArray(config.get('owners')) ? config.get('owners') : [];
    const isOwner = Boolean(user.email && ownerEmails.some((email) => email.toLowerCase() === user.email!.toLowerCase()));
    const role = staff.get('role');
    const canRead = isOwner || (
      staff.exists && staff.get('active') === true &&
      (role === 'owner' || role === 'manager' || role === 'frontdesk')
    );
    if (!canRead) {
      res.status(403).json({ error: 'forbidden' });
      return;
    }

    const snapshot = await adminDb.collection('contactInquiries').orderBy('createdAt', 'desc').limit(100).get();
    res.json({
      items: snapshot.docs.map((document) => {
        const data = document.data();
        const createdAt = data.createdAt && typeof data.createdAt.toDate === 'function'
          ? data.createdAt.toDate().toISOString()
          : null;
        return {
          id: document.id,
          name: data.name,
          email: data.email,
          phone: data.phone ?? null,
          subject: data.subject,
          message: data.message,
          status: data.status,
          createdAt,
        };
      }),
    });
  } catch (error) {
    console.error('Contact inbox retrieval failed', error);
    res.status(503).json({ error: 'contact_inbox_unavailable' });
  }
});

apiRouter.get('/auth/session', requireFirebaseAuth, (req: AuthRequest, res) => {
  res.json({
    uid: req.user?.uid,
    email: req.user?.email ?? null,
    emailVerified: req.user?.email_verified ?? false,
  });
});

apiRouter.get('/openapi.json', (_req, res) => {
  res.json(OPENAPI_SPEC);
});

apiRouter.get('/docs', (_req, res) => {
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.send(SWAGGER_HTML);
});
