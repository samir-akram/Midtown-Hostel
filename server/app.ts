import express from 'express';
import helmet from 'helmet';
import { apiRateLimiter } from './middleware/security.ts';
import { apiRouter } from './routes/api.ts';
import { paymentsRouter } from './routes/payments.ts';
import { bookingsRouter } from './routes/bookings.ts';
import { maintenanceRouter } from './routes/maintenance.ts';

/**
 * The API, as a plain Express app with no server and no Vite attached.
 *
 * Two entry points use it: server.ts for local development and static hosting, and
 * api/[...path].ts as a Vercel function in production. Keeping the app in one place is
 * what makes /api real in production instead of a 404.
 */
export function createApiApp() {
  const app = express();

  app.set('trust proxy', 1);
  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginResourcePolicy: false,
      frameguard: false,
    })
  );

  // The payment webhook verifies a signature over the exact bytes received, so it has to
  // be parsed as raw before any JSON parser touches it.
  app.use('/api/payments/webhook', express.raw({ type: '*/*', limit: '256kb' }));

  app.use(express.json({ limit: '256kb' }));
  app.use(express.urlencoded({ extended: false, limit: '64kb' }));

  app.use('/api/payments', apiRateLimiter, paymentsRouter);
  app.use('/api/bookings', apiRateLimiter, bookingsRouter);
  app.use('/api/maintenance', maintenanceRouter);
  app.use('/api', apiRateLimiter, apiRouter);

  // Anything under /api that no route matched must answer as an API, never as the SPA
  // shell: a JSON 404 is debuggable, an HTML 200 silently breaks every client.
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Not found' });
  });

  return app;
}
