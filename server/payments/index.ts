import { SandboxPaymentProvider } from './sandbox.ts';
import { FirestorePaymentStore } from './firestoreStore.ts';
import type { PaymentProvider } from './provider.ts';
import type { PaymentStore } from './store.ts';

/**
 * Provider registry.
 *
 * Adding a real provider means one file and one line here. Nothing in the routes, the
 * reconciliation or the tests changes: they only know PaymentProvider.
 *
 * When the provider decision is made, the implementation goes here and reads its secret
 * from the environment, exactly like the sandbox reads PAYMENTS_SANDBOX_SECRET. The
 * choice is driven by PAYMENT_PROVIDER, so the same build can run either.
 */
export function getPaymentProvider(): PaymentProvider {
  const name = (process.env.PAYMENT_PROVIDER ?? 'sandbox').trim().toLowerCase();
  switch (name) {
    case 'sandbox':
      return new SandboxPaymentProvider();
    default:
      throw new Error(
        `Unknown PAYMENT_PROVIDER "${name}". Available: sandbox. A real provider is added in server/payments/index.ts.`
      );
  }
}

export function getPaymentStore(): PaymentStore {
  return new FirestorePaymentStore();
}
