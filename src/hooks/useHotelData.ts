import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  cancelGuestBooking,
  createBlockedSlotAdmin,
  createBookingAtomic,
  deleteAvailabilitySlotAdmin,
  deleteRoomAdmin,
  deleteStaffAdmin,
  fetchAllBookingsAdmin,
  fetchAllGuestsAdmin,
  fetchAllReviewsAdmin,
  fetchApprovedReviews,
  fetchAvailability,
  fetchMyBookings,
  fetchRooms,
  fetchSiteContent,
  fetchStaffAdmins,
  moderateReviewAdmin,
  seedInitialHotelData,
  submitGuestReview,
  updateBookingAdmin,
  updateGuestAdmin,
  updateSiteContentAdmin,
  upsertRoomAdmin,
  upsertStaffAdmin,
} from '../services/hotelRepository.ts';
import { useAuth } from './useAuth.tsx';

export function useRooms() {
  return useQuery({
    queryKey: ['rooms'],
    queryFn: fetchRooms,
    staleTime: 60_000,
  });
}

export function useAvailability() {
  return useQuery({
    queryKey: ['availability'],
    queryFn: fetchAvailability,
    staleTime: 20_000,
  });
}

export function useSiteContent() {
  return useQuery({
    queryKey: ['siteContent'],
    queryFn: fetchSiteContent,
    staleTime: 60_000,
  });
}

export function useApprovedReviews() {
  return useQuery({
    queryKey: ['reviews', 'approved'],
    queryFn: fetchApprovedReviews,
    staleTime: 60_000,
  });
}

export function useMyBookings() {
  const { user, authReady } = useAuth();
  return useQuery({
    queryKey: ['bookings', 'my', user?.uid],
    queryFn: () => fetchMyBookings(user!.uid),
    enabled: authReady && Boolean(user?.uid),
  });
}

export function useCreateBooking() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: createBookingAtomic,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['availability'] });
      void qc.invalidateQueries({ queryKey: ['bookings'] });
    },
  });
}

export function useCancelBooking() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: cancelGuestBooking,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['availability'] });
      void qc.invalidateQueries({ queryKey: ['bookings'] });
    },
  });
}

export function useSubmitReview() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: submitGuestReview,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['reviews'] });
    },
  });
}

// Admin hooks
export function useAdminBookings() {
  const { isAdmin, authReady } = useAuth();
  return useQuery({
    queryKey: ['admin', 'bookings'],
    queryFn: fetchAllBookingsAdmin,
    enabled: authReady && isAdmin,
  });
}

export function useAdminGuests() {
  const { isAdmin, authReady } = useAuth();
  return useQuery({
    queryKey: ['admin', 'guests'],
    queryFn: fetchAllGuestsAdmin,
    enabled: authReady && isAdmin,
  });
}

export function useAdminReviews() {
  const { isAdmin, authReady } = useAuth();
  return useQuery({
    queryKey: ['admin', 'reviews'],
    queryFn: fetchAllReviewsAdmin,
    enabled: authReady && isAdmin,
  });
}

export function useAdminStaff() {
  const { isAdmin, authReady } = useAuth();
  return useQuery({
    queryKey: ['admin', 'staff'],
    queryFn: fetchStaffAdmins,
    enabled: authReady && isAdmin,
  });
}

export function useAdminMutations() {
  const qc = useQueryClient();
  const invalidateAll = () => {
    void qc.invalidateQueries({ queryKey: ['rooms'] });
    void qc.invalidateQueries({ queryKey: ['availability'] });
    void qc.invalidateQueries({ queryKey: ['siteContent'] });
    void qc.invalidateQueries({ queryKey: ['reviews'] });
    void qc.invalidateQueries({ queryKey: ['bookings'] });
    void qc.invalidateQueries({ queryKey: ['admin'] });
  };

  return {
    seedHotel: useMutation({ mutationFn: seedInitialHotelData, onSuccess: invalidateAll }),
    upsertRoom: useMutation({ mutationFn: upsertRoomAdmin, onSuccess: invalidateAll }),
    deleteRoom: useMutation({ mutationFn: deleteRoomAdmin, onSuccess: invalidateAll }),
    updateBooking: useMutation({
      mutationFn: ({ id, patch }: { id: string; patch: Parameters<typeof updateBookingAdmin>[1] }) =>
        updateBookingAdmin(id, patch),
      onSuccess: invalidateAll,
    }),
    createBlock: useMutation({ mutationFn: createBlockedSlotAdmin, onSuccess: invalidateAll }),
    deleteBlock: useMutation({ mutationFn: deleteAvailabilitySlotAdmin, onSuccess: invalidateAll }),
    updateGuest: useMutation({
      mutationFn: ({ uid, patch }: { uid: string; patch: Parameters<typeof updateGuestAdmin>[1] }) =>
        updateGuestAdmin(uid, patch),
      onSuccess: invalidateAll,
    }),
    moderateReview: useMutation({
      mutationFn: ({
        id,
        status,
        reply,
      }: {
        id: string;
        status: Parameters<typeof moderateReviewAdmin>[1];
        reply?: string;
      }) => moderateReviewAdmin(id, status, reply),
      onSuccess: invalidateAll,
    }),
    upsertStaff: useMutation({ mutationFn: upsertStaffAdmin, onSuccess: invalidateAll }),
    deleteStaff: useMutation({ mutationFn: deleteStaffAdmin, onSuccess: invalidateAll }),
    updateSiteContent: useMutation({ mutationFn: updateSiteContentAdmin, onSuccess: invalidateAll }),
  };
}
