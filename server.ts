import express from 'express';
import helmet from 'helmet';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { apiRateLimiter } from './server/middleware/security.ts';
import { apiRouter } from './server/routes/api.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  // Honour the port the host assigns (Render, Cloud Run and similar set PORT); 3000 local.
  const PORT = Number(process.env.PORT) || 3000;

  app.set('trust proxy', 1);
  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginResourcePolicy: false,
      frameguard: false,
    })
  );
  app.use(express.json({ limit: '256kb' }));

  app.use('/api', apiRateLimiter, apiRouter);

  // Anything under /api that no route matched must answer as an API, never as the SPA
  // shell: a JSON 404 is debuggable, an HTML 200 silently breaks every client that
  // expects JSON and is what a missing endpoint looked like before.
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Not found' });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`New Midtown Cairo server running on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
