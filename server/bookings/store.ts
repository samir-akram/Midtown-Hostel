/**
 * Storage the booking flow needs, behind an interface so the same rules run against
 * Firestore in production and an in-memory implementation in tests.
 *
 * Bookings are created here with the Admin SDK, which bypasses Firestore rules. That is
 * deliberate: the guest needs no account, and the bookings collection stops accepting
 * browser writes altogether.
 */

export interface RoomRate {
  id: string;
  slug: string;
  nameEn: string;
  basePriceUsd: number;
  maxGuests: number;
  status: string;
}

export interface ChargeSettings {
  seasonalMultiplier: number;
  egpPerUsd: number;
}

export interface BookingDraft {
  id: string;
  bookingRef: string;
  roomId: string;
  roomSlug: string;
  roomName: string;
  guestName: string;
  guestEmail: string;
  guestPhone: string;
  nationality?: string;
  notes?: string;
  checkIn: string;
  checkOut: string;
  nights: number;
  guestsCount: number;
  extras: string[];
  totalUsd: number;
  /** One id per night, `roomId_YYYY-MM-DD`, claimed inside the same transaction. */
  nightSlotIds: string[];
}

export interface GuestBookingSummary {
  bookingId: string;
  bookingRef: string;
  roomName: string;
  checkIn: string;
  checkOut: string;
  nights: number;
  totalUsd: number;
  status: string;
  paymentStatus: string;
}

export interface BookingStore {
  getRoom(roomId: string): Promise<RoomRate | null>;
  getChargeSettings(): Promise<ChargeSettings>;
  /** True when none of the given night slots is taken. */
  nightsAreFree(roomId: string, slotIds: string[]): Promise<boolean>;
  /**
   * Claim every night slot and write the booking in one transaction. Returns null when a
   * slot was taken between the check and the write, which is the race the old
   * client-side check could not win.
   */
  createBookingAtomic(draft: BookingDraft): Promise<{ bookingId: string; bookingRef: string } | null>;
  /**
   * Block every night in a range for maintenance, in one transaction. Returns the dates
   * that were already taken, which is the honest answer to "why did it not work".
   */
  blockNights(input: {
    roomId: string;
    dates: string[];
    reason: string;
  }): Promise<{ blocked: number; conflicts: string[] }>;
  /** Release nights a maintenance block holds. Booked nights are left alone. */
  releaseBlock(input: {
    roomId: string;
    dates: string[];
  }): Promise<{ released: number }>;
  /** Release the nights a booking holds. Safe to call twice. */
  releaseNights(bookingId: string): Promise<{ released: number; status: string } | null>;
  getBooking(bookingId: string): Promise<{ id: string; userId: string | null; status: string } | null>;
  /**
   * A guest's own booking, found by its reference plus the email it was booked with.
   * Both have to match: a reference alone is short and guessable.
   */
  findBookingForGuest(input: {
    bookingRef: string;
    email: string;
  }): Promise<GuestBookingSummary | null>;
}
