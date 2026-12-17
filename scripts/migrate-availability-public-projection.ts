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

  const [snapshot, bookings] = await Promise.all([
    adminDb.collection('availability').get(),
    adminDb.collection('bookings').get(),
  ]);
  let batch = adminDb.batch();
  let pendingOperations = 0;
  let migrated = 0;
  let privateMappings = 0;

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

    // Preserve server-side ownership before removing the legacy public bookingId.
    const bookingId = typeof data.bookingId === 'string' ? data.bookingId : '';
    if (bookingId && data.status !== 'blocked') {
      const booking = bookings.docs.find((item) => item.id === bookingId);
      const slotIds: string[] = Array.isArray(booking?.get('nightSlotIds'))
        ? booking!.get('nightSlotIds')
        : [];
      if (slotIds.includes(document.id)) {
        batch.set(adminDb.collection('bookingNightSlots').doc(document.id), {
          bookingId,
          roomId: String(data.roomId ?? booking?.get('roomId') ?? ''),
          date: typeof data.date === 'string'
            ? data.date
            : document.id.slice(String(data.roomId ?? '').length + 1),
          createdAt: data.createdAt ?? FieldValue.serverTimestamp(),
        });
        pendingOperations += 1;
        privateMappings += 1;
      }
    }

    batch.set(document.ref, projection);
    pendingOperations += 1;
    migrated += 1;
    // Firestore batches are limited to 500 writes; two writes per booking slot are common.
    if (pendingOperations >= 400) {
      await batch.commit();
      batch = adminDb.batch();
      pendingOperations = 0;
    }
  }

  if (pendingOperations > 0) await batch.commit();
  process.stdout.write(
    `Privacy migration completed: ${migrated} public documents rewritten; ${privateMappings} private booking-slot mappings preserved.\\n`
  );
}

main().catch((error) => {
  process.stderr.write(`Availability privacy migration failed: ${String(error)}\\n`);
  process.exitCode = 1;
});
