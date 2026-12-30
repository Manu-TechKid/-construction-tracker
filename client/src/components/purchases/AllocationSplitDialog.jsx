import React, { useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  Grid,
  IconButton,
  InputLabel,
  LinearProgress,
  MenuItem,
  Paper,
  Select,
  TextField,
  Typography,
} from '@mui/material';
import {
  Add as AddIcon,
  Delete as DeleteIcon,
  CallSplit as SplitIcon,
} from '@mui/icons-material';
import { toast } from 'react-toastify';

const formatCurrency = (v) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(Number(v || 0));

const AllocationSplitDialog = ({
  open,
  onClose,
  purchase,
  buildings = [],
  workOrders = [],
  onSave,
  isSaving,
}) => {
  const [rows, setRows] = useState([]);

  useEffect(() => {
    if (!open || !purchase) return;
    if (purchase.allocations?.length > 0) {
      setRows(
        purchase.allocations.map((a) => ({
          building: a.building?._id || a.building || '',
          apartmentNumber: a.apartmentNumber || '',
          workOrder: a.workOrder?._id || a.workOrder || '',
          amount: Number(a.amount || 0),
          description: a.description || '',
        }))
      );
    } else {
      setRows([
        {
          building: purchase.building?._id || purchase.building || '',
          apartmentNumber: purchase.apartmentNumber || '',
          workOrder: purchase.workOrder?._id || purchase.workOrder || '',
          amount: Number(purchase.totalAmount || 0),
          description: '',
        },
      ]);
    }
  }, [open, purchase]);

  const totalAmount = Number(purchase?.totalAmount || 0);
  const allocatedSum = rows.reduce((s, r) => s + Number(r.amount || 0), 0);
  const remaining = Number((totalAmount - allocatedSum).toFixed(2));
  const exceeds = allocatedSum > totalAmount + 0.01;
  const pct = totalAmount > 0 ? Math.min(100, (allocatedSum / totalAmount) * 100) : 0;

  const handleRowChange = (idx, field, value) => {
    setRows((prev) =>
      prev.map((r, i) => (i === idx ? { ...r, [field]: value } : r))
    );
  };

  const handleSplitEqually = () => {
    if (rows.length === 0) return;
    const base = Math.floor((totalAmount / rows.length) * 100) / 100;
    const remainder = Number((totalAmount - base * rows.length).toFixed(2));
    setRows((prev) =>
      prev.map((r, i) => ({
        ...r,
        amount: i === 0 ? Number((base + remainder).toFixed(2)) : base,
      }))
    );
  };

  const handleSave = () => {
    if (exceeds) {
      toast.error('Allocated total exceeds the purchase total.');
      return;
    }
    const invalid = rows.some((r) => !r.building || Number(r.amount) < 0);
    if (invalid) {
      toast.error('Every split row must select a property and have a valid non-negative amount.');
      return;
    }
    onSave(
      rows.map((r) => ({
        ...r,
        amount: Number(r.amount || 0),
        workOrder: r.workOrder || null,
      }))
    );
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        <SplitIcon color="primary" />
        Split Purchase Cost — {purchase?.purchaseNumber}
      </DialogTitle>
      <DialogContent dividers>
        <Alert severity={exceeds ? 'error' : 'info'} sx={{ mb: 2 }}>
          Total Purchase: <strong>{formatCurrency(totalAmount)}</strong> • Allocated:{' '}
          <strong>{formatCurrency(allocatedSum)}</strong> • Unallocated:{' '}
          <strong>{formatCurrency(Math.max(0, remaining))}</strong>
          {exceeds && ' — exceeds purchase total! Costs must not be duplicated.'}
        </Alert>

        <LinearProgress
          variant="determinate"
          value={pct}
          color={exceeds ? 'error' : Math.abs(remaining) < 0.01 ? 'success' : 'primary'}
          sx={{ height: 8, borderRadius: 4, mb: 2 }}
        />

        <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1.5 }}>
          <Button
            size="small"
            startIcon={<AddIcon />}
            onClick={() =>
              setRows((prev) => [
                ...prev,
                { building: '', apartmentNumber: '', workOrder: '', amount: Math.max(0, remaining), description: '' },
              ])
            }
          >
            Add Split Row
          </Button>
          <Button size="small" variant="outlined" onClick={handleSplitEqually}>
            Split Equally ({rows.length})
          </Button>
        </Box>

        {rows.map((row, idx) => {
          const rowWos = row.building
            ? workOrders.filter((w) => String(w.building?._id || w.building) === String(row.building))
            : [];
          return (
            <Paper key={idx} variant="outlined" sx={{ p: 1.5, mb: 1.5 }}>
              <Grid container spacing={1.5} alignItems="center">
                <Grid item xs={12} sm={3.5}>
                  <FormControl fullWidth size="small" required>
                    <InputLabel>Property</InputLabel>
                    <Select
                      label="Property"
                      value={row.building}
                      onChange={(e) => {
                        handleRowChange(idx, 'building', e.target.value);
                        handleRowChange(idx, 'workOrder', '');
                      }}
                    >
                      {buildings.map((b) => (
                        <MenuItem key={b._id} value={b._id}>
                          {b.name}
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                </Grid>
                <Grid item xs={5} sm={2}>
                  <TextField
                    fullWidth
                    size="small"
                    label="Apt / Unit"
                    placeholder="407"
                    value={row.apartmentNumber}
                    onChange={(e) => handleRowChange(idx, 'apartmentNumber', e.target.value)}
                  />
                </Grid>
                <Grid item xs={7} sm={3}>
                  <FormControl fullWidth size="small">
                    <InputLabel>Work Order</InputLabel>
                    <Select
                      label="Work Order"
                      value={row.workOrder}
                      onChange={(e) => handleRowChange(idx, 'workOrder', e.target.value)}
                    >
                      <MenuItem value="">
                        <em>None</em>
                      </MenuItem>
                      {rowWos.slice(0, 60).map((wo) => (
                        <MenuItem key={wo._id} value={wo._id}>
                          {wo.title}
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                </Grid>
                <Grid item xs={9} sm={2.5}>
                  <TextField
                    fullWidth
                    required
                    size="small"
                    type="number"
                    label="Amount ($)"
                    inputProps={{ min: 0, step: 0.01 }}
                    value={row.amount}
                    onChange={(e) => handleRowChange(idx, 'amount', e.target.value)}
                  />
                </Grid>
                <Grid item xs={3} sm={1} sx={{ textAlign: 'right' }}>
                  <IconButton
                    size="small"
                    color="error"
                    onClick={() => setRows((prev) => prev.filter((_, i) => i !== idx))}
                    disabled={rows.length === 1}
                  >
                    <DeleteIcon fontSize="small" />
                  </IconButton>
                </Grid>
                <Grid item xs={12}>
                  <TextField
                    fullWidth
                    size="small"
                    label="Allocation Note (Optional)"
                    placeholder="e.g., 28 LF baseboard + 1 gal paint"
                    value={row.description}
                    onChange={(e) => handleRowChange(idx, 'description', e.target.value)}
                  />
                </Grid>
              </Grid>
            </Paper>
          );
        })}

        <Typography variant="caption" color="text.secondary">
          Any unallocated remainder stays tracked under "Unallocated / General Stock" so company-wide totals always match the exact receipt total.
        </Typography>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" onClick={handleSave} disabled={exceeds || isSaving}>
          Save Cost Split
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default AllocationSplitDialog;
