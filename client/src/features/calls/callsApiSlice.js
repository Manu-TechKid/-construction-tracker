import { apiSlice } from '../../app/api/apiSlice';

export const callsApiSlice = apiSlice.injectEndpoints({
  endpoints: (builder) => ({
    getCalls: builder.query({
      query: (params = {}) => ({
        url: '/calls',
        params,
      }),
      providesTags: (result = {}) => {
        const items = result?.data?.callLogs || [];
        return [
          'CallLog',
          ...items.map((c) => ({ type: 'CallLog', id: c._id })),
        ];
      },
      keepUnusedDataFor: 60,
    }),
    getCallById: builder.query({
      query: (id) => `/calls/${id}`,
      providesTags: (result, error, id) => [{ type: 'CallLog', id }],
    }),
    getCallStats: builder.query({
      query: (params = {}) => ({ url: '/calls/stats', params }),
      providesTags: ['CallLog'],
    }),
    getDueFollowUps: builder.query({
      query: (params) =>
        params && Object.keys(params).length > 0
          ? { url: '/calls/due-followups', params }
          : '/calls/due-followups',
      providesTags: ['CallLog'],
      keepUnusedDataFor: 30,
    }),
    createCall: builder.mutation({
      query: (body) => ({
        url: '/calls',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['CallLog', 'Reminder'],
    }),
    updateCall: builder.mutation({
      query: ({ id, ...patch }) => ({
        url: `/calls/${id}`,
        method: 'PATCH',
        body: patch,
      }),
      invalidatesTags: (r, e, { id }) => [{ type: 'CallLog', id }, 'CallLog', 'Reminder'],
    }),
    completeFollowUp: builder.mutation({
      query: ({ id, note }) => ({
        url: `/calls/${id}/complete-followup`,
        method: 'PATCH',
        body: { note },
      }),
      invalidatesTags: (r, e, { id }) => [{ type: 'CallLog', id }, 'CallLog', 'Reminder'],
    }),
    snoozeFollowUp: builder.mutation({
      query: ({ id, days, newDate, reminderDaysBefore }) => ({
        url: `/calls/${id}/snooze-followup`,
        method: 'PATCH',
        body: { days, newDate, reminderDaysBefore },
      }),
      invalidatesTags: (r, e, { id }) => [{ type: 'CallLog', id }, 'CallLog', 'Reminder'],
    }),
    deleteCall: builder.mutation({
      query: (id) => ({ url: `/calls/${id}`, method: 'DELETE' }),
      invalidatesTags: ['CallLog', 'Reminder'],
    }),
  }),
});

export const {
  useGetCallsQuery,
  useGetCallByIdQuery,
  useGetCallStatsQuery,
  useGetDueFollowUpsQuery,
  useCreateCallMutation,
  useUpdateCallMutation,
  useCompleteFollowUpMutation,
  useSnoozeFollowUpMutation,
  useDeleteCallMutation,
} = callsApiSlice;
