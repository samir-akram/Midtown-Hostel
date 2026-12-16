import { describe, expect, test, beforeEach, afterAll } from 'bun:test';
import { createHmac } from 'node:crypto';
import { XPayProvider, computeSignature, parseSignatureHeader } from '../server/payments/xpay.ts';
import { expectedChargeMinorUnits, toMinorUnits } from '../server/payments/provider.ts';

const SECRET = 'whsec_test_local_only';
const KEY = 'sk_test_local_only';
const ORIGINAL_SECRET = process.env.XPAY_WEBHOOK_SECRET;
const ORIGINAL_KEY = process.env.XPAY_SECRET_KEY;

function eventBody(overrides: Record<string, unknown> = {}) {
  return JSON.stringify({
    id: 'evt_test_1',
    type: 'checkout.session.completed',
    livemode: false,
    data: {
      object: {
        id: 'cs_test_1',
        paymentStatus: 'paid',
        amountTotal: 650000,
        currency: 'EGP',
        metadata: { bookingId: 'bkg_1', bookingRef: 'NMC-ABC123' },
      },
    },
    ...overrides,
  });
}

function buildSignatureHeader(secret: string, rawBody: string, timestamp: number): string {
  const v1 = createHmac('sha256', secret).update(`${timestamp}.${rawBody}`).digest('hex');
  return `t=${timestamp},v1=${v1}`;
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

describe('signature header parsing', () => {
  test('reads t and v1', () => {
    expect(parseSignatureHeader('t=1730000000,v1=deadbeef')).toEqual({
      t: '1730000000',
      v1: 'deadbeef',
    });
  });

  test('rejects a header with no v1', () => {
    expect(parseSignatureHeader('t=1730000000')).toBeNull();
  });

  test('rejects junk', () => {
    expect(parseSignatureHeader('nonsense')).toBeNull();
    expect(parseSignatureHeader('')).toBeNull();
  });
});

describe('webhook verification', () => {
  test('accepts a correctly signed body', () => {
    const provider = new XPayProvider();
    const body = eventBody();
    const header = buildSignatureHeader(SECRET, body, 1730000000);
    const result = provider.verifyWebhook({ 'xpay-signature': header }, body, 1730000000);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.event.eventId).toBe('evt_test_1');
      expect(result.event.type).toBe('payment.completed');
      expect(result.event.amountMinorUnits).toBe(650000);
      expect(result.event.metadata.bookingId).toBe('bkg_1');
      expect(result.event.livemode).toBe(false);
    }
  });

  test('rejects a bad signature', () => {
    const provider = new XPayProvider();
    const body = eventBody();
    const header = buildSignatureHeader('a-different-secret', body, 1730000000);
    const result = provider.verifyWebhook({ 'xpay-signature': header }, body, 1730000000);
    expect(result).toEqual({ ok: false, reason: 'bad_signature' });
  });

  test('rejects a body that was changed after signing', () => {
    const provider = new XPayProvider();
    const body = eventBody();
    const header = buildSignatureHeader(SECRET, body, 1730000000);
    const tampered = body.replace('650000', '100');
    const result = provider.verifyWebhook({ 'xpay-signature': header }, tampered, 1730000000);
    expect(result).toEqual({ ok: false, reason: 'bad_signature' });
  });

  test('rejects a stale timestamp outside the replay window', () => {
    const provider = new XPayProvider();
    const body = eventBody();
    const signedAt = 1730000000;
    const header = buildSignatureHeader(SECRET, body, signedAt);
    const result = provider.verifyWebhook(
      { 'xpay-signature': header },
      body,
      signedAt + 300 // just past the 299s window
    );
    expect(result).toEqual({ ok: false, reason: 'stale_timestamp' });
  });

  test('accepts a timestamp just inside the window', () => {
    const provider = new XPayProvider();
    const body = eventBody();
    const signedAt = 1730000000;
    const header = buildSignatureHeader(SECRET, body, signedAt);
    const result = provider.verifyWebhook({ 'xpay-signature': header }, body, signedAt + 120);
    expect(result.ok).toBe(true);
  });

  test('rejects a missing header', () => {
    const provider = new XPayProvider();
    const result = provider.verifyWebhook({}, eventBody(), 1730000000);
    expect(result).toEqual({ ok: false, reason: 'missing_header' });
  });

  test('rejects a malformed header', () => {
    const provider = new XPayProvider();
    const result = provider.verifyWebhook({ 'xpay-signature': 'garbage' }, eventBody(), 1730000000);
    expect(result).toEqual({ ok: false, reason: 'malformed_header' });
  });

  test('fails closed when no secret is configured', () => {
    delete process.env.XPAY_WEBHOOK_SECRET;
    const provider = new XPayProvider();
    const body = eventBody();
    const header = buildSignatureHeader(SECRET, body, 1730000000);
    expect(provider.isConfigured()).toBe(false);
    expect(provider.verifyWebhook({ 'xpay-signature': header }, body, 1730000000)).toEqual({
      ok: false,
      reason: 'not_configured',
    });
  });

  test('rejects an event type it does not handle', () => {
    const provider = new XPayProvider();
    const body = eventBody({ type: 'customer.created' });
    const header = buildSignatureHeader(SECRET, body, 1730000000);
    const result = provider.verifyWebhook({ 'xpay-signature': header }, body, 1730000000);
    expect(result).toEqual({ ok: false, reason: 'unsupported_event' });
  });

  test('signature is HMAC over "timestamp.rawBody"', () => {
    const body = eventBody();
    const expected = computeSignature(SECRET, '1730000000', body);
    expect(buildSignatureHeader(SECRET, body, 1730000000)).toBe(`t=1730000000,v1=${expected}`);
  });
});

describe('amounts', () => {
  test('converts major to minor units', () => {
    expect(toMinorUnits(130)).toBe(13000);
    expect(toMinorUnits(130.005)).toBe(13001);
  });

  test('derives the expected EGP charge from the booking total', () => {
    expect(expectedChargeMinorUnits({ totalUsd: 130, egpPerUsd: 50, chargeCurrency: 'EGP' })).toBe(
      650000
    );
  });

  test('charges USD directly when that is the charge currency', () => {
    expect(expectedChargeMinorUnits({ totalUsd: 130, egpPerUsd: 50, chargeCurrency: 'USD' })).toBe(
      13000
    );
  });
});
