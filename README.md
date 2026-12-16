# New Midtown Cairo

Guest site and operations dashboard for New Midtown, 8 Gawad Housny, Downtown Cairo.

React 19 + Vite 8 + TypeScript on the client, Express on the server, Firebase Auth
and Firestore for accounts and data. Tailwind v4 for styling.

## Requirements

- [Bun](https://bun.sh) 1.1 or newer (the lockfile is `bun.lock`; npm also works
  now that the esbuild peer range matches Vite 8, but bun is the tested path)
- Node 20+ if you prefer npm
- Access to the Firebase project whose web config is committed in
  `firebase-applet-config.json`

## Setup

```bash
bun install
cp .env.example .env      # fill in what you need; all values are optional locally
bun run dev               # http://localhost:3000
```

`bun run dev` starts `server.ts`, which serves `/api/*` and proxies Vite in
development. In production it serves the built `dist/` folder instead.

## Scripts

| Command | What it does |
| --- | --- |
| `bun run dev` | Express + Vite dev server on port 3000 |
| `bun run build` | Production build into `dist/` (also emits the PWA service worker) |
| `bun run preview` | Preview the production build |
| `bun run lint` | TypeScript type check (`tsc --noEmit`); the repo has no linter config beyond this |

## Where the data lives

- `firebase-applet-config.json` holds the Firebase web config. It is a public
  client config, not a secret, and the app needs it to boot.
- Firestore collections: `rooms`, `siteContent`, `availability`, `bookings`,
  `guests`, `reviews`, `admins`. Rules live in `firestore.rules` and are the only
  thing standing between a guest and other guests' data, so deploy them with
  `firebase deploy --only firestore:rules` after any change.
- The public site reads `rooms`, `siteContent` and approved `reviews` without a
  login. Booking requires Google sign-in and writes `bookings` plus one
  `availability` document per night.
- The admin dashboard is gated by the `admins/{uid}` collection. The owner email
  in `firestore.rules` and `VITE_OWNER_ADMIN_EMAIL` is a bootstrap shortcut; add
  a real `admins` document for anyone else.

## API

Only available when the Express server runs (`bun run dev`, or any Node host).
The current Vercel deployment is static and has no `/api`, so the contact form
falls back to WhatsApp there.

- `GET /api/health`
- `GET /api/hotel-info`
- `POST /api/bookings/quote` — `{ roomId, checkIn, checkOut, extras[] }`
- `POST /api/contact`
- `POST /api/payments/checkout` — requires a Firebase ID token; opens a hosted XPay session
- `POST /api/payments/webhook` — XPay callback; signature-verified, no auth header
- `GET /api/payments/status/:sessionId` — payment state for the guest's return page
- `GET /api/auth/session` — requires a Firebase ID token
- `GET /api/docs` — Swagger UI (development only in the client links)

## Deployment notes

- The client is a static bundle; any static host works. Set
  `VITE_GOOGLE_MAPS_API_KEY` at build time if the interactive map is wanted.
- If you host the Express server, set `PORT` (the server honours it now) and
  provide Firebase Admin credentials for `/api/auth/session`.
- `EGP_PER_USD` controls the EGP quote returned by the API.

## Payments

XPay hosted checkout, test mode. The server creates the session with `XPAY_SECRET_KEY`
(never the browser), and a booking only becomes paid when a callback with a valid
`XPay-Signature` arrives at `POST /api/payments/webhook` and its amount matches the
booking's own total. `XPAY_WEBHOOK_SECRET` is the signing secret of the registered
endpoint; with it unset the flow fails closed.

Register the endpoint in the XPay dashboard (Developer -> Webhooks) for
`https://<your-domain>/api/payments/webhook`, and subscribe to
`checkout.session.completed` - that is the event that settles a booking.
`checkout.session.async_payment_failed` and `checkout.session.expired` are also handled.

## Known gaps

- No automated test runner is wired up; `firestore.rules.test.ts` is written for
  the Firebase emulator and needs `@firebase/rules-unit-testing` installed.
- The single client bundle is about 1.6 MB uncompressed; route-level code
  splitting has not been done yet.
