import React, { useState } from 'react';
import {
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  Grid,
  IconButton,
  InputLabel,
  List,
  ListItem,
  ListItemText,
  MenuItem,
  Paper,
  Select,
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
  Delete as DeleteIcon,
  History as HistoryIcon,
  SwapHoriz as TxIcon,
} from '@mui/icons-material';
import { toast } from 'react-toastify';
import {
  useGetMaterialsQuery,
  useCreateMaterialMutation,
  useAddMaterialTransactionMutation,
  useDeleteMaterialMutation,
} from '../../features/purchases/purchasesApiSlice';
import { formatDate } from '../../utils/dateUtils';

const STATUS_META = {
  available: { label: 'Available', color: 'success' },
  low_stock: { label: 'Low Stock', color: 'warning' },
  surplus: { label: 'Surplus', color: 'info' },
  depleted: { label: 'Used Up', color: 'default' },
  returned: { label: 'Returned', color: 'error' },
};

const MaterialInventoryTab = ({ buildings = [], workOrders = [], canManage, isAdmin }) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [createOpen, setCreateOpen] = useState(false);
  const [txTarget, setTxTarget] = useState(null);
  const [historyTarget, setHistoryTarget] = useState(null);

  const [newMat, setNewMat] = useState({
    name: '',
    category: 'paint',
    brand: '',
    sku: '',
    unit: 'each',
    unitCost: 0,
    quantityPurchased: 1,
    minStockThreshold: 0,
    storageLocation: 'DSJ Warehouse',
    building: '',
    notes: '',
  });

  const [txForm, setTxForm] = useState({
    type: 'used',
    quantity: 1,
    building: '',
    apartmentNumber: '',
    workOrder: '',
    notes: '',
  });

  const { data, isLoading } = useGetMaterialsQuery({
    search: search.trim() || undefined,
    status: statusFilter,
  });
  const [createMaterial, { isLoading: isCreating }] = useCreateMaterialMutation();
  const [addTransaction, { isLoading: isLoggingTx }] = useAddMaterialTransactionMutation();
  const [deleteMaterial] = useDeleteMaterialMutation();

  const materials = data?.data?.materials || [];

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      await createMaterial({
        ...newMat,
        building: newMat.building || null,
        unitCost: Number(newMat.unitCost || 0),
        quantityPurchased: Number(newMat.quantityPurchased || 0),
        minStockThreshold: Number(newMat.minStockThreshold || 0),
      }).unwrap();
      toast.success('Material added to inventory');
      setCreateOpen(false);
      setNewMat({
        name: '',
        category: 'paint',
        brand: '',
        sku: '',
        unit: 'each',
        unitCost: 0,
        quantityPurchased: 1,
        minStockThreshold: 0,
        storageLocation: 'DSJ Warehouse',
        building: '',
        notes: '',
      });
    } catch (err) {
      toast.error(err?.data?.message || 'Failed to add material');
    }
  };

  const handleLogTx = async (e) => {
    e.preventDefault();
    if (!txTarget) return;
    try {
      await addTransaction({
        id: txTarget._id,
        ...txForm,
        quantity: Number(txForm.quantity || 0),
        building: txForm.building || null,
        workOrder: txForm.workOrder || null,
      }).unwrap();
      toast.success('Inventory updated');
      setTxTarget(null);
    } catch (err) {
      toast.error(err?.data?.message || 'Failed to update inventory');
    }
  };

  const handleDelete = async (m) => {
    if (!window.confirm(`Remove "${m.name}" from inventory?`)) return;
    try {
      await deleteMaterial(m._id).unwrap();
      toast.success('Material removed');
    } catch (err) {
      toast.error(err?.data?.message || 'Failed to remove material');
    }
  };

  return (
    <Box>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 2, mb: 2 }}>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.5, flex: 1 }}>
          <TextField
            size="small"
            placeholder="Search material, brand, SKU, location..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            sx={{ minWidth: 260 }}
          />
          <FormControl size="small" sx={{ minWidth: 160 }}>
            <InputLabel>Status</InputLabel>
            <Select
              label="Status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <MenuItem value="all">All Statuses</MenuItem>
              <MenuItem value="available">Available</MenuItem>
              <MenuItem value="surplus">Surplus</MenuItem>
              <MenuItem value="low_stock">Low Stock</MenuItem>
              <MenuItem value="depleted">Used Up</MenuItem>
              <MenuItem value="returned">Returned</MenuItem>
            </Select>
          </FormControl>
        </Box>
        {canManage && (
          <Button variant="contained" startIcon={<AddIcon />} onClick={() => setCreateOpen(true)}>
            Add Material
          </Button>
        )}
      </Box>

      <TableContainer component={Paper} variant="outlined">
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Material</TableCell>
              <TableCell>Location</TableCell>
              <TableCell align="right">Purchased</TableCell>
              <TableCell align="right">Used</TableCell>
              <TableCell align="right">Surplus</TableCell>
              <TableCell align="right">Returned</TableCell>
              <TableCell align="right">Available</TableCell>
              <TableCell>Status</TableCell>
              <TableCell align="right">Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={9} align="center" sx={{ py: 4 }}>
                  <CircularProgress size={28} />
                </TableCell>
              </TableRow>
            ) : materials.length === 0 ? (
              <TableRow>
                <TableCell colSpan={9} align="center" sx={{ py: 4 }}>
                  <Typography color="text.secondary">
                    No materials in inventory yet. Add stock manually or click "Send to Inventory" on any purchase.
                  </Typography>
                </TableCell>
              </TableRow>
            ) : (
              materials.map((m) => {
                const st = STATUS_META[m.status] || { label: m.status, color: 'default' };
                return (
                  <TableRow key={m._id} hover>
                    <TableCell>
                      <Typography variant="body2" fontWeight={600}>
                        {m.name}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {[m.brand, m.sku, m.unit].filter(Boolean).join(' • ')}
                      </Typography>
                    </TableCell>
                    <TableCell>{m.storageLocation || '—'}</TableCell>
                    <TableCell align="right">{m.quantityPurchased}</TableCell>
                    <TableCell align="right">{m.quantityUsed}</TableCell>
                    <TableCell align="right">{m.quantitySurplus}</TableCell>
                    <TableCell align="right">{m.quantityReturned}</TableCell>
                    <TableCell align="right">
                      <Typography variant="body2" fontWeight={700}>
                        {m.quantityAvailable} {m.unit}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Chip label={st.label} color={st.color} size="small" variant="outlined" />
                    </TableCell>
                    <TableCell align="right">
                      <Tooltip title="Log Usage / Return / Restock">
                        <IconButton
                          size="small"
                          color="primary"
                          onClick={() => {
                            setTxTarget(m);
                            setTxForm({
                              type: 'used',
                              quantity: 1,
                              building: m.building?._id || '',
                              apartmentNumber: '',
                              workOrder: '',
                              notes: '',
                            });
                          }}
                        >
                          <TxIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Transaction History">
                        <IconButton size="small" onClick={() => setHistoryTarget(m)}>
                          <HistoryIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                      {isAdmin && (
                        <Tooltip title="Delete">
                          <IconButton size="small" color="error" onClick={() => handleDelete(m)}>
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

      {/* Add Material Dialog */}
      <Dialog open={createOpen} onClose={() => setCreateOpen(false)} maxWidth="sm" fullWidth>
        <form onSubmit={handleCreate}>
          <DialogTitle>Add Material to Inventory</DialogTitle>
          <DialogContent dividers>
            <Grid container spacing={2}>
              <Grid item xs={12} sm={8}>
                <TextField
                  fullWidth
                  required
                  label="Material Name"
                  value={newMat.name}
                  onChange={(e) => setNewMat({ ...newMat, name: e.target.value })}
                />
              </Grid>
              <Grid item xs={12} sm={4}>
                <TextField
                  fullWidth
                  label="Unit"
                  placeholder="gal, LF, box"
                  value={newMat.unit}
                  onChange={(e) => setNewMat({ ...newMat, unit: e.target.value })}
                />
              </Grid>
              <Grid item xs={6}>
                <TextField
                  fullWidth
                  label="Brand / Supplier"
                  value={newMat.brand}
                  onChange={(e) => setNewMat({ ...newMat, brand: e.target.value })}
                />
              </Grid>
              <Grid item xs={6}>
                <TextField
                  fullWidth
                  label="SKU / Paint Code"
                  value={newMat.sku}
                  onChange={(e) => setNewMat({ ...newMat, sku: e.target.value })}
                />
              </Grid>
              <Grid item xs={4}>
                <TextField
                  fullWidth
                  type="number"
                  label="Qty Purchased"
                  inputProps={{ min: 0, step: 0.01 }}
                  value={newMat.quantityPurchased}
                  onChange={(e) => setNewMat({ ...newMat, quantityPurchased: e.target.value })}
                />
              </Grid>
              <Grid item xs={4}>
                <TextField
                  fullWidth
                  type="number"
                  label="Unit Cost ($)"
                  inputProps={{ min: 0, step: 0.01 }}
                  value={newMat.unitCost}
                  onChange={(e) => setNewMat({ ...newMat, unitCost: e.target.value })}
                />
              </Grid>
              <Grid item xs={4}>
                <TextField
                  fullWidth
                  type="number"
                  label="Low Stock Alert"
                  inputProps={{ min: 0, step: 0.01 }}
                  value={newMat.minStockThreshold}
                  onChange={(e) => setNewMat({ ...newMat, minStockThreshold: e.target.value })}
                />
              </Grid>
              <Grid item xs={12}>
                <TextField
                  fullWidth
                  label="Storage Location"
                  value={newMat.storageLocation}
                  onChange={(e) => setNewMat({ ...newMat, storageLocation: e.target.value })}
                />
              </Grid>
            </Grid>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button type="submit" variant="contained" disabled={isCreating}>
              Save Material
            </Button>
          </DialogActions>
        </form>
      </Dialog>

      {/* Log Transaction Dialog */}
      <Dialog open={Boolean(txTarget)} onClose={() => setTxTarget(null)} maxWidth="sm" fullWidth>
        <form onSubmit={handleLogTx}>
          <DialogTitle>Update Stock — {txTarget?.name}</DialogTitle>
          <DialogContent dividers>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
              Currently Available: <strong>{txTarget?.quantityAvailable} {txTarget?.unit}</strong>
            </Typography>
            <Grid container spacing={2}>
              <Grid item xs={6}>
                <FormControl fullWidth size="small">
                  <InputLabel>Action</InputLabel>
                  <Select
                    label="Action"
                    value={txForm.type}
                    onChange={(e) => setTxForm({ ...txForm, type: e.target.value })}
                  >
                    <MenuItem value="used">Used on Job</MenuItem>
                    <MenuItem value="surplus_in">Mark Surplus</MenuItem>
                    <MenuItem value="returned">Returned to Store</MenuItem>
                    <MenuItem value="purchase_in">Restock / Add Qty</MenuItem>
                    <MenuItem value="adjusted">Inventory Adjustment</MenuItem>
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={6}>
                <TextField
                  fullWidth
                  required
                  size="small"
                  type="number"
                  label={`Quantity (${txTarget?.unit || ''})`}
                  inputProps={{ step: 0.01 }}
                  value={txForm.quantity}
                  onChange={(e) => setTxForm({ ...txForm, quantity: e.target.value })}
                />
              </Grid>
              <Grid item xs={8}>
                <FormControl fullWidth size="small">
                  <InputLabel>Property (Optional)</InputLabel>
                  <Select
                    label="Property (Optional)"
                    value={txForm.building}
                    onChange={(e) => setTxForm({ ...txForm, building: e.target.value })}
                  >
                    <MenuItem value="">
                      <em>None</em>
                    </MenuItem>
                    {buildings.map((b) => (
                      <MenuItem key={b._id} value={b._id}>
                        {b.name}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={4}>
                <TextField
                  fullWidth
                  size="small"
                  label="Apt / Unit"
                  value={txForm.apartmentNumber}
                  onChange={(e) => setTxForm({ ...txForm, apartmentNumber: e.target.value })}
                />
              </Grid>
              <Grid item xs={12}>
                <FormControl fullWidth size="small">
                  <InputLabel>Work Order (Optional)</InputLabel>
                  <Select
                    label="Work Order (Optional)"
                    value={txForm.workOrder}
                    onChange={(e) => setTxForm({ ...txForm, workOrder: e.target.value })}
                  >
                    <MenuItem value="">
                      <em>None</em>
                    </MenuItem>
                    {workOrders.slice(0, 80).map((wo) => (
                      <MenuItem key={wo._id} value={wo._id}>
                        {wo.title} {wo.apartmentNumber ? `(Apt ${wo.apartmentNumber})` : ''}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={12}>
                <TextField
                  fullWidth
                  multiline
                  rows={2}
                  size="small"
                  label="Notes"
                  value={txForm.notes}
                  onChange={(e) => setTxForm({ ...txForm, notes: e.target.value })}
                />
              </Grid>
            </Grid>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setTxTarget(null)}>Cancel</Button>
            <Button type="submit" variant="contained" disabled={isLoggingTx}>
              Save Update
            </Button>
          </DialogActions>
        </form>
      </Dialog>

      {/* History Dialog */}
      <Dialog open={Boolean(historyTarget)} onClose={() => setHistoryTarget(null)} maxWidth="sm" fullWidth>
        <DialogTitle>History — {historyTarget?.name}</DialogTitle>
        <DialogContent dividers>
          {historyTarget?.transactions?.length > 0 ? (
            <List dense>
              {[...historyTarget.transactions].reverse().map((tx, i) => (
                <ListItem key={i} divider>
                  <ListItemText
                    primary={`${tx.type.replace('_', ' ').toUpperCase()} — ${tx.quantity} ${historyTarget.unit}`}
                    secondary={[
                      formatDate(tx.date),
                      tx.performedBy?.name,
                      tx.building?.name ? `${tx.building.name}${tx.apartmentNumber ? ` #${tx.apartmentNumber}` : ''}` : null,
                      tx.notes,
                    ]
                      .filter(Boolean)
                      .join(' • ')}
                  />
                </ListItem>
              ))}
            </List>
          ) : (
            <Typography variant="body2" color="text.secondary">
              No transactions logged yet.
            </Typography>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setHistoryTarget(null)}>Close</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default MaterialInventoryTab;
