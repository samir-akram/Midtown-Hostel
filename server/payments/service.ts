import {
  AMOUNT_TOLERANCE_MINOR_UNITS,
  expectedChargeMinorUnits,
  type PaymentProvider,
} from './provider.ts';
import type { PaymentStore } from './store.ts';

/**
 * The provider-independent payment flow.
 *
 * Order matters and is the whole security argument:
 *   1. verify the signature on the raw body   (nothing is trusted before this)
 *   2. claim the event id                     (replays are no-ops)
 *   3. find the booking the event points at   (unknown bookings are refused)
 *   4. reconcile the amount against the booking's own stored total
 *   5. only then write the paid state
 *
 * The browser never reaches step 5: it can only ask the server to open a session, and the
 * Firestore rules do not let it write paymentStatus at all.
 */

export interface WebhookOutcome {
  status: number;
  body: Record<string, unknown>;
}

export interface HandleWebhookInput {
  provider: PaymentProvider;
  store: PaymentStore;
  headers: Record<string, string | string[] | undefined>;
  rawBody: string;
  nowSeconds?: number;
}

function storageFailureOutcome(error: unknown, eventId: string): WebhookOutcome {
  const code = error instanceof Error ? error.message : '';
  if (code === 'duplicate_event') return { status: 200, body: { ok: true, duplicate: true, eventId } };
  if (code === 'terminal_booking') return { status: 409, body: { error: 'booking_not_payable', eventId } };
  if (code === 'session_mismatch') return { status: 409, body: { error: 'session_mismatch', eventId } };
  throw error;
}

export async function handleWebhook(input: HandleWebhookInput): Promise<WebhookOutcome> {
  const { provider, store } = input;

  // 1. Signature first, and fail closed when the provider has no secret at all.
  const verification = provider.verifyWebhook(input.headers, input.rawBody, input.nowSeconds);
  if (!verification.ok) {
    return {
      status: verification.reason === 'not_configured' ? 503 : 400,
      body: { error: 'signature_rejected', reason: verification.reason },
    };
  }
  const event = verification.event;

  // Test-mode events must never settle a real booking, and live events must never arrive
  // while the integration is configured for tests.
  const expectLive = process.env.PAYMENTS_LIVE_MODE === 'true';
  if (event.livemode !== expectLive) {
    return { status: 400, body: { error: 'mode_mismatch', livemode: event.livemode } };
  }

  const bookingId = event.metadata.bookingId;
  if (!bookingId) {
    return { status: 400, body: { error: 'missing_booking_reference' } };
  }

  // 3. The booking must exist.
  const booking = await store.getBooking(bookingId);
  if (!booking) {
    return { status: 404, body: { error: 'unknown_booking' } };
  }

  // A session that belongs to a different booking must not settle this one.
  if (booking.paymentSessionId && booking.paymentSessionId !== event.sessionId) {
    return { status: 409, body: { error: 'session_mismatch' } };
  }

  if (event.type === 'payment.failed') {
    try {
      await store.markFailed({ bookingId, eventId: event.eventId, sessionId: event.sessionId, reason: 'provider_reported_failure' });
      return { status: 200, body: { ok: true, paid: false, eventId: event.eventId } };
    } catch (error) { return storageFailureOutcome(error, event.eventId); }
  }

  // 4. Reconcile against the booking's own total, in the site's charge currency.
  const context = await store.getChargeContext();
  const currency = event.currency ?? context.chargeCurrency;
  const expected = expectedChargeMinorUnits({
    totalUsd: booking.totalUsd,
    egpPerUsd: context.egpPerUsd,
    chargeCurrency: currency,
  });
  const actual = event.amountMinorUnits;
  if (actual === null || Math.abs(actual - expected) > AMOUNT_TOLERANCE_MINOR_UNITS) {
    try {
      await store.markAmountMismatch({
        bookingId, eventId: event.eventId, sessionId: event.sessionId, expectedMinorUnits: expected, actualMinorUnits: actual,
      });
    } catch (error) { return storageFailureOutcome(error, event.eventId); }
    return {
      status: 409,
      body: { error: 'amount_mismatch', expectedMinorUnits: expected, actualMinorUnits: actual },
    };
  }

  // Settlement and event idempotency are committed together by the store.
  try {
    await store.markPaid({
      bookingId: booking.id,
      provider: provider.name,
      sessionId: event.sessionId,
      eventId: event.eventId,
      amountMinorUnits: actual,
      currency,
    });
    return { status: 200, body: { ok: true, paid: true, eventId: event.eventId } };
  } catch (error) {
    return storageFailureOutcome(error, event.eventId);
  }
}

export interface StartCheckoutInput {
  provider: PaymentProvider;
  store: PaymentStore;
  bookingId: string;
  userId: string;
  returnUrl: string;
  cancelUrl: string;
}

export interface StartCheckoutResult {
  status: number;
  body: Record<string, unknown>;
}

/**
 * Open a hosted checkout session for a booking. Amounts come from the booking document,
 * never from the request, so a crafted client cannot choose what it pays.
 */
export async function startCheckout(input: StartCheckoutInput): Promise<StartCheckoutResult> {
  const { provider, store } = input;

  if (!provider.isConfigured()) {
    // Fail closed and say so plainly: the client shows "payment unavailable" instead of
    // pretending to charge.
    return { status: 503, body: { error: 'payments_not_configured' } };
  }

  const booking = await store.getBooking(input.bookingId);
  if (!booking) return { status: 404, body: { error: 'unknown_booking' } };
  if (booking.userId !== input.userId) return { status: 403, body: { error: 'not_your_booking' } };
  if (booking.paymentStatus === 'paid') {
    return { status: 409, body: { error: 'already_paid' } };
  }
  if (!['pending', 'confirmed'].includes(booking.status)) {
    return { status: 409, body: { error: 'booking_not_payable' } };
  }
  if (booking.paymentStatus === 'awaiting_payment' && booking.paymentSessionId) {
    return { status: 409, body: { error: 'checkout_already_open' } };
  }

  const context = await store.getChargeContext();
  const amountMinorUnits = expectedChargeMinorUnits({
    totalUsd: booking.totalUsd,
    egpPerUsd: context.egpPerUsd,
    chargeCurrency: context.chargeCurrency,
  });

  const session = await provider.createCheckoutSession({
    bookingId: booking.id,
    bookingRef: booking.bookingRef,
    amountMinorUnits,
    currency: context.chargeCurrency,
    description: `New Midtown Cairo reservation ${booking.bookingRef}`,
    returnUrl: input.returnUrl,
    cancelUrl: input.cancelUrl,
    metadata: { bookingId: booking.id, bookingRef: booking.bookingRef },
  });

  await store.attachSession({
    bookingId: booking.id,
    provider: provider.name,
    sessionId: session.id,
  });

  return { status: 200, body: { sessionId: session.id, url: session.url, amountMinorUnits } };
}
