import React, { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import {
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControl,
  Grid,
  IconButton,
  InputLabel,
  Link,
  MenuItem,
  Paper,
  Select,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import {
  Add as AddIcon,
  Delete as DeleteIcon,
  OpenInNew as OpenIcon,
  UploadFile as UploadIcon,
} from '@mui/icons-material';
import { toast } from 'react-toastify';

const SUPPLIER_PRESETS = [
  'Home Depot',
  "Lowe's",
  'Sherwin-Williams',
  'Floor & Decor',
  'Menards',
  'Benjamin Moore',
  'Amazon',
];

const CATEGORIES = [
  { value: 'paint', label: 'Paint & Supplies' },
  { value: 'drywall', label: 'Drywall' },
  { value: 'lumber_trim', label: 'Lumber & Trim / Baseboard' },
  { value: 'flooring', label: 'Flooring' },
  { value: 'plumbing', label: 'Plumbing' },
  { value: 'electrical', label: 'Electrical' },
  { value: 'hardware', label: 'Hardware' },
  { value: 'cleaning', label: 'Cleaning Supplies' },
  { value: 'tools', label: 'Tools' },
  { value: 'other', label: 'Other' },
];

const EMPTY_ITEM = {
  description: '',
  category: 'paint',
  sku: '',
  unit: 'each',
  quantity: 1,
  unitPrice: 0,
  usedQty: 0,
  surplusQty: 0,
  returnedQty: 0,
};

const getApiBaseUrl = () => {
  const defaultUrl = 'https://construction-tracker-webapp.onrender.com/api/v1';
  const envUrl = (process.env.REACT_APP_API_URL || '').trim();
  return (/^https?:\/\//i.test(envUrl) ? envUrl : defaultUrl).replace(/\/+$/, '');
};

const getFullFileUrl = (url) => {
  if (!url) return '#';
  if (/^https?:\/\//i.test(url)) return url;
  return `${getApiBaseUrl().replace(/\/api\/v1$/i, '')}${url.startsWith('/') ? url : `/${url}`}`;
};

const formatCurrency = (v) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(Number(v || 0));

const PurchaseDialog = ({
  open,
  onClose,
  onSubmit,
  isSaving,
  editingPurchase,
  buildings = [],
  workOrders = [],
  currentUserId,
}) => {
  const token = useSelector((state) => state.auth.token);
  const [uploading, setUploading] = useState(false);

  const [form, setForm] = useState({
    purchaseDate: new Date().toISOString().split('T')[0],
    supplierName: 'Home Depot',
    receiptNumber: '',
    paymentMethod: 'company_card',
    building: '',
    apartmentNumber: '',
    workOrder: '',
    taxAmount: 0,
    status: 'recorded',
    notes: '',
    items: [{ ...EMPTY_ITEM }],
    receiptFiles: [],
  });

  useEffect(() => {
    if (!open) return;
    if (editingPurchase) {
      setForm({
        purchaseDate: editingPurchase.purchaseDate
          ? new Date(editingPurchase.purchaseDate).toISOString().split('T')[0]
          : new Date().toISOString().split('T')[0],
        supplierName: editingPurchase.supplierName || '',
        receiptNumber: editingPurchase.receiptNumber || '',
        paymentMethod: editingPurchase.paymentMethod || 'company_card',
        building: editingPurchase.building?._id || editingPurchase.building || '',
        apartmentNumber: editingPurchase.apartmentNumber || '',
        workOrder: editingPurchase.workOrder?._id || editingPurchase.workOrder || '',
        taxAmount: Number(editingPurchase.taxAmount || 0),
        status: editingPurchase.status || 'recorded',
        notes: editingPurchase.notes || '',
        items:
          editingPurchase.items?.length > 0
            ? editingPurchase.items.map((item) => ({
                ...EMPTY_ITEM,
                ...item,
              }))
            : [{ ...EMPTY_ITEM }],
        receiptFiles: editingPurchase.receiptFiles || [],
      });
    } else {
      setForm({
        purchaseDate: new Date().toISOString().split('T')[0],
        supplierName: 'Home Depot',
        receiptNumber: '',
        paymentMethod: 'company_card',
        building: '',
        apartmentNumber: '',
        workOrder: '',
        taxAmount: 0,
        status: 'recorded',
        notes: '',
        items: [{ ...EMPTY_ITEM }],
        receiptFiles: [],
      });
    }
  }, [open, editingPurchase]);

  const subtotal = form.items.reduce(
    (sum, i) => sum + Number(i.quantity || 0) * Number(i.unitPrice || 0),
    0
  );
  const totalAmount = subtotal + Number(form.taxAmount || 0);

  const handleItemChange = (index, field, value) => {
    setForm((prev) => ({
      ...prev,
      items: prev.items.map((item, idx) => (idx === index ? { ...item, [field]: value } : item)),
    }));
  };

  const handleAddItem = () => {
    setForm((prev) => ({ ...prev, items: [...prev.items, { ...EMPTY_ITEM }] }));
  };

  const handleRemoveItem = (index) => {
    setForm((prev) => ({
      ...prev,
      items: prev.items.length > 1 ? prev.items.filter((_, idx) => idx !== index) : prev.items,
    }));
  };

  const handleReceiptUpload = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('receipt', file);
      const res = await fetch(`${getApiBaseUrl()}/uploads/receipt`, {
        method: 'POST',
        credentials: 'include',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: fd,
      });
      const payload = await res.json();
      if (!res.ok) throw new Error(payload?.message || 'Receipt upload failed');
      const uploaded = payload?.data?.receipt;
      if (uploaded) {
        setForm((prev) => ({
          ...prev,
          receiptFiles: [...prev.receiptFiles, uploaded],
        }));
        toast.success('Receipt attached');
      }
    } catch (err) {
      toast.error(err?.message || 'Failed to upload receipt');
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.supplierName.trim()) {
      toast.error('Supplier name is required');
      return;
    }
    const validItems = form.items.filter((i) => i.description && i.description.trim());
    if (validItems.length === 0) {
      toast.error('Add at least one line item with a description');
      return;
    }

    onSubmit({
      ...form,
      purchasedBy: editingPurchase?.purchasedBy?._id || editingPurchase?.purchasedBy || currentUserId,
      supplierName: form.supplierName.trim(),
      building: form.building || null,
      workOrder: form.workOrder || null,
      taxAmount: Number(form.taxAmount || 0),
      items: validItems.map((i) => ({
        ...i,
        quantity: Number(i.quantity || 0),
        unitPrice: Number(i.unitPrice || 0),
        usedQty: Number(i.usedQty || 0),
        surplusQty: Number(i.surplusQty || 0),
        returnedQty: Number(i.returnedQty || 0),
      })),
    });
  };

  const filteredWorkOrders = form.building
    ? workOrders.filter((w) => String(w.building?._id || w.building) === String(form.building))
    : workOrders;

  return (
    <Dialog open={open} onClose={onClose} maxWidth="lg" fullWidth>
      <form onSubmit={handleSubmit}>
        <DialogTitle>
          {editingPurchase
            ? `Edit Purchase ${editingPurchase.purchaseNumber || ''}`
            : 'Register Material Purchase'}
        </DialogTitle>
        <DialogContent dividers>
          <Grid container spacing={2}>
            <Grid item xs={12} sm={4}>
              <TextField
                fullWidth
                required
                label="Supplier"
                value={form.supplierName}
                onChange={(e) => setForm({ ...form, supplierName: e.target.value })}
              />
              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5, mt: 0.75 }}>
                {SUPPLIER_PRESETS.slice(0, 4).map((name) => (
                  <Chip
                    key={name}
                    label={name}
                    size="small"
                    variant={form.supplierName === name ? 'filled' : 'outlined'}
                    color={form.supplierName === name ? 'primary' : 'default'}
                    onClick={() => setForm({ ...form, supplierName: name })}
                  />
                ))}
              </Box>
            </Grid>
            <Grid item xs={6} sm={3}>
              <TextField
                fullWidth
                required
                type="date"
                label="Purchase Date"
                InputLabelProps={{ shrink: true }}
                value={form.purchaseDate}
                onChange={(e) => setForm({ ...form, purchaseDate: e.target.value })}
              />
            </Grid>
            <Grid item xs={6} sm={2.5}>
              <TextField
                fullWidth
                label="Receipt #"
                value={form.receiptNumber}
                onChange={(e) => setForm({ ...form, receiptNumber: e.target.value })}
              />
            </Grid>
            <Grid item xs={12} sm={2.5}>
              <FormControl fullWidth>
                <InputLabel>Payment Method</InputLabel>
                <Select
                  label="Payment Method"
                  value={form.paymentMethod}
                  onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })}
                >
                  <MenuItem value="company_card">Company Card</MenuItem>
                  <MenuItem value="cash">Cash</MenuItem>
                  <MenuItem value="check">Check</MenuItem>
                  <MenuItem value="reimbursement">Reimbursement</MenuItem>
                  <MenuItem value="account_credit">Store Account</MenuItem>
                  <MenuItem value="other">Other</MenuItem>
                </Select>
              </FormControl>
            </Grid>

            {/* Primary link (multi-unit splits managed in Split Costs dialog) */}
            <Grid item xs={12} sm={4}>
              <FormControl fullWidth size="small">
                <InputLabel>Primary Property (Optional)</InputLabel>
                <Select
                  label="Primary Property (Optional)"
                  value={form.building}
                  onChange={(e) => setForm({ ...form, building: e.target.value, workOrder: '' })}
                >
                  <MenuItem value="">
                    <em>General Stock / Split Later</em>
                  </MenuItem>
                  {buildings.map((b) => (
                    <MenuItem key={b._id} value={b._id}>
                      {b.name}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={6} sm={2}>
              <TextField
                fullWidth
                size="small"
                label="Apartment / Unit"
                placeholder="e.g., 407"
                value={form.apartmentNumber}
                onChange={(e) => setForm({ ...form, apartmentNumber: e.target.value })}
              />
            </Grid>
            <Grid item xs={6} sm={3.5}>
              <FormControl fullWidth size="small">
                <InputLabel>Linked Work Order (Optional)</InputLabel>
                <Select
                  label="Linked Work Order (Optional)"
                  value={form.workOrder}
                  onChange={(e) => setForm({ ...form, workOrder: e.target.value })}
                >
                  <MenuItem value="">
                    <em>None</em>
                  </MenuItem>
                  {filteredWorkOrders.slice(0, 80).map((wo) => (
                    <MenuItem key={wo._id} value={wo._id}>
                      {wo.title} {wo.apartmentNumber ? `(Apt ${wo.apartmentNumber})` : ''}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} sm={2.5}>
              <FormControl fullWidth size="small">
                <InputLabel>Status</InputLabel>
                <Select
                  label="Status"
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value })}
                >
                  <MenuItem value="recorded">Recorded</MenuItem>
                  <MenuItem value="verified">Verified</MenuItem>
                  <MenuItem value="reimbursed">Reimbursed</MenuItem>
                  <MenuItem value="partial_return">Partial Return</MenuItem>
                  <MenuItem value="returned">Returned</MenuItem>
                </Select>
              </FormControl>
            </Grid>
          </Grid>

          <Divider sx={{ my: 2 }} />

          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.5 }}>
            <Typography variant="subtitle1" fontWeight={700}>
              Materials & Line Items
            </Typography>
            <Button size="small" startIcon={<AddIcon />} onClick={handleAddItem}>
              Add Line Item
            </Button>
          </Box>

          {form.items.map((item, idx) => {
            const lineTotal = Number(item.quantity || 0) * Number(item.unitPrice || 0);
            const available = Math.max(
              0,
              Number(item.quantity || 0) - Number(item.usedQty || 0) - Number(item.returnedQty || 0)
            );
            return (
              <Paper key={idx} variant="outlined" sx={{ p: 1.5, mb: 1.5 }}>
                <Grid container spacing={1.5} alignItems="center">
                  <Grid item xs={12} sm={3.5}>
                    <TextField
                      fullWidth
                      required
                      size="small"
                      label="Material Description"
                      placeholder="e.g., Baseboard 56 LF, Paint SW 7029"
                      value={item.description}
                      onChange={(e) => handleItemChange(idx, 'description', e.target.value)}
                    />
                  </Grid>
                  <Grid item xs={6} sm={2}>
                    <FormControl fullWidth size="small">
                      <InputLabel>Category</InputLabel>
                      <Select
                        label="Category"
                        value={item.category}
                        onChange={(e) => handleItemChange(idx, 'category', e.target.value)}
                      >
                        {CATEGORIES.map((c) => (
                          <MenuItem key={c.value} value={c.value}>
                            {c.label}
                          </MenuItem>
                        ))}
                      </Select>
                    </FormControl>
                  </Grid>
                  <Grid item xs={6} sm={1.3}>
                    <TextField
                      fullWidth
                      size="small"
                      label="Unit"
                      placeholder="gal, LF"
                      value={item.unit}
                      onChange={(e) => handleItemChange(idx, 'unit', e.target.value)}
                    />
                  </Grid>
                  <Grid item xs={4} sm={1.2}>
                    <TextField
                      fullWidth
                      size="small"
                      type="number"
                      label="Qty"
                      inputProps={{ min: 0.01, step: 0.01 }}
                      value={item.quantity}
                      onChange={(e) => handleItemChange(idx, 'quantity', e.target.value)}
                    />
                  </Grid>
                  <Grid item xs={4} sm={1.5}>
                    <TextField
                      fullWidth
                      size="small"
                      type="number"
                      label="Unit $"
                      inputProps={{ min: 0, step: 0.01 }}
                      value={item.unitPrice}
                      onChange={(e) => handleItemChange(idx, 'unitPrice', e.target.value)}
                    />
                  </Grid>
                  <Grid item xs={4} sm={1.7}>
                    <Typography variant="body2" fontWeight={700} align="right">
                      {formatCurrency(lineTotal)}
                    </Typography>
                  </Grid>
                  <Grid item xs={12} sm={0.8} sx={{ textAlign: 'right' }}>
                    <Tooltip title="Remove item">
                      <span>
                        <IconButton
                          size="small"
                          color="error"
                          onClick={() => handleRemoveItem(idx)}
                          disabled={form.items.length === 1}
                        >
                          <DeleteIcon fontSize="small" />
                        </IconButton>
                      </span>
                    </Tooltip>
                  </Grid>

                  {/* Inventory tracking row */}
                  <Grid item xs={4} sm={2}>
                    <TextField
                      fullWidth
                      size="small"
                      type="number"
                      label="Used Qty"
                      inputProps={{ min: 0, step: 0.01 }}
                      value={item.usedQty}
                      onChange={(e) => handleItemChange(idx, 'usedQty', e.target.value)}
                    />
                  </Grid>
                  <Grid item xs={4} sm={2}>
                    <TextField
                      fullWidth
                      size="small"
                      type="number"
                      label="Surplus Qty"
                      inputProps={{ min: 0, step: 0.01 }}
                      value={item.surplusQty}
                      onChange={(e) => handleItemChange(idx, 'surplusQty', e.target.value)}
                    />
                  </Grid>
                  <Grid item xs={4} sm={2}>
                    <TextField
                      fullWidth
                      size="small"
                      type="number"
                      label="Returned Qty"
                      inputProps={{ min: 0, step: 0.01 }}
                      value={item.returnedQty}
                      onChange={(e) => handleItemChange(idx, 'returnedQty', e.target.value)}
                    />
                  </Grid>
                  <Grid item xs={6} sm={3}>
                    <TextField
                      fullWidth
                      size="small"
                      label="SKU / Code (Optional)"
                      value={item.sku || ''}
                      onChange={(e) => handleItemChange(idx, 'sku', e.target.value)}
                    />
                  </Grid>
                  <Grid item xs={6} sm={3}>
                    <Typography variant="caption" color="text.secondary">
                      Available Stock: <strong>{available} {item.unit}</strong>
                    </Typography>
                  </Grid>
                </Grid>
              </Paper>
            );
          })}

          <Grid container spacing={2} sx={{ mt: 1 }} alignItems="flex-start">
            <Grid item xs={12} md={7}>
              <Button
                variant="outlined"
                component="label"
                startIcon={uploading ? <CircularProgress size={16} /> : <UploadIcon />}
                disabled={uploading}
                sx={{ mb: 1 }}
              >
                {uploading ? 'Uploading receipt...' : 'Attach Receipt Photo / PDF'}
                <input
                  type="file"
                  hidden
                  accept="image/*,.pdf"
                  onChange={handleReceiptUpload}
                />
              </Button>
              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mb: 1.5 }}>
                {form.receiptFiles.map((rf, idx) => (
                  <Chip
                    key={idx}
                    label={rf.filename || `Receipt ${idx + 1}`}
                    onDelete={() =>
                      setForm((prev) => ({
                        ...prev,
                        receiptFiles: prev.receiptFiles.filter((_, i) => i !== idx),
                      }))
                    }
                    icon={<OpenIcon fontSize="small" />}
                    component={Link}
                    href={getFullFileUrl(rf.url)}
                    target="_blank"
                    rel="noopener noreferrer"
                    clickable
                    variant="outlined"
                    color="primary"
                  />
                ))}
              </Box>
              <TextField
                fullWidth
                multiline
                rows={2}
                label="Purchase Notes"
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
              />
            </Grid>
            <Grid item xs={12} md={5}>
              <Paper variant="outlined" sx={{ p: 2 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                  <Typography variant="body2">Items Subtotal:</Typography>
                  <Typography variant="body2">{formatCurrency(subtotal)}</Typography>
                </Box>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                  <Typography variant="body2">Tax ($):</Typography>
                  <TextField
                    size="small"
                    type="number"
                    sx={{ width: 120 }}
                    inputProps={{ min: 0, step: 0.01 }}
                    value={form.taxAmount}
                    onChange={(e) => setForm({ ...form, taxAmount: e.target.value })}
                  />
                </Box>
                <Divider sx={{ my: 1 }} />
                <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Typography variant="h6">Total Purchase:</Typography>
                  <Typography variant="h6" color="primary.main" fontWeight={700}>
                    {formatCurrency(totalAmount)}
                  </Typography>
                </Box>
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>
                  Use "Split Costs" on the purchase row to distribute across multiple apartments or work orders without duplicating costs.
                </Typography>
              </Paper>
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="contained" disabled={isSaving || uploading}>
            {editingPurchase ? 'Save Changes' : 'Register Purchase'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
};

export default PurchaseDialog;
