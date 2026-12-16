import { beforeEach, describe, expect, mock, test } from 'bun:test';
import { cleanup, render, screen } from '@testing-library/react';

/**
 * The admin gate is the only thing standing between a stranger with a Google
 * account and the hotel's bookings. These tests render the gate itself in each
 * state it refuses, without the signed-in dashboard (that needs the whole data
 * layer, and testing it would be testing the mocks).
 */

const authState = {
  user: null as null | { email: string; displayName?: string },
  authReady: true,
  isAdmin: false,
  adminChecked: true,
  signIn: mock(async () => {}),
  signOut: mock(async () => {}),
};

mock.module('../src/hooks/useAuth.tsx', () => ({ useAuth: () => authState }));
// The gate renders before any data hook is used; these stubs keep the module's
// exports resolvable without pulling Firestore into the test.
const dataStub = {
  useAdminBookings: () => ({}),
  useAdminGuests: () => ({}),
  useAdminMutations: () => ({}),
  useAdminReviews: () => ({}),
  useAdminStaff: () => ({}),
  useApprovedReviews: () => ({}),
  useAvailability: () => ({}),
  useCancelBooking: () => ({}),
  useCreateBooking: () => ({}),
  useMyBookings: () => ({}),
  useRooms: () => ({}),
  useSiteContent: () => ({}),
  useSubmitReview: () => ({}),
};
mock.module('../src/hooks/useHotelData.ts', () => dataStub);

const { AdminDashboard } = await import('../src/features/admin/AdminDashboard.tsx');

describe('admin gate', () => {
  beforeEach(() => {
    cleanup();
    authState.user = null;
    authState.authReady = true;
    authState.isAdmin = false;
    authState.adminChecked = true;
  });

  test('shows nothing staff-only while the session is still being checked', () => {
    authState.authReady = false;
    render(<AdminDashboard />);
    expect(screen.getByText(/Verifying hotel operations credentials/i)).toBeDefined();
    expect(screen.queryByText(/Staff Access Required/i)).toBeNull();
    expect(screen.queryByText(/New Midtown Operations/i)).toBeNull();
  });

  test('asks a signed-out visitor to sign in', () => {
    render(<AdminDashboard />);
    expect(screen.getByText(/Sign in with an authorized hotel staff Google account/i)).toBeDefined();
    expect(screen.queryByText(/Staff Access Required/i)).toBeNull();
  });

  test('refuses a signed-in account that is not on the staff list', () => {
    authState.user = { email: 'someone@gmail.com' };
    render(<AdminDashboard />);
    expect(screen.getByText(/Staff Access Required/i)).toBeDefined();
    // The refusal names the account, so staff can tell which login to switch from.
    expect(screen.getByText('someone@gmail.com')).toBeDefined();
    expect(screen.getByText(/Switch Account/i)).toBeDefined();
  });

  test('a refused account sees no booking, guest or pricing data', () => {
    authState.user = { email: 'someone@gmail.com' };
    render(<AdminDashboard />);
    for (const heading of [/Bookings/i, /Guests/i, /Pricing/i, /Reports/i]) {
      expect(screen.queryByText(heading)).toBeNull();
    }
  });
});
