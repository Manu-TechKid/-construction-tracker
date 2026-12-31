import { apiSlice } from '../../app/api/apiSlice';

export const staffApplicationsApiSlice = apiSlice.injectEndpoints({
  endpoints: (builder) => ({
    getStaffApplications: builder.query({
      query: (params = {}) => ({
        url: '/staff-applications',
        params: Object.fromEntries(
          Object.entries(params).filter(([, v]) => v !== undefined && v !== '' && v !== 'all')
        ),
      }),
      providesTags: (result) => [
        'StaffApplication',
        ...(result?.data?.applications || []).map(({ _id }) => ({
          type: 'StaffApplication',
          id: _id,
        })),
      ],
    }),
    getStaffApplication: builder.query({
      query: (id) => `/staff-applications/${id}`,
      providesTags: (result, error, id) => [{ type: 'StaffApplication', id }],
    }),
    createStaffInvite: builder.mutation({
      query: (data) => ({
        url: '/staff-applications/invite',
        method: 'POST',
        body: data,
      }),
      invalidatesTags: ['StaffApplication'],
    }),
    createStaffApplicationDirect: builder.mutation({
      query: (data) => ({
        url: '/staff-applications',
        method: 'POST',
        body: data,
      }),
      invalidatesTags: ['StaffApplication'],
    }),
    updateStaffApplication: builder.mutation({
      query: ({ id, ...data }) => ({
        url: `/staff-applications/${id}`,
        method: 'PATCH',
        body: data,
      }),
      invalidatesTags: (result, error, { id }) => [
        { type: 'StaffApplication', id },
        'StaffApplication',
      ],
    }),
    updateStaffApplicationStatus: builder.mutation({
      query: ({ id, status, reviewNotes, officeUse }) => ({
        url: `/staff-applications/${id}/status`,
        method: 'PATCH',
        body: { status, reviewNotes, officeUse },
      }),
      invalidatesTags: (result, error, { id }) => [
        { type: 'StaffApplication', id },
        'StaffApplication',
      ],
    }),
    regenerateStaffInviteLink: builder.mutation({
      query: ({ id, expiryDays = 30 }) => ({
        url: `/staff-applications/${id}/regenerate-link`,
        method: 'PATCH',
        body: { expiryDays },
      }),
      invalidatesTags: (result, error, { id }) => [
        { type: 'StaffApplication', id },
        'StaffApplication',
      ],
    }),
    revealStaffBankDetails: builder.mutation({
      query: (id) => ({
        url: `/staff-applications/${id}/bank-details`,
        method: 'GET',
      }),
    }),
    deleteStaffApplication: builder.mutation({
      query: (id) => ({
        url: `/staff-applications/${id}`,
        method: 'DELETE',
      }),
      invalidatesTags: ['StaffApplication'],
    }),
  }),
});

export const {
  useGetStaffApplicationsQuery,
  useGetStaffApplicationQuery,
  useCreateStaffInviteMutation,
  useCreateStaffApplicationDirectMutation,
  useUpdateStaffApplicationMutation,
  useUpdateStaffApplicationStatusMutation,
  useRegenerateStaffInviteLinkMutation,
  useRevealStaffBankDetailsMutation,
  useDeleteStaffApplicationMutation,
} = staffApplicationsApiSlice;
