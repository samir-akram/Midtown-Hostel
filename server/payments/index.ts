import { XPayProvider } from './xpay.ts';
import { FirestorePaymentStore } from './firestoreStore.ts';
import type { PaymentProvider } from './provider.ts';
import type { PaymentStore } from './store.ts';

/**
 * The one payment provider: XPay.
 *
 * It is constructed per call so a test can set the environment first, and so a missing
 * secret surfaces as a 503 rather than a boot failure.
 */
export function getPaymentProvider(): PaymentProvider {
  return new XPayProvider();
}

export function getPaymentStore(): PaymentStore {
  return new FirestorePaymentStore();
}
