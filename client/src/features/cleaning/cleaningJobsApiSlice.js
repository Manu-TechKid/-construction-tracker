import { apiSlice } from '../../app/api/apiSlice';

const formatLocalDateOnly = (dateValue) => {
  const d = dateValue instanceof Date ? dateValue : new Date(dateValue);
  if (Number.isNaN(d.getTime())) return null;
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
};

const normalizeQueryValue = (value) => {
  if (value === undefined || value === null || value === '' || value === 'all' || value === 'null' || value === 'undefined') {
    return null;
  }
  if (value instanceof Date) return formatLocalDateOnly(value);
  if (typeof value === 'object' && typeof value.toISOString === 'function') return formatLocalDateOnly(value);
  if (typeof value === 'object' && value?.$d instanceof Date) return formatLocalDateOnly(value.$d);
  return String(value);
};

const toQueryString = (params = {}) => {
  const searchParams = new URLSearchParams();
  Object.keys(params).forEach(key => {
    const normalized = normalizeQueryValue(params[key]);
    if (normalized !== null) searchParams.append(key, normalized);
  });
  return searchParams.toString();
};

export const cleaningJobsApiSlice = apiSlice.injectEndpoints({
  endpoints: builder => ({
    getCleaningJobs: builder.query({
      query: (params = {}) => `/cleaning-jobs?${toQueryString(params)}`,
      providesTags: (result) =>
        result?.data?.cleaningJobs
          ? [...result.data.cleaningJobs.map(({ _id }) => ({ type: 'CleaningJob', id: _id })), { type: 'CleaningJob', id: 'LIST' }]
          : [{ type: 'CleaningJob', id: 'LIST' }],
    }),
    getCleaningJob: builder.query({
      query: (id) => `/cleaning-jobs/${id}`,
      providesTags: (result, error, id) => [{ type: 'CleaningJob', id }],
    }),
    getPendingCleaningAlerts: builder.query({
      query: () => '/cleaning-jobs/pending-alerts',
      providesTags: [{ type: 'CleaningJob', id: 'LIST' }],
      keepUnusedDataFor: 30,
    }),
    getApartmentHistory: builder.query({
      query: (params = {}) => `/cleaning-jobs/apartment-history?${toQueryString(params)}`,
      providesTags: [{ type: 'CleaningJob', id: 'LIST' }],
    }),
    getCleaningReports: builder.query({
      query: (params = {}) => `/cleaning-jobs/reports?${toQueryString(params)}`,
      providesTags: [{ type: 'CleaningJob', id: 'LIST' }],
    }),
    getCleaningJobSubcategories: builder.query({
      query: () => '/cleaning-jobs/subcategories',
    }),
    createCleaningJob: builder.mutation({
      query: (cleaningJob) => ({
        url: '/cleaning-jobs',
        method: 'POST',
        body: cleaningJob,
      }),
      invalidatesTags: [{ type: 'CleaningJob', id: 'LIST' }],
    }),
    updateCleaningJob: builder.mutation({
      query: ({ id, ...cleaningJob }) => ({
        url: `/cleaning-jobs/${id}`,
        method: 'PATCH',
        body: cleaningJob,
      }),
      invalidatesTags: (result, error, { id }) => [{ type: 'CleaningJob', id }, { type: 'CleaningJob', id: 'LIST' }],
    }),
    approveCleaningJob: builder.mutation({
      query: ({ id, notes }) => ({
        url: `/cleaning-jobs/${id}/approve`,
        method: 'PATCH',
        body: { notes },
      }),
      invalidatesTags: (result, error, { id }) => [{ type: 'CleaningJob', id }, { type: 'CleaningJob', id: 'LIST' }],
    }),
    manageReturnVisit: builder.mutation({
      query: ({ id, ...body }) => ({
        url: `/cleaning-jobs/${id}/return-visit`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: (result, error, { id }) => [{ type: 'CleaningJob', id }, { type: 'CleaningJob', id: 'LIST' }],
    }),
    uploadCleaningPhoto: builder.mutation({
      query: (formData) => ({
        url: '/uploads/cleaning-photo',
        method: 'POST',
        body: formData,
      }),
    }),
    deleteCleaningJob: builder.mutation({
      query: (id) => ({
        url: `/cleaning-jobs/${id}`,
        method: 'DELETE',
      }),
      invalidatesTags: [{ type: 'CleaningJob', id: 'LIST' }],
    }),
  }),
});

export const {
  useGetCleaningJobsQuery,
  useGetCleaningJobQuery,
  useGetPendingCleaningAlertsQuery,
  useGetApartmentHistoryQuery,
  useGetCleaningReportsQuery,
  useGetCleaningJobSubcategoriesQuery,
  useCreateCleaningJobMutation,
  useUpdateCleaningJobMutation,
  useApproveCleaningJobMutation,
  useManageReturnVisitMutation,
  useUploadCleaningPhotoMutation,
  useDeleteCleaningJobMutation,
} = cleaningJobsApiSlice;
