import { describe, expect, test, beforeEach, afterAll } from 'bun:test';
import {
  SandboxPaymentProvider,
  buildSignatureHeader,
  computeSignature,
  parseSignatureHeader,
} from '../server/payments/sandbox.ts';
import { expectedChargeMinorUnits, toMinorUnits } from '../server/payments/provider.ts';

const SECRET = 'whsec_test_local_only';
const ORIGINAL_SECRET = process.env.PAYMENTS_SANDBOX_SECRET;

function eventBody(overrides: Record<string, unknown> = {}) {
  return JSON.stringify({
    id: 'evt_sandbox_test_1',
    type: 'payment.completed',
    livemode: false,
    data: {
      object: {
        id: 'cs_sandbox_test_1',
        amount: 650000,
        currency: 'EGP',
        metadata: { bookingId: 'bkg_1', bookingRef: 'NMC-ABC123' },
      },
    },
    ...overrides,
  });
}

beforeEach(() => {
  process.env.PAYMENTS_SANDBOX_SECRET = SECRET;
});

afterAll(() => {
  if (ORIGINAL_SECRET === undefined) delete process.env.PAYMENTS_SANDBOX_SECRET;
  else process.env.PAYMENTS_SANDBOX_SECRET = ORIGINAL_SECRET;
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
    const provider = new SandboxPaymentProvider();
    const body = eventBody();
    const header = buildSignatureHeader(SECRET, body, 1730000000);
    const result = provider.verifyWebhook({ 'x-sandbox-signature': header }, body, 1730000000);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.event.eventId).toBe('evt_sandbox_test_1');
      expect(result.event.type).toBe('payment.completed');
      expect(result.event.amountMinorUnits).toBe(650000);
      expect(result.event.metadata.bookingId).toBe('bkg_1');
      expect(result.event.livemode).toBe(false);
    }
  });

  test('rejects a bad signature', () => {
    const provider = new SandboxPaymentProvider();
    const body = eventBody();
    const header = buildSignatureHeader('a-different-secret', body, 1730000000);
    const result = provider.verifyWebhook({ 'x-sandbox-signature': header }, body, 1730000000);
    expect(result).toEqual({ ok: false, reason: 'bad_signature' });
  });

  test('rejects a body that was changed after signing', () => {
    const provider = new SandboxPaymentProvider();
    const body = eventBody();
    const header = buildSignatureHeader(SECRET, body, 1730000000);
    const tampered = body.replace('650000', '100');
    const result = provider.verifyWebhook({ 'x-sandbox-signature': header }, tampered, 1730000000);
    expect(result).toEqual({ ok: false, reason: 'bad_signature' });
  });

  test('rejects a stale timestamp outside the replay window', () => {
    const provider = new SandboxPaymentProvider();
    const body = eventBody();
    const signedAt = 1730000000;
    const header = buildSignatureHeader(SECRET, body, signedAt);
    const result = provider.verifyWebhook(
      { 'x-sandbox-signature': header },
      body,
      signedAt + 300 // just past the 299s window
    );
    expect(result).toEqual({ ok: false, reason: 'stale_timestamp' });
  });

  test('accepts a timestamp just inside the window', () => {
    const provider = new SandboxPaymentProvider();
    const body = eventBody();
    const signedAt = 1730000000;
    const header = buildSignatureHeader(SECRET, body, signedAt);
    const result = provider.verifyWebhook({ 'x-sandbox-signature': header }, body, signedAt + 120);
    expect(result.ok).toBe(true);
  });

  test('rejects a missing header', () => {
    const provider = new SandboxPaymentProvider();
    const result = provider.verifyWebhook({}, eventBody(), 1730000000);
    expect(result).toEqual({ ok: false, reason: 'missing_header' });
  });

  test('rejects a malformed header', () => {
    const provider = new SandboxPaymentProvider();
    const result = provider.verifyWebhook({ 'x-sandbox-signature': 'garbage' }, eventBody(), 1730000000);
    expect(result).toEqual({ ok: false, reason: 'malformed_header' });
  });

  test('fails closed when no secret is configured', () => {
    delete process.env.PAYMENTS_SANDBOX_SECRET;
    const provider = new SandboxPaymentProvider();
    const body = eventBody();
    const header = buildSignatureHeader(SECRET, body, 1730000000);
    expect(provider.isConfigured()).toBe(false);
    expect(provider.verifyWebhook({ 'x-sandbox-signature': header }, body, 1730000000)).toEqual({
      ok: false,
      reason: 'not_configured',
    });
  });

  test('rejects an event type it does not handle', () => {
    const provider = new SandboxPaymentProvider();
    const body = eventBody({ type: 'customer.created' });
    const header = buildSignatureHeader(SECRET, body, 1730000000);
    const result = provider.verifyWebhook({ 'x-sandbox-signature': header }, body, 1730000000);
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
