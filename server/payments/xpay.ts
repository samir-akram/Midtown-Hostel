import { createHmac, timingSafeEqual } from 'node:crypto';
import {
  PaymentConfigError,
  PaymentProviderError,
  type CheckoutRequest,
  type CheckoutSession,
  type PaymentEvent,
  type PaymentProvider,
  type PaymentEventType,
  type WebhookVerification,
} from './provider.ts';

/**
 * XPay hosted checkout.
 *
 * Server only. The secret key (sk_test_…) and the webhook signing secret (whsec_…) come
 * from the environment and never reach the browser: the client is only ever handed a
 * hosted checkout URL.
 *
 * Docs: https://docs.xpay.app/en/integrate/integration-patterns/hosted-checkout
 *       https://docs.xpay.app/en/integrate/webhooks/verifying-signatures
 *       https://docs.xpay.app/en/integrate/webhooks/event-reference
 */

export const XPAY_API_BASE = 'https://api.xpay.app';
export const XPAY_SIGNATURE_HEADER = 'xpay-signature';

/** XPay rejects a signature older than five minutes; we reject one second earlier. */
export const SIGNATURE_TOLERANCE_SECONDS = 299;

/** Event types that settle a booking, and the ones that only report a failure. */
const PAID_EVENTS = new Set(['checkout.session.completed', 'payment_intent.succeeded']);
const FAILED_EVENTS = new Set([
  'checkout.session.expired',
  'checkout.session.async_payment_failed',
  'payment_intent.payment_failed',
]);

export function parseSignatureHeader(header: string | undefined): { t: string; v1: string } | null {
  if (!header) return null;
  const parts: Record<string, string> = {};
  for (const chunk of header.split(',')) {
    const index = chunk.indexOf('=');
    if (index === -1) return null;
    const key = chunk.slice(0, index).trim();
    const value = chunk.slice(index + 1).trim();
    if (!key || !value) return null;
    parts[key] = value;
  }
  if (!parts.t || !parts.v1) return null;
  return { t: parts.t, v1: parts.v1 };
}

/** Hex HMAC-SHA256 over `${timestamp}.${rawBody}`, exactly as XPay computes it. */
export function computeSignature(secret: string, timestamp: string, rawBody: string): string {
  return createHmac('sha256', secret).update(`${timestamp}.${rawBody}`).digest('hex');
}

function safeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length || a.length % 2 !== 0) return false;
  try {
    return timingSafeEqual(Buffer.from(a, 'hex'), Buffer.from(b, 'hex'));
  } catch {
    return false;
  }
}

function headerValue(
  headers: Record<string, string | string[] | undefined>,
  name: string
): string | undefined {
  const direct = headers[name] ?? headers[name.toLowerCase()];
  if (Array.isArray(direct)) return direct[0];
  if (typeof direct === 'string') return direct;
  const found = Object.entries(headers).find(([key]) => key.toLowerCase() === name);
  if (!found) return undefined;
  const value = found[1];
  return Array.isArray(value) ? value[0] : value;
}

interface XPaySessionObject {
  id?: string;
  paymentStatus?: string;
  amountTotal?: number;
  amount?: number;
  currency?: string;
  metadata?: Record<string, string>;
}

interface XPayEventEnvelope {
  id?: string;
  type?: string;
  livemode?: boolean;
  data?: { object?: XPaySessionObject };
}

export class XPayProvider implements PaymentProvider {
  readonly name = 'xpay';

  /**
   * `fetchImpl` exists so tests can exercise the checkout call without the network. In
   * production it is left out and the platform fetch is used.
   */
  constructor(private readonly deps: { fetchImpl?: typeof fetch } = {}) {}

  private get secretKey(): string | undefined {
    const key = process.env.XPAY_SECRET_KEY?.trim();
    return key ? key : undefined;
  }

  private get webhookSecret(): string | undefined {
    const secret = process.env.XPAY_WEBHOOK_SECRET?.trim();
    return secret ? secret : undefined;
  }

  isConfigured(): boolean {
    return Boolean(this.secretKey && this.webhookSecret);
  }

