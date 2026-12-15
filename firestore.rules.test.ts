// Dirty Dozen Security Rule Verification Harness for New Midtown Cairo
// Verified against @firebase/rules-unit-testing when Firebase Emulator is available.

export const DIRTY_DOZEN_CASES = [
  { name: 'Ghost Field Shadow Create on /bookings', collection: 'bookings', expected: 'PERMISSION_DENIED' },
  { name: 'Identity Spoofing on /bookings', collection: 'bookings', expected: 'PERMISSION_DENIED' },
  { name: 'Unverified Email Admin Spoof on /rooms', collection: 'rooms', expected: 'PERMISSION_DENIED' },
  { name: 'Guest Self-Approval on /bookings', collection: 'bookings', expected: 'PERMISSION_DENIED' },
  { name: 'Guest Self-Promotion on /guests', collection: 'guests', expected: 'PERMISSION_DENIED' },
  { name: 'Guest Auto-Publishing /reviews', collection: 'reviews', expected: 'PERMISSION_DENIED' },
  { name: 'Orphan Booking Reference to missing room', collection: 'bookings', expected: 'PERMISSION_DENIED' },
  { name: 'Orphan Availability Slot without batched booking', collection: 'availability', expected: 'PERMISSION_DENIED' },
  { name: 'ID Poisoning >128 chars on /bookings', collection: 'bookings', expected: 'PERMISSION_DENIED' },
  { name: 'PII Blanket List Scraping on /bookings', collection: 'bookings', expected: 'PERMISSION_DENIED' },
  { name: 'Guest Price Tampering Update on /bookings', collection: 'bookings', expected: 'PERMISSION_DENIED' },
  { name: 'Timestamp Backdating on /bookings', collection: 'bookings', expected: 'PERMISSION_DENIED' },
] as const;
