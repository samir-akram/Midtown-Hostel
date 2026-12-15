import { Router } from 'express';
import { z } from 'zod';
import { requireFirebaseAuth, type AuthRequest } from '../middleware/security.ts';
import { getPaymentProvider, getPaymentStore } from '../payments/index.ts';
import { handleWebhook, startCheckout } from '../payments/service.ts';
import { buildSignatureHeader } from '../payments/sandbox.ts';

/**
 * Payment routes.
 *
 * The webhook is the only place a booking becomes paid, and it is mounted with a raw body
 * parser in server/app.ts so the signature is computed over the exact bytes received.
 */
export const paymentsRouter = Router();

const checkoutSchema = z.object({
  bookingId: z.string().min(1).max(128),
});

function siteBase(): string {
  return (process.env.PUBLIC_SITE_URL?.trim() || 'http://localhost:3000').replace(/\/$/, '');
}

/** Open a hosted checkout session. Server-side amounts, authenticated caller. */
paymentsRouter.post('/checkout', requireFirebaseAuth, async (req: AuthRequest, res) => {
  const parsed = checkoutSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'invalid_request', details: parsed.error.flatten() });
    return;
  }

  try {
    const result = await startCheckout({
      provider: getPaymentProvider(),
      store: getPaymentStore(),
      bookingId: parsed.data.bookingId,
      userId: req.user?.uid ?? '',
      returnUrl: `${siteBase()}/?payment=return&session={CHECKOUT_SESSION_ID}#my-stays`,
      cancelUrl: `${siteBase()}/?payment=cancelled#my-stays`,
    });
    res.status(result.status).json(result.body);
  } catch (error) {
    console.error('Checkout creation failed', error);
    res.status(502).json({ error: 'checkout_unavailable' });
  }
});

/** Provider callback. No auth: the signature is the authentication. */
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

// ---------------------------------------------------------------------------
// Sandbox provider surface. Only mounted when the sandbox provider is active.
// It exists so the whole loop (create, pay, signed callback, paid booking) can be
// exercised in production without a vendor account.
// ---------------------------------------------------------------------------

paymentsRouter.get('/sandbox/checkout/:sessionId', (req, res) => {
  const { sessionId } = req.params;
  const bookingRef = String(req.query.booking ?? '');
  const amount = String(req.query.amount ?? '');
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.send(`<!doctype html>
<html lang="en"><head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Sandbox payment — New Midtown</title>
<style>
 body{font-family:system-ui,-apple-system,Segoe UI,sans-serif;background:#f8f7f4;color:#141b1d;display:flex;min-height:100vh;align-items:center;justify-content:center;margin:0}
 .card{background:#fff;border:1px solid #e3dfd6;border-radius:14px;padding:28px;max-width:420px;width:100%;box-shadow:0 1px 2px rgba(0,0,0,.04)}
 h1{font-size:20px;margin:0 0 6px} p{color:#586366;font-size:14px;margin:0 0 18px}
 code{background:#efede7;padding:2px 6px;border-radius:4px;font-size:12px}
 button{width:100%;background:#0f3d3e;color:#fff;border:0;border-radius:9px;padding:12px;font-size:15px;cursor:pointer}
 button.secondary{background:transparent;color:#586366;border:1px solid #e3dfd6;margin-top:8px}
 .note{font-size:11px;color:#8a9497;margin-top:14px}
</style></head>
<body><div class="card">
 <h1>Sandbox payment</h1>
 <p>Reservation <strong>${bookingRef || 'unknown'}</strong>${amount ? ` · ${amount}` : ''}</p>
 <p>Session <code>${sessionId}</code>. No card is charged. This page signs a real webhook
 and posts it to the same handler a payment provider uses.</p>
 <form method="POST" action="/api/payments/sandbox/pay/${sessionId}">
   <input type="hidden" name="bookingRef" value="${bookingRef}" />
   <button type="submit">Pay now (sandbox)</button>
 </form>
 <form method="POST" action="/api/payments/sandbox/pay/${sessionId}">
   <input type="hidden" name="bookingRef" value="${bookingRef}" />
   <input type="hidden" name="outcome" value="failed" />
   <button class="secondary" type="submit">Simulate a declined payment</button>
 </form>
 <p class="note">Test mode only. Nothing here can charge a card.</p>
</div></body></html>`);
});

paymentsRouter.post('/sandbox/pay/:sessionId', async (req, res) => {
  const provider = getPaymentProvider();
  if (provider.name !== 'sandbox') {
    res.status(404).json({ error: 'not_found' });
    return;
  }
  const secret = process.env.PAYMENTS_SANDBOX_SECRET?.trim();
  if (!secret) {
    res.status(503).json({ error: 'payments_not_configured' });
    return;
  }

  const { sessionId } = req.params;
  const store = getPaymentStore();
  const booking = await store.getBookingBySession(sessionId);
  if (!booking) {
    res.status(404).json({ error: 'unknown_session' });
    return;
  }

  const context = await store.getChargeContext();
  const amountMinorUnits = Math.round(
    (context.chargeCurrency === 'EGP' ? booking.totalUsd * context.egpPerUsd : booking.totalUsd) * 100
  );
  const outcome = req.body?.outcome === 'failed' ? 'payment.failed' : 'payment.completed';
  const event = {
    id: `evt_sandbox_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
    type: outcome,
    livemode: false,
    data: {
      object: {
        id: sessionId,
        amount: amountMinorUnits,
        currency: context.chargeCurrency,
        metadata: { bookingId: booking.id, bookingRef: booking.bookingRef },
      },
    },
  };
  const rawBody = JSON.stringify(event);
  const header = buildSignatureHeader(secret, rawBody);

  // Feed it through the very same handler a real provider hits, so the sandbox cannot
  // take a shortcut that production would not have.
  const result = await handleWebhook({
    provider,
    store,
    headers: { 'x-sandbox-signature': header },
    rawBody,
  });

  const back = `${siteBase()}/?payment=${result.body.paid ? 'return' : 'failed'}&session=${encodeURIComponent(
    sessionId
  )}#my-stays`;
  res.redirect(303, back);
});
