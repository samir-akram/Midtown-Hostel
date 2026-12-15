import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import {
  PaymentConfigError,
  type CheckoutRequest,
  type CheckoutSession,
  type PaymentEvent,
  type PaymentProvider,
  type WebhookVerification,
} from './provider.ts';

/**
 * Sandbox payment provider.
 *
 * It is a real end-to-end path with no vendor attached: the server creates a session, the
 * guest pays on a server-rendered sandbox page, and that page posts a signed webhook back
 * into the same handler a real provider would use. Signature scheme is the one most
 * providers converge on, `t=<unix>,v1=<hex hmac-sha256 of "t.rawBody">`, with a five
 * minute replay window.
 *
 * Two environment values drive it:
 *   PAYMENTS_SANDBOX_SECRET  the signing secret. Absent means the provider is not
 *                            configured and every payment path fails closed.
 *   PUBLIC_SITE_URL          where the sandbox page sends the guest back to.
 */

export const SANDBOX_SIGNATURE_HEADER = 'x-sandbox-signature';
export const SIGNATURE_TOLERANCE_SECONDS = 299;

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

export function computeSignature(secret: string, timestamp: string, rawBody: string): string {
  return createHmac('sha256', secret).update(`${timestamp}.${rawBody}`).digest('hex');
}

export function buildSignatureHeader(secret: string, rawBody: string, nowSeconds?: number): string {
  const t = String(nowSeconds ?? Math.floor(Date.now() / 1000));
  return `t=${t},v1=${computeSignature(secret, t, rawBody)}`;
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

export class SandboxPaymentProvider implements PaymentProvider {
  readonly name = 'sandbox';

  private get secret(): string | undefined {
    const value = process.env.PAYMENTS_SANDBOX_SECRET?.trim();
    return value ? value : undefined;
  }

  private get siteUrl(): string {
    return (process.env.PUBLIC_SITE_URL?.trim() || 'http://localhost:3000').replace(/\/$/, '');
  }

  isConfigured(): boolean {
    return Boolean(this.secret);
  }

  async createCheckoutSession(request: CheckoutRequest): Promise<CheckoutSession> {
    if (!this.secret) {
      throw new PaymentConfigError('PAYMENTS_SANDBOX_SECRET is not configured');
    }
    if (!Number.isInteger(request.amountMinorUnits) || request.amountMinorUnits < 1) {
      throw new PaymentConfigError('Checkout amount must be a positive integer in minor units');
    }
    const id = `cs_sandbox_${randomUUID().replace(/-/g, '').slice(0, 24)}`;
    // The sandbox checkout page lives on this same server, so the whole loop is real.
    return {
      id,
      url: `${this.siteUrl}/api/payments/sandbox/checkout/${id}?booking=${encodeURIComponent(
        request.bookingRef
      )}`,
    };
  }

  verifyWebhook(
    headers: Record<string, string | string[] | undefined>,
    rawBody: string,
    nowSeconds?: number
  ): WebhookVerification {
    // Fail closed. With no secret we cannot tell a real callback from a forged one, so
    // nothing is trusted and no booking is ever marked paid.
    if (!this.secret) return { ok: false, reason: 'not_configured' };

    const header = headerValue(headers, SANDBOX_SIGNATURE_HEADER);
    if (!header) return { ok: false, reason: 'missing_header' };

    const parts = parseSignatureHeader(header);
    if (!parts) return { ok: false, reason: 'malformed_header' };

    const timestamp = Number(parts.t);
    if (!Number.isFinite(timestamp)) return { ok: false, reason: 'malformed_header' };

    const now = nowSeconds ?? Math.floor(Date.now() / 1000);
    if (Math.abs(now - timestamp) > SIGNATURE_TOLERANCE_SECONDS) {
      return { ok: false, reason: 'stale_timestamp' };
    }

    const expected = computeSignature(this.secret, parts.t, rawBody);
    if (!safeEqualHex(expected, parts.v1)) return { ok: false, reason: 'bad_signature' };

    let parsed: {
      id?: string;
      type?: string;
      livemode?: boolean;
      data?: {
        object?: {
          id?: string;
          amount?: number;
          currency?: string;
          metadata?: Record<string, string>;
        };
      };
    };
    try {
      parsed = JSON.parse(rawBody);
    } catch {
      return { ok: false, reason: 'malformed_header' };
    }

    const object = parsed.data?.object;
    if (!parsed.id || !parsed.type || !object?.id) {
      return { ok: false, reason: 'unsupported_event' };
    }
    if (parsed.type !== 'payment.completed' && parsed.type !== 'payment.failed') {
      return { ok: false, reason: 'unsupported_event' };
    }

    const event: PaymentEvent = {
      eventId: parsed.id,
      type: parsed.type,
      sessionId: object.id,
      amountMinorUnits: typeof object.amount === 'number' ? object.amount : null,
      currency: object.currency ?? null,
      metadata: object.metadata ?? {},
      livemode: Boolean(parsed.livemode),
    };
    return { ok: true, event };
  }
}
