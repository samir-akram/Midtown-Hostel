import { Router } from 'express';
import { z } from 'zod';
import { adminAuth, requireFirebaseAuth, type AuthRequest } from '../middleware/security.ts';
import { getPaymentProvider, getPaymentStore } from '../payments/index.ts';
import { handleWebhook, startCheckout } from '../payments/service.ts';

/**
 * Payment routes.
 *
 * The webhook is the only place a booking becomes paid, and it is mounted with a raw body
 * parser in server/app.ts so the signature is computed over the exact bytes XPay sent.
 */
export const paymentsRouter = Router();

const checkoutSchema = z.object({
  bookingId: z.string().min(1).max(128),
});

function siteBase(): string {
  return (process.env.PUBLIC_SITE_URL?.trim() || 'http://localhost:3000').replace(/\/$/, '');
}

/** Open a hosted XPay checkout session. Amounts come from the booking document. */
/**
 * Opening a checkout session.
 *
 * A guest who booked without an account has no token, so this route cannot demand one.
 * It authorizes on the booking instead: a booking that belongs to a user still requires
 * that user's token, and a guest booking (userId null, still unpaid) can be checked out
 * by whoever holds its id.
 */
paymentsRouter.post('/checkout', async (req: AuthRequest, res) => {
  const parsed = checkoutSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'invalid_request', details: parsed.error.flatten() });
    return;
  }

  const store = getPaymentStore();
  const booking = await store.getBooking(parsed.data.bookingId);
  if (!booking) {
    res.status(404).json({ error: 'unknown_booking' });
    return;
  }
  if (booking.userId) {
    const header = req.headers.authorization;
    if (!header?.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Unauthorized: Missing Bearer token' });
      return;
    }
    try {
      const decoded = await adminAuth.verifyIdToken(header.slice('Bearer '.length).trim());
      if (decoded.uid !== booking.userId) {
        res.status(403).json({ error: 'not_your_booking' });
        return;
      }
    } catch {
      res.status(401).json({ error: 'Unauthorized: Invalid token' });
      return;
    }
  } else if (booking.paymentStatus === 'paid') {
    res.status(409).json({ error: 'already_paid' });
    return;
  }

  try {
    const result = await startCheckout({
      provider: getPaymentProvider(),
      store: getPaymentStore(),
      bookingId: parsed.data.bookingId,
      userId: req.user?.uid ?? '',
      // XPay substitutes {CHECKOUT_SESSION_ID} on the redirect back to us.
      returnUrl: `${siteBase()}/?payment=return&session={CHECKOUT_SESSION_ID}#my-stays`,
      cancelUrl: `${siteBase()}/?payment=cancelled#my-stays`,
    });
    res.status(result.status).json(result.body);
  } catch (error) {
    console.error('Checkout creation failed', error);
    res.status(502).json({ error: 'checkout_unavailable' });
  }
});

/** XPay callback. No auth: the signature is the authentication. */
paymentsRouter.post('/webhook', async (req, res) => {
  const rawBody = Buffer.isBuffer(req.body) ? req.body.toString('utf8') : String(req.body ?? '');
  const outcome = await handleWebhook({
    provider: getPaymentProvider(),
    store: getPaymentStore(),
    headers: req.headers as Record<string, string | string[] | undefined>,
    rawBody,
  });
  res.status(outcome.status).json(outcome.body);
});

/** Payment state for one session, for the guest's return page. */
paymentsRouter.get('/status/:sessionId', requireFirebaseAuth, async (req: AuthRequest, res) => {
  const store = getPaymentStore();
  const booking = await store.getBookingBySession(req.params.sessionId);
  if (!booking) {
    res.status(404).json({ error: 'unknown_session' });
    return;
  }
  if (booking.userId !== req.user?.uid) {
    res.status(403).json({ error: 'not_your_booking' });
    return;
  }
  res.json({
    bookingId: booking.id,
    bookingRef: booking.bookingRef,
    paymentStatus: booking.paymentStatus,
    status: booking.status,
  });
});
