import { apiSlice } from '../../app/api/apiSlice';

export const purchasesApiSlice = apiSlice.injectEndpoints({
  endpoints: (builder) => ({
    // Purchases
    getPurchases: builder.query({
      query: (params = {}) => ({
        url: '/purchases',
        params: Object.fromEntries(
          Object.entries(params).filter(([, v]) => v !== undefined && v !== '' && v !== 'all')
        ),
      }),
      providesTags: (result) => [
        'Purchase',
        ...(result?.data?.purchases || []).map(({ _id }) => ({ type: 'Purchase', id: _id })),
      ],
    }),
    getPurchaseSummary: builder.query({
      query: (params = {}) => ({
        url: '/purchases/summary',
        params: Object.fromEntries(
          Object.entries(params).filter(([, v]) => v !== undefined && v !== '' && v !== 'all')
        ),
      }),
      providesTags: ['Purchase'],
    }),
    getPurchase: builder.query({
      query: (id) => `/purchases/${id}`,
      providesTags: (result, error, id) => [{ type: 'Purchase', id }],
    }),
    createPurchase: builder.mutation({
      query: (data) => ({
        url: '/purchases',
        method: 'POST',
        body: data,
      }),
      invalidatesTags: ['Purchase', 'Building'],
    }),
    updatePurchase: builder.mutation({
      query: ({ id, ...data }) => ({
        url: `/purchases/${id}`,
        method: 'PATCH',
        body: data,
      }),
      invalidatesTags: (result, error, { id }) => [
        { type: 'Purchase', id },
        'Purchase',
        'Building',
      ],
    }),
    updatePurchaseAllocations: builder.mutation({
      query: ({ id, allocations }) => ({
        url: `/purchases/${id}/allocations`,
        method: 'PATCH',
        body: { allocations },
      }),
      invalidatesTags: (result, error, { id }) => [
        { type: 'Purchase', id },
        'Purchase',
        'Building',
      ],
    }),
    syncPurchaseToInventory: builder.mutation({
      query: ({ id, storageLocation }) => ({
        url: `/purchases/${id}/sync-inventory`,
        method: 'POST',
        body: { storageLocation },
      }),
      invalidatesTags: (result, error, { id }) => [
        { type: 'Purchase', id },
        'Purchase',
        'Material',
      ],
    }),
    deletePurchase: builder.mutation({
      query: (id) => ({
        url: `/purchases/${id}`,
        method: 'DELETE',
      }),
      invalidatesTags: ['Purchase', 'Building'],
    }),

    // Material Inventory
    getMaterials: builder.query({
      query: (params = {}) => ({
        url: '/materials',
        params: Object.fromEntries(
          Object.entries(params).filter(([, v]) => v !== undefined && v !== '' && v !== 'all')
        ),
      }),
      providesTags: (result) => [
        'Material',
        ...(result?.data?.materials || []).map(({ _id }) => ({ type: 'Material', id: _id })),
      ],
    }),
    createMaterial: builder.mutation({
      query: (data) => ({
        url: '/materials',
        method: 'POST',
        body: data,
      }),
      invalidatesTags: ['Material'],
    }),
    updateMaterial: builder.mutation({
      query: ({ id, ...data }) => ({
        url: `/materials/${id}`,
        method: 'PATCH',
        body: data,
      }),
      invalidatesTags: (result, error, { id }) => [{ type: 'Material', id }, 'Material'],
    }),
    addMaterialTransaction: builder.mutation({
      query: ({ id, ...data }) => ({
        url: `/materials/${id}/transaction`,
        method: 'POST',
        body: data,
      }),
      invalidatesTags: (result, error, { id }) => [{ type: 'Material', id }, 'Material'],
    }),
    deleteMaterial: builder.mutation({
      query: (id) => ({
        url: `/materials/${id}`,
        method: 'DELETE',
      }),
      invalidatesTags: ['Material'],
    }),
  }),
});

export const {
  useGetPurchasesQuery,
  useGetPurchaseSummaryQuery,
  useGetPurchaseQuery,
  useCreatePurchaseMutation,
  useUpdatePurchaseMutation,
  useUpdatePurchaseAllocationsMutation,
  useSyncPurchaseToInventoryMutation,
  useDeletePurchaseMutation,
  useGetMaterialsQuery,
  useCreateMaterialMutation,
  useUpdateMaterialMutation,
  useAddMaterialTransactionMutation,
  useDeleteMaterialMutation,
} = purchasesApiSlice;
