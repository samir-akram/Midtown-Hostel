import { createApiApp } from '../server/app.ts';

/**
 * Vercel serverless entry point.
 *
 * Every /api/* request lands here instead of the static site, which is what turns the
 * Express routes from dead code into the production API. The file name is a catch-all, so
 * Express still sees the full original path (`/api/payments/webhook` and so on).
 */
const app = createApiApp();

export default app;
