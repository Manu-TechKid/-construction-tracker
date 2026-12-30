import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Container,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  FormControlLabel,
  Grid,
  IconButton,
  InputAdornment,
  InputLabel,
  List,
  ListItem,
  ListItemButton,
  ListItemText,
  MenuItem,
  Paper,
  Select,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
  Alert,
} from '@mui/material';
import {
  Add as AddIcon,
  Apartment as BuildingIcon,
  Business as CompanyIcon,
  Delete as DeleteIcon,
  Edit as EditIcon,
  Search as SearchIcon,
  Visibility as ViewIcon,
} from '@mui/icons-material';
import { toast } from 'react-toastify';
import {
  useGetManagementCompaniesQuery,
  useGetManagementCompanyQuery,
  useCreateManagementCompanyMutation,
  useUpdateManagementCompanyMutation,
  useDeleteManagementCompanyMutation,
} from '../../features/managementCompanies/managementCompaniesApiSlice';
import { useAuth } from '../../hooks/useAuth';

const EMPTY_FORM = {
  name: '',
  legalName: '',
  address: '',
  city: '',
  state: '',
  zipCode: '',
  phone: '',
  email: '',
  website: '',
  primaryContactName: '',
  primaryContactTitle: '',
  primaryContactPhone: '',
  primaryContactEmail: '',
  paymentTerms: 'net_30',
  notes: '',
  isActive: true,
};

const PAYMENT_TERM_LABELS = {
  net_15: 'Net 15',
  net_30: 'Net 30',
  net_60: 'Net 60',
  net_90: 'Net 90',
};

