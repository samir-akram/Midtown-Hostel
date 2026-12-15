# Security Specification — New Midtown Cairo

## 1. Data Invariants
1. **Default-Deny Safety Net**: Every path not explicitly matched is denied for all reads and writes.
2. **PII Isolation**: Guest contact fields (`guestEmail`, `guestPhone`, `guestName`, `notes`) inside `/bookings` and `/guests` are readable only by the owning authenticated user (`userId == request.auth.uid`) or verified hotel staff (`isAdmin()`). Public calendar queries use `/availability`, which stores zero PII.
3. **Referential & Atomic Integrity**: Creating a booking requires an existing room document in `/rooms/{roomId}` and an authenticated user whose `request.auth.uid` matches `userId`. Creating a public `/availability` slot by a guest requires `existsAfter(/databases/$(database)/documents/bookings/$(incoming().bookingId))` in the same batch.
4. **Terminal State & Action-Based Updates**: Guests can only transition their own `pending` or `confirmed` booking to `cancelled` (only `status` and `updatedAt` keys). Full state management (`confirmed`, `checked_in`, `checked_out`, room assignment, pricing) is restricted to verified admins.
5. **Email Verification Enforcement**: All authenticated writes and email-based admin recognition enforce `request.auth.token.email_verified == true`.

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Ghost Field Shadow Create on `/bookings`**: Adding `"isFreeStay": true` to a valid booking payload.
2. **Identity Spoofing on `/bookings`**: Authenticated user A creating a booking with `userId: "user-B-uid"`.
3. **Unverified Email Admin Spoof**: Token with `email: "samirmustafa704@gmail.com"` and `email_verified: false` attempting `/rooms` write.
4. **Guest Self-Approval on `/bookings`**: Guest creating a booking directly with `status: "confirmed"` or `paymentStatus: "paid"`.
5. **Guest Self-Promotion on `/guests`**: Guest updating `/guests/{uid}` with `vipTier: "vip"` or `totalSpentUsd: 0`.
6. **Guest Auto-Publishing `/reviews`**: Guest creating a review directly with `status: "approved"`.
7. **Orphan Booking Reference**: Creating a booking for a non-existent `roomId: "non-existent-room"`.
8. **Orphan Availability Slot**: Guest creating `/availability/{slotId}` without an atomic batched `/bookings/{bookingId}` write.
9. **ID Poisoning Attack**: Creating a document at `/bookings/${'a'.repeat(300)}` exceeding `128` chars or containing `/`.
10. **PII Blanket List Scraping**: Non-admin user calling `list` on `/bookings` without `where('userId', '==', uid)`.
11. **Guest Price Tampering Update**: Guest attempting `update` on `/bookings/{id}` modifying `totalUsd` or `roomId`.
12. **Timestamp Backdating**: Guest creating `/bookings/{id}` with client-supplied `createdAt` not equal to `request.time`.
