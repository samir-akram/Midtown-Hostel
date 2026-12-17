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
      contentSecurityPolicy: {
        useDefaults: true,
        directives: {
          defaultSrc: ["'self'"],
          baseUri: ["'self'"],
          objectSrc: ["'none'"],
          frameAncestors: ["'self'"],
          formAction: ["'self'"],
          scriptSrc: ["'self'", 'https://apis.google.com', 'https://accounts.google.com'],
          styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
          fontSrc: ["'self'", 'data:', 'https://fonts.gstatic.com'],
          imgSrc: [
            "'self'", 'data:', 'blob:',
            'https://images.unsplash.com',
            'https://firebasestorage.googleapis.com',
            'https://storage.googleapis.com',
            'https://maps.googleapis.com',
            'https://maps.gstatic.com',
            'https://lh3.googleusercontent.com',
            'https://*.googleusercontent.com',
          ],
          connectSrc: [
            "'self'",
            'https://identitytoolkit.googleapis.com',
            'https://securetoken.googleapis.com',
            'https://firestore.googleapis.com',
            'https://firebase.googleapis.com',
            'https://firebaseinstallations.googleapis.com',
            'https://maps.googleapis.com',
            'https://*.firebaseio.com',
            'wss://*.firebaseio.com',
            'https://accounts.google.com',
          ],
          frameSrc: ["'self'", 'https://accounts.google.com', 'https://gen-lang-client-0738358871.firebaseapp.com'],
          ...(process.env.XPAY_CHECKOUT_ORIGIN ? { formAction: ["'self'", process.env.XPAY_CHECKOUT_ORIGIN] } : {}),
        },
      },
      crossOriginResourcePolicy: false,
      frameguard: { action: 'sameorigin' },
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
