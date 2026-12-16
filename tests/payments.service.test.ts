import { describe, expect, test, beforeEach, afterAll } from 'bun:test';
import { XPayProvider } from '../server/payments/xpay.ts';
import { MemoryPaymentStore } from '../server/payments/store.ts';
import { handleWebhook, startCheckout } from '../server/payments/service.ts';
import { buildSignatureHeader } from './helpers/sign.ts';

const SECRET = 'whsec_test_local_only';
const KEY = 'sk_test_local_only';
const ORIGINAL_SECRET = process.env.XPAY_WEBHOOK_SECRET;
const ORIGINAL_KEY = process.env.XPAY_SECRET_KEY;
const NOW = 1730000000;

const fakeFetch = (async () =>
  new Response(JSON.stringify({ id: 'cs_test_stub', url: 'https://checkout.xpay.app/c/cs_test_stub' }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  })) as unknown as typeof fetch;

function makeStore() {
  const store = new MemoryPaymentStore();
  store.bookings.set('bkg_1', {
    id: 'bkg_1',
    bookingRef: 'NMC-ABC123',
    userId: 'uid_guest',
    totalUsd: 130,
    status: 'pending',
    paymentStatus: 'awaiting_payment',
    paymentSessionId: 'cs_test_1',
    paymentProvider: 'xpay',
  });
  return store;
}

/**
 * A booking with no checkout open yet. makeStore() deliberately holds an open session
 * because the webhook tests need one, and the store now refuses to open a second
 * checkout on the same booking, so the "start a checkout" tests need their own fixture.
 */
function storeReadyForCheckout() {
  const store = makeStore();
  const booking = store.bookings.get('bkg_1');
  if (booking) {
    booking.paymentStatus = 'pending';
    booking.paymentSessionId = undefined;
    booking.paymentProvider = undefined;
  }
  return store;
}

function signed(
  body: Record<string, unknown>,
  options: { secret?: string; timestamp?: number } = {}
) {
  const rawBody = JSON.stringify(body);
  const header = buildSignatureHeader(options.secret ?? SECRET, rawBody, options.timestamp ?? NOW);
  return { rawBody, headers: { 'xpay-signature': header } };
}

function completedEvent(overrides: { id?: string; amount?: number; bookingId?: string } = {}) {
  return {
    id: overrides.id ?? 'evt_1',
    type: 'checkout.session.completed',
    livemode: false,
    data: {
      object: {
        id: 'cs_test_1',
        paymentStatus: 'paid',
        amountTotal: overrides.amount ?? 650000,
        currency: 'EGP',
        metadata: {
          bookingId: overrides.bookingId ?? 'bkg_1',
          bookingRef: 'NMC-ABC123',
        },
      },
    },
  };
}

beforeEach(() => {
  process.env.XPAY_WEBHOOK_SECRET = SECRET;
  process.env.XPAY_SECRET_KEY = KEY;
});

afterAll(() => {
  if (ORIGINAL_SECRET === undefined) delete process.env.XPAY_WEBHOOK_SECRET;
  else process.env.XPAY_WEBHOOK_SECRET = ORIGINAL_SECRET;
  if (ORIGINAL_KEY === undefined) delete process.env.XPAY_SECRET_KEY;
  else process.env.XPAY_SECRET_KEY = ORIGINAL_KEY;
});

