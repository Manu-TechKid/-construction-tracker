import React, { useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Container,
  FormControl,
  Grid,
  IconButton,
  InputAdornment,
  InputLabel,
  Link,
  MenuItem,
  Paper,
  Select,
  Tab,
  Tabs,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import {
  Add as AddIcon,
  CallSplit as SplitIcon,
  Delete as DeleteIcon,
  Edit as EditIcon,
  Inventory2 as InventoryIcon,
  ReceiptLong as ReceiptIcon,
  Search as SearchIcon,
  ShoppingCart as CartIcon,
  SyncAlt as SyncIcon,
  Assessment as ReportIcon,
} from '@mui/icons-material';
import { toast } from 'react-toastify';
import {
  useGetPurchasesQuery,
  useGetPurchaseSummaryQuery,
  useCreatePurchaseMutation,
  useUpdatePurchaseMutation,
  useUpdatePurchaseAllocationsMutation,
  useSyncPurchaseToInventoryMutation,
  useDeletePurchaseMutation,
} from '../../features/purchases/purchasesApiSlice';
import { useGetBuildingsQuery } from '../../features/buildings/buildingsApiSlice';
import { useGetWorkOrdersQuery } from '../../features/workOrders/workOrdersApiSlice';
import { useAuth } from '../../hooks/useAuth';
import { formatDate } from '../../utils/dateUtils';
import PurchaseDialog from '../../components/purchases/PurchaseDialog';
import AllocationSplitDialog from '../../components/purchases/AllocationSplitDialog';
import MaterialInventoryTab from '../../components/purchases/MaterialInventoryTab';

const formatCurrency = (v) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(Number(v || 0));

const getApiOrigin = () => {
  const defaultUrl = 'https://construction-tracker-webapp.onrender.com/api/v1';
  const envUrl = (process.env.REACT_APP_API_URL || '').trim();
  return (/^https?:\/\//i.test(envUrl) ? envUrl : defaultUrl)
    .replace(/\/+$/, '')
    .replace(/\/api\/v1$/i, '');
};

const getReceiptUrl = (url) => {
  if (!url) return '#';
  if (/^https?:\/\//i.test(url)) return url;
  return `${getApiOrigin()}${url.startsWith('/') ? url : `/${url}`}`;
};

const STATUS_META = {
  recorded: { label: 'Recorded', color: 'default' },
  verified: { label: 'Verified', color: 'primary' },
  reimbursed: { label: 'Reimbursed', color: 'success' },
  partial_return: { label: 'Partial Return', color: 'warning' },
  returned: { label: 'Returned', color: 'error' },
};

const Purchases = () => {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin' || user?.role === 'superuser';
  const canManage = isAdmin || user?.role === 'manager' || user?.role === 'supervisor';

  const [tab, setTab] = useState(0);
  const [search, setSearch] = useState('');
  const [buildingFilter, setBuildingFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const [purchaseDialogOpen, setPurchaseDialogOpen] = useState(false);
  const [editingPurchase, setEditingPurchase] = useState(null);
  const [splitTarget, setSplitTarget] = useState(null);

  const queryParams = {
    search: search.trim() || undefined,
    building: buildingFilter,
    status: statusFilter,
    startDate: startDate || undefined,
    endDate: endDate || undefined,
  };

  const { data: purchasesData, isLoading, error } = useGetPurchasesQuery(queryParams);
  const { data: summaryData } = useGetPurchaseSummaryQuery(
    {
      building: buildingFilter,
      startDate: startDate || undefined,
      endDate: endDate || undefined,
    },
    { skip: !canManage }
  );
  const { data: buildingsData } = useGetBuildingsQuery({ limit: 200 });
  const { data: workOrdersData } = useGetWorkOrdersQuery({ limit: 200 });

  const [createPurchase, { isLoading: isCreating }] = useCreatePurchaseMutation();
  const [updatePurchase, { isLoading: isUpdating }] = useUpdatePurchaseMutation();
  const [updateAllocations, { isLoading: isSplitting }] = useUpdatePurchaseAllocationsMutation();
  const [syncToInventory] = useSyncPurchaseToInventoryMutation();
  const [deletePurchase] = useDeletePurchaseMutation();

  const purchases = purchasesData?.data?.purchases || [];
  const summary = summaryData?.data?.summary;
  const buildings = buildingsData?.data?.buildings || [];
  const workOrders =
    workOrdersData?.data?.workOrders || workOrdersData?.workOrders || [];

  const handleSavePurchase = async (payload) => {
    try {
      if (editingPurchase) {
        await updatePurchase({ id: editingPurchase._id, ...payload }).unwrap();
        toast.success('Purchase updated');
      } else {
        await createPurchase(payload).unwrap();
        toast.success('Purchase registered');
      }
      setPurchaseDialogOpen(false);
      setEditingPurchase(null);
    } catch (err) {
      toast.error(err?.data?.message || 'Failed to save purchase');
    }
  };

  const handleSaveSplit = async (allocations) => {
    if (!splitTarget) return;
    try {
      await updateAllocations({ id: splitTarget._id, allocations }).unwrap();
      toast.success('Cost split saved without duplicating costs');
      setSplitTarget(null);
    } catch (err) {
      toast.error(err?.data?.message || 'Failed to save cost split');
    }
  };

  const handleSyncInventory = async (purchase) => {
    try {
      const res = await syncToInventory({ id: purchase._id }).unwrap();
      toast.success(`Synced ${res?.data?.syncedCount || 0} item(s) to Material Inventory`);
    } catch (err) {
      toast.error(err?.data?.message || 'Nothing new to sync to inventory');
    }
  };

  const handleDelete = async (purchase) => {
    if (!window.confirm(`Delete purchase ${purchase.purchaseNumber}?`)) return;
    try {
      await deletePurchase(purchase._id).unwrap();
      toast.success('Purchase deleted');
    } catch (err) {
      toast.error(err?.data?.message || 'Failed to delete purchase');
    }
  };

  return (
    <Container maxWidth="xl" sx={{ mt: 2, mb: 4 }}>
      <Box
        sx={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 2,
          mb: 3,
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
          <CartIcon color="primary" sx={{ fontSize: 36 }} />
          <Box>
            <Typography variant="h4" fontWeight={700}>
              Purchases & Materials
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Track receipts, Home Depot/Lowe's/Sherwin-Williams spend, inventory stock & multi-unit cost splits
            </Typography>
          </Box>
        </Box>
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          onClick={() => {
            setEditingPurchase(null);
            setPurchaseDialogOpen(true);
          }}
        >
          Register Purchase
        </Button>
      </Box>

      {/* KPI Cards */}
      {canManage && summary && (
        <Grid container spacing={2} sx={{ mb: 3 }}>
          <Grid item xs={6} md={3}>
            <Card variant="outlined" sx={{ borderLeft: '4px solid', borderLeftColor: 'primary.main' }}>
              <CardContent sx={{ py: 1.5, '&:last-child': { pb: 1.5 } }}>
                <Typography variant="caption" color="text.secondary">TOTAL PURCHASED</Typography>
                <Typography variant="h5" fontWeight={700} color="primary.main">
                  {formatCurrency(summary.totalSpent)}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {summary.purchaseCount} purchase(s) • {summary.withReceipts} with receipt
                </Typography>
              </CardContent>
            </Card>
          </Grid>
          <Grid item xs={6} md={3}>
            <Card variant="outlined" sx={{ borderLeft: '4px solid', borderLeftColor: 'success.main' }}>
              <CardContent sx={{ py: 1.5, '&:last-child': { pb: 1.5 } }}>
                <Typography variant="caption" color="text.secondary">ALLOCATED TO JOBS</Typography>
                <Typography variant="h5" fontWeight={700} color="success.main">
                  {formatCurrency(summary.totalAllocated)}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  Zero double-counting
                </Typography>
              </CardContent>
            </Card>
          </Grid>
          <Grid item xs={6} md={3}>
            <Card variant="outlined" sx={{ borderLeft: '4px solid', borderLeftColor: 'warning.main' }}>
              <CardContent sx={{ py: 1.5, '&:last-child': { pb: 1.5 } }}>
                <Typography variant="caption" color="text.secondary">UNALLOCATED / STOCK</Typography>
                <Typography variant="h5" fontWeight={700} color="warning.main">
                  {formatCurrency(summary.totalUnallocated)}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  Pending split or warehouse stock
                </Typography>
              </CardContent>
            </Card>
          </Grid>
          <Grid item xs={6} md={3}>
            <Card variant="outlined" sx={{ borderLeft: '4px solid', borderLeftColor: 'info.main' }}>
              <CardContent sx={{ py: 1.5, '&:last-child': { pb: 1.5 } }}>
                <Typography variant="caption" color="text.secondary">SURPLUS / RETURNED LINES</Typography>
                <Typography variant="h5" fontWeight={700} color="info.main">
                  {summary.surplusItemCount} / {summary.returnedItemCount}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  Surplus items / Returns
                </Typography>
              </CardContent>
            </Card>
          </Grid>
        </Grid>
      )}

      <Paper variant="outlined" sx={{ mb: 2 }}>
        <Tabs value={tab} onChange={(_, v) => setTab(v)} variant="scrollable" scrollButtons="auto">
          <Tab icon={<ReceiptIcon />} iconPosition="start" label={`Purchases & Receipts (${purchases.length})`} />
          <Tab icon={<InventoryIcon />} iconPosition="start" label="Material Inventory" />
          {canManage && <Tab icon={<ReportIcon />} iconPosition="start" label="Spend Breakdown" />}
        </Tabs>
      </Paper>

      {/* Tab 0: Purchases & Receipts */}
      {tab === 0 && (
        <Box>
          <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
            <Grid container spacing={2} alignItems="center">
              <Grid item xs={12} md={4}>
                <TextField
                  fullWidth
                  size="small"
                  placeholder="Search #, supplier, material, SKU, unit..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  InputProps={{
                    startAdornment: (
                      <InputAdornment position="start">
                        <SearchIcon fontSize="small" />
                      </InputAdornment>
                    ),
                  }}
                />
              </Grid>
              <Grid item xs={6} md={2.5}>
                <FormControl fullWidth size="small">
                  <InputLabel>Property</InputLabel>
                  <Select
                    label="Property"
                    value={buildingFilter}
                    onChange={(e) => setBuildingFilter(e.target.value)}
                  >
                    <MenuItem value="all">All Properties</MenuItem>
                    {buildings.map((b) => (
                      <MenuItem key={b._id} value={b._id}>
                        {b.name}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={6} md={1.5}>
                <FormControl fullWidth size="small">
                  <InputLabel>Status</InputLabel>
                  <Select
                    label="Status"
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                  >
                    <MenuItem value="all">All</MenuItem>
                    <MenuItem value="recorded">Recorded</MenuItem>
                    <MenuItem value="verified">Verified</MenuItem>
                    <MenuItem value="reimbursed">Reimbursed</MenuItem>
                    <MenuItem value="partial_return">Partial Return</MenuItem>
                    <MenuItem value="returned">Returned</MenuItem>
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={6} md={2}>
                <TextField
                  fullWidth
                  size="small"
                  type="date"
                  label="From"
                  InputLabelProps={{ shrink: true }}
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                />
              </Grid>
              <Grid item xs={6} md={2}>
                <TextField
                  fullWidth
                  size="small"
                  type="date"
                  label="To"
                  InputLabelProps={{ shrink: true }}
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                />
              </Grid>
            </Grid>
          </Paper>

          {error && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {error?.data?.message || 'Failed to load purchases'}
            </Alert>
          )}

          <TableContainer component={Paper} variant="outlined">
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Purchase # / Date</TableCell>
                  <TableCell>Supplier / Employee</TableCell>
                  <TableCell>Items</TableCell>
                  <TableCell>Allocated To</TableCell>
                  <TableCell align="right">Total</TableCell>
                  <TableCell align="center">Receipt</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell align="right">Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {isLoading ? (
                  <TableRow>
                    <TableCell colSpan={8} align="center" sx={{ py: 5 }}>
                      <CircularProgress />
                    </TableCell>
                  </TableRow>
                ) : purchases.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} align="center" sx={{ py: 5 }}>
                      <Typography color="text.secondary">
                        No purchases registered yet. Click "Register Purchase" to log Home Depot, Lowe's, or Sherwin-Williams receipts.
                      </Typography>
                    </TableCell>
                  </TableRow>
                ) : (
                  purchases.map((p) => {
                    const st = STATUS_META[p.status] || { label: p.status, color: 'default' };
                    return (
                      <TableRow key={p._id} hover>
                        <TableCell>
                          <Typography variant="body2" fontWeight={700}>
                            {p.purchaseNumber}
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            {formatDate(p.purchaseDate)}
                          </Typography>
                        </TableCell>
                        <TableCell>
                          <Typography variant="body2" fontWeight={600}>
                            {p.supplierName}
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            {p.purchasedBy?.name || 'Unknown'}
                          </Typography>
                        </TableCell>
                        <TableCell sx={{ maxWidth: 240 }}>
                          <Typography variant="body2" noWrap>
                            {p.items?.map((i) => `${i.quantity} ${i.unit} ${i.description}`).join(', ')}
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            {p.items?.length || 0} line(s)
                          </Typography>
                        </TableCell>
                        <TableCell>
                          {p.allocations?.length > 1 ? (
                            <Chip
                              size="small"
                              color="primary"
                              variant="outlined"
                              icon={<SplitIcon fontSize="small" />}
                              label={`Split (${p.allocations.length} units)`}
                            />
                          ) : p.allocations?.length === 1 ? (
                            <Typography variant="caption">
                              {p.allocations[0].building?.name || 'Property'}
                              {p.allocations[0].apartmentNumber ? ` #${p.allocations[0].apartmentNumber}` : ''}
                            </Typography>
                          ) : (
                            <Typography variant="caption" color="text.secondary">
                              Unallocated
                            </Typography>
                          )}
                          {Number(p.unallocatedAmount || 0) > 0.01 && (
                            <Typography variant="caption" color="warning.main" display="block">
                              Unalloc: {formatCurrency(p.unallocatedAmount)}
                            </Typography>
                          )}
                        </TableCell>
                        <TableCell align="right">
                          <Typography variant="body2" fontWeight={700}>
                            {formatCurrency(p.totalAmount)}
                          </Typography>
                        </TableCell>
                        <TableCell align="center">
                          {p.receiptFiles?.length > 0 ? (
                            <Chip
                              size="small"
                              label={`${p.receiptFiles.length}`}
                              icon={<ReceiptIcon fontSize="small" />}
                              color="success"
                              variant="outlined"
                              component={Link}
                              href={getReceiptUrl(p.receiptFiles[0].url)}
                              target="_blank"
                              rel="noopener noreferrer"
                              clickable
                            />
                          ) : (
                            <Typography variant="caption" color="text.secondary">
                              —
                            </Typography>
                          )}
                        </TableCell>
                        <TableCell>
                          <Chip label={st.label} color={st.color} size="small" />
                        </TableCell>
                        <TableCell align="right">
                          {canManage && (
                            <>
                              <Tooltip title="Split Cost Across Units / WOs">
                                <IconButton size="small" color="primary" onClick={() => setSplitTarget(p)}>
                                  <SplitIcon fontSize="small" />
                                </IconButton>
                              </Tooltip>
                              <Tooltip title="Send Available / Surplus Items to Inventory">
                                <IconButton size="small" color="info" onClick={() => handleSyncInventory(p)}>
                                  <SyncIcon fontSize="small" />
                                </IconButton>
                              </Tooltip>
                              <Tooltip title="Edit Purchase">
                                <IconButton
                                  size="small"
                                  onClick={() => {
                                    setEditingPurchase(p);
                                    setPurchaseDialogOpen(true);
                                  }}
                                >
                                  <EditIcon fontSize="small" />
                                </IconButton>
                              </Tooltip>
                            </>
                          )}
                          {isAdmin && (
                            <Tooltip title="Delete Purchase">
                              <IconButton size="small" color="error" onClick={() => handleDelete(p)}>
                                <DeleteIcon fontSize="small" />
                              </IconButton>
                            </Tooltip>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </TableContainer>
        </Box>
      )}

      {/* Tab 1: Material Inventory */}
      {tab === 1 && (
        <MaterialInventoryTab
          buildings={buildings}
          workOrders={workOrders}
          canManage={canManage}
          isAdmin={isAdmin}
        />
      )}

      {/* Tab 2: Spend Breakdown (Supplier, Employee, Property — anti-duplication) */}
      {tab === 2 && canManage && summary && (
        <Grid container spacing={2}>
          {[
            { title: 'Spend by Supplier', rows: summary.bySupplier, labelKey: 'supplier' },
            { title: 'Spend by Employee', rows: summary.byEmployee, labelKey: 'employeeName' },
            { title: 'Allocated Spend by Property', rows: summary.byBuilding, labelKey: 'buildingName' },
          ].map((panel) => (
            <Grid item xs={12} md={4} key={panel.title}>
              <TableContainer component={Paper} variant="outlined">
                <Box sx={{ p: 2, pb: 1 }}>
                  <Typography variant="subtitle1" fontWeight={700}>
                    {panel.title}
                  </Typography>
                </Box>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>Name</TableCell>
                      <TableCell align="center">#</TableCell>
                      <TableCell align="right">Total</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {panel.rows?.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={3} align="center">
                          <Typography variant="caption" color="text.secondary">
                            No data yet
                          </Typography>
                        </TableCell>
                      </TableRow>
                    ) : (
                      panel.rows.map((r, i) => (
                        <TableRow key={i}>
                          <TableCell>{r[panel.labelKey]}</TableCell>
                          <TableCell align="center">{r.count}</TableCell>
                          <TableCell align="right" sx={{ fontWeight: 600 }}>
                            {formatCurrency(r.total)}
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </TableContainer>
            </Grid>
          ))}
        </Grid>
      )}

      <PurchaseDialog
        open={purchaseDialogOpen}
        onClose={() => {
          setPurchaseDialogOpen(false);
          setEditingPurchase(null);
        }}
        onSubmit={handleSavePurchase}
        isSaving={isCreating || isUpdating}
        editingPurchase={editingPurchase}
        buildings={buildings}
        workOrders={workOrders}
        currentUserId={user?._id || user?.id}
      />

      <AllocationSplitDialog
        open={Boolean(splitTarget)}
        onClose={() => setSplitTarget(null)}
        purchase={splitTarget}
        buildings={buildings}
        workOrders={workOrders}
        onSave={handleSaveSplit}
        isSaving={isSplitting}
      />
    </Container>
  );
};

export default Purchases;
