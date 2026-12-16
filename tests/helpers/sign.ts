import { createHmac } from 'node:crypto';

/**
 * Signs a webhook body the way XPay does, so the tests exercise the real verification path
 * instead of a shortcut. Shared by both payment test files.
 */
export function buildSignatureHeader(secret: string, rawBody: string, timestamp: number): string {
  const v1 = createHmac('sha256', secret).update(`${timestamp}.${rawBody}`).digest('hex');
  return `t=${timestamp},v1=${v1}`;
}
