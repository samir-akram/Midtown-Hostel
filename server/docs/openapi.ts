export const OPENAPI_SPEC = {
  openapi: '3.0.3',
  info: {
    title: 'New Midtown Cairo — Hospitality & Booking API',
    version: '1.0.0',
    description:
      'REST API for New Midtown Cairo (8 Gawad Housny, Downtown Cairo). Covers property information, quote calculations, guest inquiries, and Firebase ID token verification.',
  },
  servers: [{ url: '/api', description: 'Primary API Gateway' }],
  paths: {
    '/health': {
      get: {
        summary: 'Service health check',
        responses: { '200': { description: 'Healthy service response' } },
      },
    },
    '/hotel-info': {
      get: {
        summary: 'Public hotel profile, check-in/out schedule, and contact info',
        responses: { '200': { description: 'Hotel profile JSON' } },
      },
    },
    '/bookings/quote': {
      post: {
        summary: 'Calculate stay nights and total quote in USD and EGP',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['roomId', 'checkIn', 'checkOut'],
                properties: {
                  roomId: { type: 'string', example: 'room-deluxe-single-fireplace' },
                  checkIn: { type: 'string', format: 'date', example: '2026-12-20' },
                  checkOut: { type: 'string', format: 'date', example: '2026-12-23' },
                  extras: { type: 'array', items: { type: 'string' } },
                },
              },
            },
          },
        },
        responses: {
          '200': { description: 'Calculated stay breakdown' },
          '400': { description: 'Validation error' },
        },
      },
    },
    '/contact': {
      post: {
        summary: 'Submit a validated concierge or reception inquiry',
        responses: {
          '201': { description: 'Inquiry accepted' },
          '400': { description: 'Validation error' },
        },
      },
    },
    '/auth/session': {
      get: {
        summary: 'Verify Firebase ID Bearer token and return caller identity',
        responses: {
          '200': { description: 'Verified token claims' },
          '401': { description: 'Missing or invalid Bearer token' },
        },
      },
    },
  },
};

export const SWAGGER_HTML = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>New Midtown Cairo — API Documentation</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; background: #f8f7f4; color: #141b1d; margin: 0; padding: 32px; }
    .wrap { max-width: 900px; margin: 0 auto; background: #fff; border: 1px solid #e3dfd6; border-radius: 12px; padding: 32px; }
    h1 { margin-top: 0; color: #0f3d3e; }
    .endpoint { border-top: 1px solid #e3dfd6; padding: 16px 0; }
    .method { display: inline-block; font-family: monospace; font-weight: 700; padding: 2px 8px; border-radius: 4px; background: #0f3d3e; color: #fff; font-size: 12px; margin-right: 8px; }
    code { font-family: monospace; background: #efede7; padding: 2px 6px; border-radius: 4px; }
  </style>
</head>
<body>
  <div class="wrap">
    <h1>New Midtown Cairo — API Reference</h1>
    <p>OpenAPI 3.0 specification available at <a href="/api/openapi.json"><code>/api/openapi.json</code></a>.</p>
    <div class="endpoint"><span class="method">GET</span><code>/api/health</code> — Service status check</div>
    <div class="endpoint"><span class="method">GET</span><code>/api/hotel-info</code> — Property address, phones, check-in/out hours, and room rates</div>
    <div class="endpoint"><span class="method">POST</span><code>/api/bookings/quote</code> — Server-side stay quote calculator (USD & EGP)</div>
    <div class="endpoint"><span class="method">POST</span><code>/api/contact</code> — Validated reception inquiry endpoint</div>
    <div class="endpoint"><span class="method">GET</span><code>/api/auth/session</code> — Protected Bearer token verification endpoint</div>
  </div>
</body>
</html>`;
