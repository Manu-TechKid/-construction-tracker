import { apiSlice } from '../../app/api/apiSlice';

export const managementCompaniesApiSlice = apiSlice.injectEndpoints({
  endpoints: (builder) => ({
    getManagementCompanies: builder.query({
      query: ({ search, isActive } = {}) => {
        const params = {};
        if (search) params.search = search;
        if (isActive !== undefined && isActive !== 'all') params.isActive = isActive;
        return {
          url: '/management-companies',
          params,
        };
      },
      providesTags: (result) => [
        'ManagementCompany',
        ...(result?.data?.managementCompanies || []).map(({ _id }) => ({
          type: 'ManagementCompany',
          id: _id,
        })),
      ],
    }),
    getManagementCompany: builder.query({
      query: (id) => `/management-companies/${id}`,
      providesTags: (result, error, id) => [{ type: 'ManagementCompany', id }],
    }),
    createManagementCompany: builder.mutation({
      query: (data) => ({
        url: '/management-companies',
        method: 'POST',
        body: data,
      }),
      invalidatesTags: ['ManagementCompany', 'Building'],
    }),
    updateManagementCompany: builder.mutation({
      query: ({ id, ...data }) => ({
        url: `/management-companies/${id}`,
        method: 'PATCH',
        body: data,
      }),
      invalidatesTags: (result, error, { id }) => [
        { type: 'ManagementCompany', id },
        'ManagementCompany',
        'Building',
      ],
    }),
    deleteManagementCompany: builder.mutation({
      query: ({ id, force = false }) => ({
        url: `/management-companies/${id}${force ? '?force=true' : ''}`,
        method: 'DELETE',
      }),
      invalidatesTags: ['ManagementCompany', 'Building'],
    }),
  }),
});

export const {
  useGetManagementCompaniesQuery,
  useGetManagementCompanyQuery,
  useCreateManagementCompanyMutation,
  useUpdateManagementCompanyMutation,
  useDeleteManagementCompanyMutation,
} = managementCompaniesApiSlice;