const ManagementCompanies = () => {
  const navigate = useNavigate();
  const { user, hasPermission } = useAuth();
  const isAdmin = user?.role === 'admin' || user?.role === 'superuser';
  const canManage = isAdmin || user?.role === 'manager' || hasPermission('update:buildings');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingCompany, setEditingCompany] = useState(null);
  const [formValues, setFormValues] = useState(EMPTY_FORM);
  const [selectedViewId, setSelectedViewId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const { data, isLoading, error } = useGetManagementCompaniesQuery({
    search: search.trim() || undefined,
    isActive: statusFilter,
  });

  const { data: viewData, isLoading: isLoadingView } = useGetManagementCompanyQuery(
    selectedViewId,
    { skip: !selectedViewId }
  );

  const [createCompany, { isLoading: isCreating }] = useCreateManagementCompanyMutation();
  const [updateCompany, { isLoading: isUpdating }] = useUpdateManagementCompanyMutation();
  const [deleteCompany, { isLoading: isDeleting }] = useDeleteManagementCompanyMutation();

  const companies = data?.data?.managementCompanies || [];
  const viewedCompany = viewData?.data?.managementCompany || null;

  const totalBuildings = companies.reduce((sum, c) => sum + (c.buildingCount || 0), 0);
  const totalUnits = companies.reduce((sum, c) => sum + (c.apartmentCount || 0), 0);
  const activeCount = companies.filter((c) => c.isActive !== false).length;

  const handleOpenCreate = () => {
    setEditingCompany(null);
    setFormValues(EMPTY_FORM);
    setDialogOpen(true);
  };

  const handleOpenEdit = (company) => {
    setEditingCompany(company);
    setFormValues({
      name: company.name || '',
      legalName: company.legalName || '',
      address: company.address || '',
      city: company.city || '',
      state: company.state || '',
      zipCode: company.zipCode || '',
      phone: company.phone || '',
      email: company.email || '',
      website: company.website || '',
      primaryContactName: company.primaryContactName || '',
      primaryContactTitle: company.primaryContactTitle || '',
      primaryContactPhone: company.primaryContactPhone || '',
      primaryContactEmail: company.primaryContactEmail || '',
      paymentTerms: company.paymentTerms || 'net_30',
      notes: company.notes || '',
      isActive: company.isActive !== false,
    });
    setDialogOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!formValues.name.trim()) {
      toast.error('Company name is required');
      return;
    }

    try {
      if (editingCompany) {
        await updateCompany({ id: editingCompany._id, ...formValues }).unwrap();
        toast.success('Management company updated');
      } else {
        await createCompany(formValues).unwrap();
        toast.success('Management company created');
      }
      setDialogOpen(false);
    } catch (err) {
      toast.error(err?.data?.message || 'Failed to save management company');
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    try {
      await deleteCompany({
        id: deleteTarget._id,
        force: (deleteTarget.buildingCount || 0) > 0,
      }).unwrap();
      toast.success(`"${deleteTarget.name}" removed`);
      setDeleteTarget(null);
    } catch (err) {
      toast.error(err?.data?.message || 'Failed to delete management company');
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
          <CompanyIcon color="primary" sx={{ fontSize: 36 }} />
          <Box>
            <Typography variant="h4" fontWeight={700}>
              Management Companies
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Organize properties under parent clients (e.g., Bozzuto, Greystar, Rose Valley)
            </Typography>
          </Box>
        </Box>
        {canManage && (
          <Button variant="contained" startIcon={<AddIcon />} onClick={handleOpenCreate}>
            Add Management Company
          </Button>
        )}
      </Box>

      {/* Summary KPIs */}
      <Grid container spacing={2} sx={{ mb: 3 }}>
        <Grid item xs={6} sm={3}>
          <Card variant="outlined">
            <CardContent>
              <Typography variant="caption" color="text.secondary">
                Total Companies
              </Typography>
              <Typography variant="h5" fontWeight={700}>
                {companies.length}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={6} sm={3}>
          <Card variant="outlined">
            <CardContent>
              <Typography variant="caption" color="text.secondary">
                Active Companies
              </Typography>
              <Typography variant="h5" fontWeight={700} color="success.main">
                {activeCount}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={6} sm={3}>
          <Card variant="outlined">
            <CardContent>
              <Typography variant="caption" color="text.secondary">
                Linked Properties
              </Typography>
              <Typography variant="h5" fontWeight={700} color="primary.main">
                {totalBuildings}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={6} sm={3}>
          <Card variant="outlined">
            <CardContent>
              <Typography variant="caption" color="text.secondary">
                Total Units Covered
              </Typography>
              <Typography variant="h5" fontWeight={700}>
                {totalUnits}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Filters */}
      <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
        <Grid container spacing={2} alignItems="center">
          <Grid item xs={12} md={6}>
            <TextField
              fullWidth
              size="small"
              placeholder="Search by company, contact, city, or email..."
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
          <Grid item xs={12} sm={6} md={3}>
            <FormControl fullWidth size="small">
              <InputLabel>Status</InputLabel>
              <Select
                label="Status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <MenuItem value="all">All Statuses</MenuItem>
                <MenuItem value="true">Active Only</MenuItem>
                <MenuItem value="false">Inactive Only</MenuItem>
              </Select>
            </FormControl>
          </Grid>
        </Grid>
      </Paper>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error?.data?.message || 'Failed to load management companies'}
        </Alert>
      )}

      {/* Table */}
      <TableContainer component={Paper} variant="outlined">
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Company Name</TableCell>
              <TableCell>Primary Contact</TableCell>
              <TableCell>Location</TableCell>
              <TableCell align="center">Properties</TableCell>
              <TableCell align="center">Units</TableCell>
              <TableCell>Payment Terms</TableCell>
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
            ) : companies.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} align="center" sx={{ py: 5 }}>
                  <Typography color="text.secondary">
                    No management companies found yet. Add companies like Bozzuto, Greystar, or Rose Valley to organize your properties.
                  </Typography>
                </TableCell>
              </TableRow>
            ) : (
              companies.map((company) => (
                <TableRow key={company._id} hover>
                  <TableCell>
                    <Typography fontWeight={600}>{company.name}</Typography>
                    {company.legalName && (
                      <Typography variant="caption" color="text.secondary">
                        {company.legalName}
                      </Typography>
                    )}
                  </TableCell>
                  <TableCell>
                    <Typography variant="body2">
                      {company.primaryContactName || '—'}
                    </Typography>
                    {(company.primaryContactPhone || company.phone) && (
                      <Typography variant="caption" color="text.secondary" display="block">
                        {company.primaryContactPhone || company.phone}
                      </Typography>
                    )}
                  </TableCell>
                  <TableCell>
                    {[company.city, company.state].filter(Boolean).join(', ') || '—'}
                  </TableCell>
                  <TableCell align="center">
                    <Chip
                      icon={<BuildingIcon fontSize="small" />}
                      label={company.buildingCount || 0}
                      size="small"
                      variant="outlined"
                      color={company.buildingCount > 0 ? 'primary' : 'default'}
                    />
                  </TableCell>
                  <TableCell align="center">{company.apartmentCount || 0}</TableCell>
                  <TableCell>
                    {PAYMENT_TERM_LABELS[company.paymentTerms] || 'Net 30'}
                  </TableCell>
                  <TableCell>
                    <Chip
                      label={company.isActive !== false ? 'Active' : 'Inactive'}
                      color={company.isActive !== false ? 'success' : 'default'}
                      size="small"
                    />
                  </TableCell>
                  <TableCell align="right">
                    <Tooltip title="View Linked Properties">
                      <IconButton size="small" onClick={() => setSelectedViewId(company._id)}>
                        <ViewIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                    {canManage && (
                      <Tooltip title="Edit Company">
                        <IconButton size="small" color="primary" onClick={() => handleOpenEdit(company)}>
                          <EditIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    )}
                    {isAdmin && (
                      <Tooltip title="Delete Company">
                        <IconButton size="small" color="error" onClick={() => setDeleteTarget(company)}>
                          <DeleteIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    )}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </TableContainer>

      {/* Create / Edit Dialog */}
      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} maxWidth="md" fullWidth>
        <form onSubmit={handleSave}>
          <DialogTitle>
            {editingCompany ? `Edit ${editingCompany.name}` : 'Add Management Company'}
          </DialogTitle>
          <DialogContent dividers>
            <Grid container spacing={2}>
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  required
                  label="Company Name"
                  placeholder="e.g., Bozzuto, Greystar"
                  value={formValues.name}
                  onChange={(e) => setFormValues({ ...formValues, name: e.target.value })}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  label="Legal Name"
                  value={formValues.legalName}
                  onChange={(e) => setFormValues({ ...formValues, legalName: e.target.value })}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  label="Company Phone"
                  value={formValues.phone}
                  onChange={(e) => setFormValues({ ...formValues, phone: e.target.value })}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  type="email"
                  label="Company Email"
                  value={formValues.email}
                  onChange={(e) => setFormValues({ ...formValues, email: e.target.value })}
                />
              </Grid>
              <Grid item xs={12}>
                <TextField
                  fullWidth
                  label="Address"
                  value={formValues.address}
                  onChange={(e) => setFormValues({ ...formValues, address: e.target.value })}
                />
              </Grid>
              <Grid item xs={12} sm={4}>
                <TextField
                  fullWidth
                  label="City"
                  value={formValues.city}
                  onChange={(e) => setFormValues({ ...formValues, city: e.target.value })}
                />
              </Grid>
              <Grid item xs={6} sm={4}>
                <TextField
                  fullWidth
                  label="State"
                  value={formValues.state}
                  onChange={(e) => setFormValues({ ...formValues, state: e.target.value })}
                />
              </Grid>
              <Grid item xs={6} sm={4}>
                <TextField
                  fullWidth
                  label="ZIP Code"
                  value={formValues.zipCode}
                  onChange={(e) => setFormValues({ ...formValues, zipCode: e.target.value })}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  label="Primary Contact Name"
                  value={formValues.primaryContactName}
                  onChange={(e) =>
                    setFormValues({ ...formValues, primaryContactName: e.target.value })
                  }
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  label="Primary Contact Title"
                  value={formValues.primaryContactTitle}
                  onChange={(e) =>
                    setFormValues({ ...formValues, primaryContactTitle: e.target.value })
                  }
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  label="Primary Contact Phone"
                  value={formValues.primaryContactPhone}
                  onChange={(e) =>
                    setFormValues({ ...formValues, primaryContactPhone: e.target.value })
                  }
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  type="email"
                  label="Primary Contact Email"
                  value={formValues.primaryContactEmail}
                  onChange={(e) =>
                    setFormValues({ ...formValues, primaryContactEmail: e.target.value })
                  }
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <FormControl fullWidth>
                  <InputLabel>Default Payment Terms</InputLabel>
                  <Select
                    label="Default Payment Terms"
                    value={formValues.paymentTerms}
                    onChange={(e) =>
                      setFormValues({ ...formValues, paymentTerms: e.target.value })
                    }
                  >
                    <MenuItem value="net_15">Net 15</MenuItem>
                    <MenuItem value="net_30">Net 30</MenuItem>
                    <MenuItem value="net_60">Net 60</MenuItem>
                    <MenuItem value="net_90">Net 90</MenuItem>
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  label="Website"
                  value={formValues.website}
                  onChange={(e) => setFormValues({ ...formValues, website: e.target.value })}
                />
              </Grid>
              <Grid item xs={12}>
                <TextField
                  fullWidth
                  multiline
                  rows={2}
                  label="Notes"
                  value={formValues.notes}
                  onChange={(e) => setFormValues({ ...formValues, notes: e.target.value })}
                />
              </Grid>
              <Grid item xs={12}>
                <FormControlLabel
                  control={
                    <Switch
                      checked={formValues.isActive}
                      onChange={(e) =>
                        setFormValues({ ...formValues, isActive: e.target.checked })
                      }
                    />
                  }
                  label="Active Management Company"
                />
              </Grid>
            </Grid>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button type="submit" variant="contained" disabled={isCreating || isUpdating}>
              {editingCompany ? 'Save Changes' : 'Create Company'}
            </Button>
          </DialogActions>
        </form>
      </Dialog>

      {/* View Linked Properties Dialog */}
      <Dialog
        open={Boolean(selectedViewId)}
        onClose={() => setSelectedViewId(null)}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle>
          {viewedCompany?.name || 'Management Company Details'}
        </DialogTitle>
        <DialogContent dividers>
          {isLoadingView ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', p: 3 }}>
              <CircularProgress />
            </Box>
          ) : viewedCompany ? (
            <>
              <Typography variant="body2" color="text.secondary" gutterBottom>
                {[viewedCompany.address, viewedCompany.city, viewedCompany.state, viewedCompany.zipCode]
                  .filter(Boolean)
                  .join(', ') || 'No address on file'}
              </Typography>
              {viewedCompany.primaryContactName && (
                <Typography variant="body2" sx={{ mb: 2 }}>
                  <strong>Contact:</strong> {viewedCompany.primaryContactName}
                  {viewedCompany.primaryContactTitle ? ` (${viewedCompany.primaryContactTitle})` : ''}
                  {viewedCompany.primaryContactPhone ? ` • ${viewedCompany.primaryContactPhone}` : ''}
                </Typography>
              )}
              <Typography variant="subtitle2" sx={{ mt: 2, mb: 1 }}>
                Linked Properties ({viewedCompany.buildings?.length || 0})
              </Typography>
              {viewedCompany.buildings?.length > 0 ? (
                <List dense disablePadding>
                  {viewedCompany.buildings.map((b) => (
                    <ListItem key={b._id} disablePadding divider>
                      <ListItemButton
                        onClick={() => {
                          setSelectedViewId(null);
                          navigate(`/buildings/${b._id}`);
                        }}
                      >
                        <ListItemText
                          primary={b.name}
                          secondary={`${b.address}${b.city ? `, ${b.city}` : ''} • ${b.apartmentCount} units • ${b.commonAreaCount} common areas`}
                        />
                      </ListItemButton>
                    </ListItem>
                  ))}
                </List>
              ) : (
                <Typography variant="body2" color="text.secondary">
                  No buildings are assigned to this company yet. Assign it from any Building Edit page.
                </Typography>
              )}
            </>
          ) : null}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setSelectedViewId(null)}>Close</Button>
        </DialogActions>
      </Dialog>

      {/* Delete Confirmation */}
      <Dialog open={Boolean(deleteTarget)} onClose={() => setDeleteTarget(null)} maxWidth="xs" fullWidth>
        <DialogTitle>Remove Management Company?</DialogTitle>
        <DialogContent>
          <Typography variant="body2">
            Are you sure you want to remove <strong>{deleteTarget?.name}</strong>?
          </Typography>
          {(deleteTarget?.buildingCount || 0) > 0 && (
            <Alert severity="warning" sx={{ mt: 2 }}>
              {deleteTarget.buildingCount} linked property/building record(s) will be unlinked from this company (not deleted).
            </Alert>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteTarget(null)}>Cancel</Button>
          <Button
            color="error"
            variant="contained"
            onClick={handleDeleteConfirm}
            disabled={isDeleting}
          >
            {isDeleting ? 'Removing...' : 'Remove'}
          </Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
};

export default ManagementCompanies;
