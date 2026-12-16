# Production operations

## Abandoned booking holds

XPay does not emit a session-expired event for this account. Vercel Cron therefore calls
`GET /api/maintenance/expire` once daily at 03:43 UTC on the Vercel Hobby plan. Configure these Vercel
environment variables before enabling the cron:

- `CRON_SECRET`: a long random secret. Vercel sends it as a Bearer token to Cron routes.
- `BOOKING_HOLD_TTL_MINUTES`: unpaid hold lifetime; defaults to 180 minutes. The daily Hobby schedule means a stale hold can remain blocked until the next daily sweep.

If faster release is required, configure an external scheduler to call the same endpoint
with `Authorization: Bearer $CRON_SECRET`. Do not expose the secret in client code.

The expiry operation commits the failed-payment event, cancellation state, and private slot
release in one Firestore transaction. A paid or confirmed booking is never released by the sweep.

## Availability privacy migration

New availability documents are public occupancy projections and do not contain booking IDs,
guest UIDs, room slugs, or staff notes. Existing documents may still contain legacy fields
until the one-time migration is run.

1. Back up the Firestore `availability` collection.
2. Set `CONFIRM_AVAILABILITY_PII_MIGRATION=true` in a trusted server environment.
3. Run `bun run migrate:availability-privacy` from a checkout with valid Firebase Admin credentials.
4. Verify a public read of availability documents contains only `id`, `roomId`, date/range,
   `status`, and timestamps.
5. Remove the confirmation variable after the migration.

The migration is destructive by design: it rewrites each availability document to the public
projection. Do not run it without a verified backup and a production change window.

## Contact inquiries

`POST /api/contact` stores the complete inquiry in the private `contactInquiries` collection.
Reception staff with an active owner, manager, or frontdesk role can retrieve the latest 100
items from `GET /api/contact-inquiries`. No email provider is configured by this change, so
the API explicitly reports `deliveryStatus: not_configured`; it does not claim an email was sent.
