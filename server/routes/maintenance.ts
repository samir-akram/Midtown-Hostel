import { Router } from 'express';
import { getPaymentStore } from '../payments/index.ts';
import { firestoreBookingStore } from '../bookings/firestoreStore.ts';
import { cronAuthState, expireAbandonedCheckouts } from '../payments/expire.ts';

/**
 * Scheduled maintenance.
 *
 * Only one job so far: releasing the nights of abandoned checkouts. It is mounted on GET
 * because that is what Vercel's scheduler sends, and it is gated by CRON_SECRET so the
 * public cannot free rooms by calling it.
 */
export const maintenanceRouter = Router();

async function runExpire(
  req: { headers: Record<string, string | string[] | undefined> },
  res: { status: (code: number) => { json: (body: unknown) => void }; json: (body: unknown) => void }
) {
  const auth = cronAuthState(req.headers, process.env.CRON_SECRET);
  if (auth === 'not_configured') {
    res.status(503).json({ error: 'cron_not_configured' });
    return;
  }
  if (auth === 'unauthorized') {
    res.status(401).json({ error: 'unauthorized' });
    return;
  }

  try {
    const result = await expireAbandonedCheckouts({
      store: getPaymentStore(),
      bookings: firestoreBookingStore,
    });
    res.json(result);
  } catch (error) {
    console.error('Abandoned checkout sweep failed', error);
    res.status(500).json({ error: 'sweep_failed' });
  }
}

maintenanceRouter.get('/expire', runExpire);
maintenanceRouter.post('/expire', runExpire);
