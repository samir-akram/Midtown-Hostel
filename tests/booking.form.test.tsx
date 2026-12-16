import { describe, expect, test } from 'bun:test';
import { bookingFormSchema } from '../src/domain/types.ts';
import { calculateNights } from '../src/lib/utils.ts';
import { nightlyPriceUsd } from '../src/lib/pricing.ts';
import { buildWhatsAppUrl } from '../src/lib/contact.ts';

/**
 * The paths where a wrong value costs the guest money or loses the booking:
 * what the form accepts, how many nights are charged, what a night costs, and the
 * WhatsApp link a guest taps when the site cannot send.
 */

describe('booking form validation', () => {
  const valid = {
    guestName: 'Nadia Mansour',
    guestEmail: 'nadia@example.com',
    guestPhone: '+20 100 000 0000',
    nationality: 'Egypt',
    notes: '',
  };

  test('accepts a complete form', () => {
    expect(bookingFormSchema.safeParse(valid).success).toBe(true);
  });

  test('rejects a one-character name', () => {
    const result = bookingFormSchema.safeParse({ ...valid, guestName: 'N' });
    expect(result.success).toBe(false);
    if (!result.success) expect(result.error.issues[0].message).toContain('full name');
  });

  test('rejects an address that is not an email', () => {
    const result = bookingFormSchema.safeParse({ ...valid, guestEmail: 'nadia@' });
    expect(result.success).toBe(false);
    if (!result.success) expect(result.error.issues[0].message).toContain('valid email');
  });

  test('rejects a phone number too short to reach the guest', () => {
    const result = bookingFormSchema.safeParse({ ...valid, guestPhone: '123' });
    expect(result.success).toBe(false);
    if (!result.success) expect(result.error.issues[0].message).toContain('phone');
  });

  test('trims surrounding spaces rather than failing a pasted name', () => {
    const result = bookingFormSchema.safeParse({ ...valid, guestName: '  Nadia  ' });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.guestName).toBe('Nadia');
  });

  test('caps notes at the length the rules accept', () => {
    expect(bookingFormSchema.safeParse({ ...valid, notes: 'x'.repeat(1001) }).success).toBe(false);
  });
});

describe('nights charged', () => {
  test('counts calendar nights', () => {
    expect(calculateNights('2027-02-10', '2027-02-12')).toBe(2);
  });

  test('is zero for a same-day or reversed range, so no free night is sold', () => {
    expect(calculateNights('2027-02-10', '2027-02-10')).toBe(0);
    expect(calculateNights('2027-02-12', '2027-02-10')).toBe(0);
  });

  test('survives a DST change without gaining or losing a night', () => {
    // Egypt moves to summer time in late April; a stay across it is still two nights.
    expect(calculateNights('2027-04-28', '2027-04-30')).toBe(2);
    expect(calculateNights('2027-10-28', '2027-10-30')).toBe(2);
  });
});

describe('nightly price shown to the guest', () => {
  test('is the base rate when there is no seasonal multiplier', () => {
    expect(nightlyPriceUsd(54, undefined)).toBe(54);
    expect(nightlyPriceUsd(54, 0)).toBe(54);
    expect(nightlyPriceUsd(54, null)).toBe(54);
  });

  test('applies the seasonal multiplier from site content', () => {
    expect(nightlyPriceUsd(54, 1.25)).toBeCloseTo(67.5, 5);
  });

  test('a multi-night total matches the sum of nights', () => {
    const nightly = nightlyPriceUsd(84, 1.1);
    expect(nightly * 3).toBeCloseTo(277.2, 5);
  });
});

describe('whatsapp fallback link', () => {
  test('strips punctuation from the number so the link resolves', () => {
    expect(buildWhatsAppUrl('+20 101 709 2217', 'Hello')).toBe(
      'https://wa.me/201017092217?text=Hello'
    );
  });

  test('encodes the message', () => {
    expect(buildWhatsAppUrl('201017092217', 'Hi & welcome')).toBe(
      'https://wa.me/201017092217?text=Hi%20%26%20welcome'
    );
  });

  test('works with no text', () => {
    expect(buildWhatsAppUrl('201017092217', '')).toBe('https://wa.me/201017092217');
  });
});
