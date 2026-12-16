import { FieldValue } from 'firebase-admin/firestore';
import { adminDb } from '../server/middleware/security.ts';

/**
 * One-time privacy migration.
 *
 * Run with:
 *   CONFIRM_AVAILABILITY_PII_MIGRATION=true bun run migrate:availability-privacy
 *
 * Every availability document is rewritten to a public occupancy projection. Guest ids,
 * booking ids, room slugs, maintenance notes and legacy private metadata are removed.
 * Back up the collection before running this against production.
 */
async function main() {
  if (process.env.CONFIRM_AVAILABILITY_PII_MIGRATION !== 'true') {
    throw new Error('Set CONFIRM_AVAILABILITY_PII_MIGRATION=true after taking a Firestore backup.');
  }

  const snapshot = await adminDb.collection('availability').get();
  let batch = adminDb.batch();
  let pending = 0;
  let migrated = 0;

  for (const document of snapshot.docs) {
    const data = document.data();
    const projection: Record<string, unknown> = {
      id: document.id,
      roomId: String(data.roomId ?? ''),
      status: String(data.status ?? 'held'),
      migratedAt: FieldValue.serverTimestamp(),
    };
    if (typeof data.date === 'string') projection.date = data.date;
    if (typeof data.checkIn === 'string') projection.checkIn = data.checkIn;
    if (typeof data.checkOut === 'string') projection.checkOut = data.checkOut;
    if (data.createdAt) projection.createdAt = data.createdAt;

    batch.set(document.ref, projection);
    pending += 1;
    migrated += 1;
    if (pending === 400) {
      await batch.commit();
      batch = adminDb.batch();
      pending = 0;
    }
  }

  if (pending > 0) await batch.commit();
  process.stdout.write(`Privacy migration completed: ${migrated} availability documents rewritten.\\n`);
}

main().catch((error) => {
  process.stderr.write(`Availability privacy migration failed: ${String(error)}\\n`);
  process.exitCode = 1;
});