describe('webhook flow', () => {
  test('a verified, reconciled callback marks the booking paid', async () => {
    const store = makeStore();
    const { rawBody, headers } = signed(completedEvent());
    const result = await handleWebhook({
      provider: new XPayProvider({ fetchImpl: fakeFetch }),
      store,
      headers,
      rawBody,
      nowSeconds: NOW,
    });

    expect(result.status).toBe(200);
    expect(result.body).toMatchObject({ ok: true, paid: true });
    const booking = await store.getBooking('bkg_1');
    expect(booking?.paymentStatus).toBe('paid');
    expect(booking?.status).toBe('confirmed');
  });

  test('a bad signature is rejected and nothing is written', async () => {
    const store = makeStore();
    const { rawBody, headers } = signed(completedEvent(), { secret: 'wrong-secret' });
    const result = await handleWebhook({
      provider: new XPayProvider({ fetchImpl: fakeFetch }),
      store,
      headers,
      rawBody,
      nowSeconds: NOW,
    });

    expect(result.status).toBe(400);
    expect(result.body).toMatchObject({ error: 'signature_rejected', reason: 'bad_signature' });
    const booking = await store.getBooking('bkg_1');
    expect(booking?.paymentStatus).toBe('awaiting_payment');
    expect(store.log).toHaveLength(0);
  });

  test('a stale delivery is rejected', async () => {
    const store = makeStore();
    const { rawBody, headers } = signed(completedEvent(), { timestamp: NOW - 600 });
    const result = await handleWebhook({
      provider: new XPayProvider({ fetchImpl: fakeFetch }),
      store,
      headers,
      rawBody,
      nowSeconds: NOW,
    });

    expect(result.status).toBe(400);
    expect(result.body).toMatchObject({ reason: 'stale_timestamp' });
    expect((await store.getBooking('bkg_1'))?.paymentStatus).toBe('awaiting_payment');
  });

  test('an amount that does not match the booking is refused', async () => {
    const store = makeStore();
    const { rawBody, headers } = signed(completedEvent({ amount: 100 }));
    const result = await handleWebhook({
      provider: new XPayProvider({ fetchImpl: fakeFetch }),
      store,
      headers,
      rawBody,
      nowSeconds: NOW,
    });

    expect(result.status).toBe(409);
    expect(result.body).toMatchObject({ error: 'amount_mismatch', expectedMinorUnits: 650000 });
    const booking = await store.getBooking('bkg_1');
    expect(booking?.paymentStatus).toBe('amount_mismatch');
    expect(booking?.status).toBe('cancelled');
  });

  test('an unknown booking is refused', async () => {
    const store = makeStore();
    const { rawBody, headers } = signed(completedEvent({ bookingId: 'bkg_missing' }));
    const result = await handleWebhook({
      provider: new XPayProvider({ fetchImpl: fakeFetch }),
      store,
      headers,
      rawBody,
      nowSeconds: NOW,
    });

    expect(result.status).toBe(404);
    expect(result.body).toMatchObject({ error: 'unknown_booking' });
  });

  test('a replayed event id is a no-op the second time', async () => {
    const store = makeStore();
    const first = signed(completedEvent({ id: 'evt_replay' }));
    const provider = new XPayProvider();

    const one = await handleWebhook({ provider, store, ...first, nowSeconds: NOW });
    expect(one.status).toBe(200);
    const paidLog = [...store.log];

    const two = await handleWebhook({ provider, store, ...first, nowSeconds: NOW });
    expect(two.status).toBe(200);
    expect(two.body).toMatchObject({ duplicate: true });
    // Nothing was written a second time.
    expect(store.log).toEqual(paidLog);
  });

  test('fails closed with 503 when no secret is configured', async () => {
    delete process.env.XPAY_WEBHOOK_SECRET;
    const store = makeStore();
    const { rawBody, headers } = signed(completedEvent());
    const result = await handleWebhook({
      provider: new XPayProvider({ fetchImpl: fakeFetch }),
      store,
      headers,
      rawBody,
      nowSeconds: NOW,
    });

    expect(result.status).toBe(503);
    expect(result.body).toMatchObject({ error: 'signature_rejected', reason: 'not_configured' });
    expect((await store.getBooking('bkg_1'))?.paymentStatus).toBe('awaiting_payment');
  });

  test('a session that belongs to another booking is refused', async () => {
    const store = makeStore();
    const body = completedEvent();
    // Same booking, different session id.
    (body.data.object as { id: string }).id = 'cs_test_other';
    const { rawBody, headers } = signed(body);
    const result = await handleWebhook({
      provider: new XPayProvider({ fetchImpl: fakeFetch }),
      store,
      headers,
      rawBody,
      nowSeconds: NOW,
    });

    expect(result.status).toBe(409);
    expect(result.body).toMatchObject({ error: 'session_mismatch' });
  });

  test('a live-mode event cannot settle a test booking', async () => {
    const store = makeStore();
    const body = { ...completedEvent(), livemode: true };
    const { rawBody, headers } = signed(body);
    const result = await handleWebhook({
      provider: new XPayProvider({ fetchImpl: fakeFetch }),
      store,
      headers,
      rawBody,
      nowSeconds: NOW,
    });

    expect(result.status).toBe(400);
    expect(result.body).toMatchObject({ error: 'mode_mismatch' });
  });

  test('a failed payment marks the booking failed, not paid', async () => {
    const store = makeStore();
    const body = { ...completedEvent(), type: 'checkout.session.async_payment_failed' };
    const { rawBody, headers } = signed(body);
    const result = await handleWebhook({
      provider: new XPayProvider({ fetchImpl: fakeFetch }),
      store,
      headers,
      rawBody,
      nowSeconds: NOW,
    });

    expect(result.status).toBe(200);
    expect(result.body).toMatchObject({ ok: true, paid: false });
    const booking = await store.getBooking('bkg_1');
    expect(booking?.paymentStatus).toBe('failed');
    // A failed payment now puts the nights back on sale in the same step, so the
    // booking itself is cancelled rather than left pending with a hold on the room.
    expect(booking?.status).toBe('cancelled');
  });
});

