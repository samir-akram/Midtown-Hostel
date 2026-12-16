import { Router } from 'express';
import { z } from 'zod';
import { requireFirebaseAuth, type AuthRequest } from '../middleware/security.ts';
import { OPENAPI_SPEC, SWAGGER_HTML } from '../docs/openapi.ts';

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
  checkIn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  checkOut: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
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

apiRouter.post('/bookings/quote', (req, res) => {
  const parsed = quoteSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid quote request', details: parsed.error.flatten() });
    return;
  }

  const { roomId, checkIn, checkOut, extras } = parsed.data;
  const room = ROOM_RATES_USD[roomId];
  if (!room) {
    res.status(404).json({ error: 'Room not found' });
    return;
  }

  const startMs = Date.parse(checkIn);
  const endMs = Date.parse(checkOut);
  const nights = Math.round((endMs - startMs) / (1000 * 60 * 60 * 24));
  if (!Number.isFinite(nights) || nights < 1 || nights > 90) {
    res.status(400).json({ error: 'Stay must be between 1 and 90 nights' });
    return;
  }

  const roomSubtotalUsd = room.basePriceUsd * nights;
  const extrasTotalUsd = extras.reduce((sum, key) => sum + (EXTRAS_USD[key] ?? 0), 0);
  const totalUsd = roomSubtotalUsd + extrasTotalUsd;
  // A rate belongs in configuration, not in code: a hardcoded rate is wrong the moment
  // the market moves. Set EGP_PER_USD in the environment.
  const egpPerUsd = Number(process.env.EGP_PER_USD) || 50;

  res.json({
    roomId,
    roomName: room.name,
    nights,
    roomSubtotalUsd,
    extrasTotalUsd,
    totalUsd,
    totalEgp: totalUsd * egpPerUsd,
    currencyRate: egpPerUsd,
  });
});

apiRouter.post('/contact', (req, res) => {
  const parsed = contactSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid inquiry fields', details: parsed.error.flatten() });
    return;
  }

  const referenceId = `INQ-${Date.now().toString(36).toUpperCase()}`;
  // There is no inquiry store behind this endpoint, so it must not claim the message was
  // logged. It goes to the server log with its reference id and nothing else.
  console.log(
    `[inquiry ${referenceId}] ${parsed.data.name} <${parsed.data.email}> ${parsed.data.subject}`
  );
  res.status(201).json({
    accepted: true,
    referenceId,
    message: `Inquiry ${referenceId} received. New Midtown reception will reply by email.`,
  });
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
