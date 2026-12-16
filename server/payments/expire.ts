import type { BookingStore } from '../bookings/store.ts';
import type { PaymentStore } from './store.ts';

/**
 * Abandoned checkouts.
 *
 * XPay has no `checkout.session.expired` event, so when a guest opens the hosted checkout
 * and closes the tab, nothing ever tells us. The booking keeps its night holds, the room
 * disappears from sale, and the only fix used to be deleting Firestore documents by hand.
 *
 * This sweep is the missing signal: any booking still waiting for payment longer than
 * `maxAgeHours` is marked failed and its nights go back on sale. A guest who is still on
 * the payment page when the sweep runs loses nothing they cannot redo, because a failed
 * booking can be paid again from My Stays by reference and email.
 */

export const DEFAULT_MAX_AGE_HOURS = 3;
export const DEFAULT_LIMIT = 50;

export interface ExpireDeps {
  store: PaymentStore;
  bookings: BookingStore;
  /** Milliseconds since the epoch. Defaults to now, pinned in tests. */
  now?: number;
  maxAgeHours?: number;
  limit?: number;
}

export interface ExpiredBooking {
  bookingId: string;
  ageHours: number;
}

export interface ExpireResult {
  examined: number;
  expired: ExpiredBooking[];
  released: number;
}

export async function expireAbandonedCheckouts(deps: ExpireDeps): Promise<ExpireResult> {
  const now = deps.now ?? Date.now();
  const maxAgeMs = (deps.maxAgeHours ?? DEFAULT_MAX_AGE_HOURS) * 3_600_000;
  const limit = deps.limit ?? DEFAULT_LIMIT;

  const waiting = await deps.store.listAwaitingPayment(limit);
  const expired: ExpiredBooking[] = [];
  let released = 0;

  for (const booking of waiting) {
    const startedAt = booking.updatedAtIso ? Date.parse(booking.updatedAtIso) : Number.NaN;
    // No timestamp means we cannot prove it is stale, and releasing nights on a guess is
    // worse than leaving them: skip it and let a human look.
    if (!Number.isFinite(startedAt)) continue;
    const ageMs = now - startedAt;
    if (ageMs < maxAgeMs) continue;

    await deps.store.markFailed({
      bookingId: booking.id,
      eventId: `sweep_abandoned_${booking.id}`,
      reason: 'checkout_abandoned',
    });
    const release = await deps.bookings.releaseNights(booking.id);
    released += release?.released ?? 0;
    expired.push({
      bookingId: booking.id,
      ageHours: Math.round((ageMs / 3_600_000) * 10) / 10,
    });
  }

  return { examined: waiting.length, expired, released };
}

export type CronAuthState = 'ok' | 'unauthorized' | 'not_configured';

/**
 * The sweep is a write endpoint that gives rooms away, so it must never be reachable by a
 * stranger. Vercel sends `Authorization: Bearer $CRON_SECRET` on scheduled invocations
 * when that environment variable exists; without it the route refuses to run at all
 * rather than running unauthenticated.
 */
export function cronAuthState(
  headers: Record<string, string | string[] | undefined>,
  secret: string | undefined
): CronAuthState {
  const expected = secret?.trim();
  if (!expected) return 'not_configured';
  const authorization = headers.authorization;
  const bearer = Array.isArray(authorization) ? authorization[0] : authorization;
  if (bearer === `Bearer ${expected}`) return 'ok';
  const direct = headers['x-cron-secret'];
  const supplied = Array.isArray(direct) ? direct[0] : direct;
  return supplied === expected ? 'ok' : 'unauthorized';
}