  async createCheckoutSession(request: CheckoutRequest): Promise<CheckoutSession> {
    const fetchImpl = this.deps.fetchImpl ?? fetch;
    const key = this.secretKey;
    if (!key) throw new PaymentConfigError('XPAY_SECRET_KEY is not configured');
    if (key.startsWith('sk_live_')) {
      // This integration is wired for test mode. A live key here would take real money.
      throw new PaymentConfigError('XPAY_SECRET_KEY is a live key; this integration runs in test mode only');
    }
    if (!Number.isInteger(request.amountMinorUnits) || request.amountMinorUnits < 1) {
      throw new PaymentConfigError('Checkout amount must be a positive integer in minor units');
    }

    const body = {
      afterCompletion: {
        type: 'redirect',
        redirect: { url: request.returnUrl },
      },
      lineItems: [
        {
          priceData: {
            currency: request.currency,
            unitAmount: request.amountMinorUnits,
            productData: { name: request.description },
          },
          quantity: 1,
        },
      ],
      metadata: request.metadata,
    };

    const response = await fetchImpl(`${XPAY_API_BASE}/checkout/sessions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });

    const text = await response.text();
    if (!response.ok) {
      throw new PaymentProviderError(
        `XPay session creation failed (${response.status}): ${text.slice(0, 300)}`
      );
    }

    let parsed: { id?: string; url?: string };
    try {
      parsed = JSON.parse(text) as { id?: string; url?: string };
    } catch {
      throw new PaymentProviderError('XPay returned a response that was not JSON');
    }
    if (!parsed.id || !parsed.url) {
      throw new PaymentProviderError('XPay session response did not include id and url');
    }
    return { id: parsed.id, url: parsed.url };
  }

  verifyWebhook(
    headers: Record<string, string | string[] | undefined>,
    rawBody: string,
    nowSeconds?: number
  ): WebhookVerification {
    // Fail closed. Without the signing secret a forged callback is indistinguishable
    // from a real one, so nothing is trusted and no booking becomes paid.
    if (!this.webhookSecret) return { ok: false, reason: 'not_configured' };

    const header = headerValue(headers, XPAY_SIGNATURE_HEADER);
    if (!header) return { ok: false, reason: 'missing_header' };

    const parts = parseSignatureHeader(header);
    if (!parts) return { ok: false, reason: 'malformed_header' };

    const timestamp = Number(parts.t);
    if (!Number.isFinite(timestamp)) return { ok: false, reason: 'malformed_header' };

    const now = nowSeconds ?? Math.floor(Date.now() / 1000);
    if (Math.abs(now - timestamp) > SIGNATURE_TOLERANCE_SECONDS) {
      return { ok: false, reason: 'stale_timestamp' };
    }

    const expected = computeSignature(this.webhookSecret, parts.t, rawBody);
    if (!safeEqualHex(expected, parts.v1)) return { ok: false, reason: 'bad_signature' };

    let envelope: XPayEventEnvelope;
    try {
      envelope = JSON.parse(rawBody) as XPayEventEnvelope;
    } catch {
      return { ok: false, reason: 'malformed_header' };
    }

    const object = envelope.data?.object;
    if (!envelope.id || !envelope.type || !object?.id) {
      return { ok: false, reason: 'unsupported_event' };
    }

    let type: PaymentEventType;
    if (PAID_EVENTS.has(envelope.type)) {
      // checkout.session.completed is `paid` for cards and ValU, and `unpaid` for Fawry
      // until the customer pays the reference. Only a paid session settles a booking.
      if (object.paymentStatus && object.paymentStatus !== 'paid') {
        return { ok: false, reason: 'unsupported_event' };
      }
      type = 'payment.completed';
    } else if (FAILED_EVENTS.has(envelope.type)) {
      type = 'payment.failed';
    } else {
      return { ok: false, reason: 'unsupported_event' };
    }

    const amount =
      typeof object.amountTotal === 'number'
        ? object.amountTotal
        : typeof object.amount === 'number'
          ? object.amount
          : null;

    const event: PaymentEvent = {
      eventId: envelope.id,
      type,
      sessionId: object.id,
      amountMinorUnits: amount,
      currency: object.currency ?? null,
      metadata: object.metadata ?? {},
      livemode: Boolean(envelope.livemode),
    };
    return { ok: true, event };
  }
}
