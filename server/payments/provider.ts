/**
 * Payment provider boundary.
 *
 * The flow below is deliberately vendor-free: a server-side create-session call, a
 * hosted page the guest pays on, and a raw-body webhook whose signature is verified
 * before anything is trusted. A real provider (Stripe, XPay, Paymob, whatever is chosen)
 * implements this interface and is registered in `getPaymentProvider`; nothing in the
 * routes, the reconciliation or the tests has to change when it is swapped in.
 */

export interface CheckoutRequest {
  bookingId: string;
  bookingRef: string;
  amountMinorUnits: number;
  currency: string;
  description: string;
  returnUrl: string;
  cancelUrl: string;
  metadata: Record<string, string>;
}

export interface CheckoutSession {
  id: string;
  url: string;
  expiresAt?: string;
}

export type PaymentEventType = 'payment.completed' | 'payment.failed';

export interface PaymentEvent {
  /** Provider event id. Used as the idempotency key, so it must be stable across retries. */
  eventId: string;
  type: PaymentEventType;
  sessionId: string;
  amountMinorUnits: number | null;
  currency: string | null;
  metadata: Record<string, string>;
  livemode: boolean;
}

export type WebhookVerification =
  | { ok: true; event: PaymentEvent }
  | { ok: false; reason: VerifyFailureReason };

export type VerifyFailureReason =
  | 'not_configured'
  | 'missing_header'
  | 'malformed_header'
  | 'stale_timestamp'
  | 'bad_signature'
  | 'unsupported_event';

export interface PaymentProvider {
  readonly name: string;
  /** False when the provider has no secret configured; the routes refuse to start a payment. */
  isConfigured(): boolean;
  createCheckoutSession(request: CheckoutRequest): Promise<CheckoutSession>;
  /** Verify one delivery. `rawBody` is the exact bytes received, never re-serialised JSON. */
  verifyWebhook(
    headers: Record<string, string | string[] | undefined>,
    rawBody: string,
    nowSeconds?: number
  ): WebhookVerification;
}

export class PaymentConfigError extends Error {}
export class PaymentProviderError extends Error {}

/** Amount in minor units (piastres, cents). Providers expect integers. */
export function toMinorUnits(amountMajor: number): number {
  return Math.round(amountMajor * 100);
}

/**
 * What a booking should be charged, in minor units, from the booking's own stored total.
 * The booking holds its total in USD (the rate the guest saw); the charge currency is the
 * site's, so the same rate the client used is applied here. This is the number the
 * webhook amount is reconciled against.
 */
export function expectedChargeMinorUnits(input: {
  totalUsd: number;
  egpPerUsd: number;
  chargeCurrency: string;
}): number {
  const major = input.chargeCurrency === 'EGP' ? input.totalUsd * input.egpPerUsd : input.totalUsd;
  return toMinorUnits(major);
}

/** How far a reconciled amount may drift before the payment is refused. One minor unit. */
export const AMOUNT_TOLERANCE_MINOR_UNITS = 1;