describe('starting a checkout', () => {
  test('amounts come from the booking, not the request', async () => {
    const store = storeReadyForCheckout();
    const result = await startCheckout({
      provider: new XPayProvider({ fetchImpl: fakeFetch }),
      store,
      bookingId: 'bkg_1',
      userId: 'uid_guest',
      returnUrl: 'https://example.test/?payment=return#my-stays',
      cancelUrl: 'https://example.test/?payment=cancelled#my-stays',
    });

    expect(result.status).toBe(200);
    expect(result.body.amountMinorUnits).toBe(650000);
    expect(String(result.body.sessionId)).toStartWith('cs_');
    expect((await store.getBooking('bkg_1'))?.paymentSessionId).toBe(String(result.body.sessionId));
  });

  test('does not create a second hosted checkout while one is already open', async () => {
    // The fixture has to start with no open session, otherwise the first call below is
    // the one that gets refused and the test proves nothing.
    const store = storeReadyForCheckout();
    const input = {
      provider: new XPayProvider({ fetchImpl: fakeFetch }),
      store,
      bookingId: 'bkg_1',
      userId: 'uid_guest',
      returnUrl: 'https://example.test/?payment=return#my-stays',
      cancelUrl: 'https://example.test/?payment=cancelled#my-stays',
    };
    const first = await startCheckout(input);
    const second = await startCheckout(input);
    expect(first.status).toBe(200);
    expect(second.status).toBe(409);
    expect(second.body).toMatchObject({ error: 'checkout_already_open' });
  });

  test('refuses another guest\'s booking', async () => {
    const store = makeStore();
    const result = await startCheckout({
      provider: new XPayProvider({ fetchImpl: fakeFetch }),
      store,
      bookingId: 'bkg_1',
      userId: 'uid_someone_else',
      returnUrl: 'https://example.test/',
      cancelUrl: 'https://example.test/',
    });
    expect(result.status).toBe(403);
  });

  test('refuses an unknown booking', async () => {
    const store = makeStore();
    const result = await startCheckout({
      provider: new XPayProvider({ fetchImpl: fakeFetch }),
      store,
      bookingId: 'bkg_missing',
      userId: 'uid_guest',
      returnUrl: 'https://example.test/',
      cancelUrl: 'https://example.test/',
    });
    expect(result.status).toBe(404);
  });

  test('refuses when payments are not configured', async () => {
    delete process.env.XPAY_WEBHOOK_SECRET;
    const store = makeStore();
    const result = await startCheckout({
      provider: new XPayProvider({ fetchImpl: fakeFetch }),
      store,
      bookingId: 'bkg_1',
      userId: 'uid_guest',
      returnUrl: 'https://example.test/',
      cancelUrl: 'https://example.test/',
    });
    expect(result.status).toBe(503);
    expect(result.body).toMatchObject({ error: 'payments_not_configured' });
  });

  test('refuses a booking that is already paid', async () => {
    const store = makeStore();
    const booking = store.bookings.get('bkg_1');
    if (booking) booking.paymentStatus = 'paid';
    const result = await startCheckout({
      provider: new XPayProvider({ fetchImpl: fakeFetch }),
      store,
      bookingId: 'bkg_1',
      userId: 'uid_guest',
      returnUrl: 'https://example.test/',
      cancelUrl: 'https://example.test/',
    });
    expect(result.status).toBe(409);
    expect(result.body).toMatchObject({ error: 'already_paid' });
  });
});
