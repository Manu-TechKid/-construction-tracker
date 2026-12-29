import React, { useMemo, useState } from 'react';
import {
  Alert,
  Autocomplete,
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
  InputAdornment,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Stack,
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
  Delete as DeleteIcon,
  Edit as EditIcon,
  Repeat as RepeatIcon,
  Visibility as ViewIcon,
  WarningAmber as PendingIcon,
} from '@mui/icons-material';
import {
  useDeleteCleaningJobMutation,
  useGetCleaningJobsQuery,
  useGetCleaningJobSubcategoriesQuery,
  useUpdateCleaningJobMutation,
} from '../../features/cleaning/cleaningJobsApiSlice';
import { useGetUsersQuery } from '../../features/users/usersApiSlice';
import { safeFormatDate } from '../../utils/dateUtils';
import BuildingSelector from '../common/BuildingSelector';

const RECURRENCE_OPTIONS = [
  { value: 'daily', label: 'Daily' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'biweekly', label: 'Bi-weekly' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'quarterly', label: 'Quarterly' },
  { value: 'custom', label: 'Custom' },
];

const formatRecurrence = (pattern) => {
  const found = RECURRENCE_OPTIONS.find(r => r.value === pattern);
  return found ? found.label : '';
};

const getPerformedByLabel = (job) => {
  if (Array.isArray(job.workers) && job.workers.length > 0) {
    const names = job.workers
      .map(w => (typeof w === 'object' ? w?.name : ''))
      .filter(Boolean);
    if (names.length > 0) return names.join(', ');
  }
  return job.worker || '-';
};

const getScheduledByLabel = (job) => {
  if (job.scheduledBy && typeof job.scheduledBy === 'object' && job.scheduledBy.name) {
    return job.scheduledBy.name;
  }
  return job.scheduledByName || job.createdBy?.name || '-';
};

const CleaningJobsList = ({ filters, colorSettings }) => {
  const { data: cleaningJobsData, isLoading, error } = useGetCleaningJobsQuery(filters);
  const [updateCleaningJob, { isLoading: isUpdating }] = useUpdateCleaningJobMutation();
  const [deleteCleaningJob] = useDeleteCleaningJobMutation();
  const { data: subcategoriesData } = useGetCleaningJobSubcategoriesQuery();
  const { data: usersData } = useGetUsersQuery();

  const [viewJob, setViewJob] = useState(null);
  const [editMode, setEditMode] = useState(null);
  const [editOpen, setEditOpen] = useState(false);
  const [editData, setEditData] = useState({});
  const [actionError, setActionError] = useState('');
  const [actionSuccess, setActionSuccess] = useState('');

  const allUsers = useMemo(() => {
    const list = usersData?.data?.users || usersData?.users || [];
    return Array.isArray(list) ? list : [];
  }, [usersData]);

  const workerOptions = useMemo(() => {
    const workersOnly = allUsers.filter(u => u.role === 'worker' && u.isActive !== false);
    return workersOnly.length > 0 ? workersOnly : allUsers;
  }, [allUsers]);

  const effectiveColorSettings = useMemo(() => ({
    status: {
      pending: '#f59e0b',
      in_progress: '#3b82f6',
      completed: '#22c55e',
      cancelled: '#9ca3af',
      ...(colorSettings?.status || {}),
    },
    payment: {
      pending: '#f59e0b',
      paid: '#22c55e',
      ...(colorSettings?.payment || {}),
    },
  }), [colorSettings]);

  if (isLoading) return <Box sx={{ py: 4, textAlign: 'center' }}><CircularProgress /></Box>;
  if (error) return <Alert severity="error">Error loading cleaning records.</Alert>;

  const jobs = cleaningJobsData?.data?.cleaningJobs || [];
  const subcategoryOptions = subcategoriesData?.data?.subcategories || [];

  const statusChipProps = (status) => {
    switch (status) {
      case 'completed':
        return { label: 'Completed', variant: 'filled', sx: { bgcolor: effectiveColorSettings.status.completed, color: '#fff' } };
      case 'in_progress':
        return { label: 'In Progress', variant: 'filled', sx: { bgcolor: effectiveColorSettings.status.in_progress, color: '#fff' } };
      case 'cancelled':
        return { label: 'Cancelled', variant: 'outlined', sx: { borderColor: effectiveColorSettings.status.cancelled, color: effectiveColorSettings.status.cancelled } };
      case 'pending':
      default:
        return { label: 'Pending', variant: 'filled', sx: { bgcolor: effectiveColorSettings.status.pending, color: '#fff' } };
    }
  };

  const paymentChipProps = (paymentStatus) => {
    switch (paymentStatus) {
      case 'paid':
        return { label: 'Paid', variant: 'outlined', sx: { borderColor: effectiveColorSettings.payment.paid, color: effectiveColorSettings.payment.paid } };
      case 'pending':
      default:
        return { label: 'Pending', variant: 'outlined', sx: { borderColor: effectiveColorSettings.payment.pending, color: effectiveColorSettings.payment.pending } };
    }
  };

  const handleEdit = (job) => {
    const buildingId = job?.building?._id ? String(job.building._id) : (typeof job.building === 'string' ? job.building : '');
    const scheduledById = job?.scheduledBy?._id ? String(job.scheduledBy._id) : (typeof job.scheduledBy === 'string' ? job.scheduledBy : '');
    const workerObjs = Array.isArray(job.workers)
      ? job.workers
          .map(w => (typeof w === 'object' ? w : allUsers.find(u => u._id === w)))
          .filter(Boolean)
      : [];

    setEditMode(job._id);
    setEditData({
      serviceDate: job?.serviceDate ? String(job.serviceDate).slice(0, 10) : '',
      buildingId,
      unit: job.unit || '',
      subcategory: job.subcategory || '',
      serviceFrequency: job.serviceFrequency || 'one_time',
      recurrencePattern: job.recurrencePattern || 'weekly',
      recurrenceNotes: job.recurrenceNotes || '',
      roomsCleaned: job.roomsCleaned ?? 0,
      roomDetails: job.roomDetails || '',
      billingType: job.billingType || 'contract',
      hoursWorked: job.hoursWorked ?? 0,
      hourlyRate: job.hourlyRate ?? 0,
      scheduledBy: scheduledById,
      workers: workerObjs,
      worker: job.worker || '',
      status: job.status || 'pending',
      paymentStatus: job.paymentStatus || 'pending',
      cost: job.cost ?? 0,
      price: job.price ?? 0,
      observations: job.observations || '',
      pendingItems: job.pendingItems || '',
      notes: job.notes || '',
    });
    setActionError('');
    setEditOpen(true);
  };

  const handleCancel = () => {
    setEditMode(null);
    setEditData({});
    setEditOpen(false);
  };

  const handleSave = async (id) => {
    setActionError('');
    setActionSuccess('');

    const selectedWorkerIds = (editData.workers || []).map(w => (typeof w === 'object' ? w._id : w)).filter(Boolean);
    const selectedWorkerNames = (editData.workers || []).map(w => (typeof w === 'object' ? w.name : '')).filter(Boolean);

    const payload = {
      serviceDate: editData.serviceDate,
      buildingId: editData.buildingId,
      unit: editData.unit,
      subcategory: editData.subcategory,
      serviceFrequency: editData.serviceFrequency,
      recurrencePattern: editData.serviceFrequency === 'recurring' ? editData.recurrencePattern : '',
      recurrenceNotes: editData.serviceFrequency === 'recurring' ? editData.recurrenceNotes : '',
      roomsCleaned: Number(editData.roomsCleaned) || 0,
      roomDetails: editData.roomDetails || '',
      billingType: editData.billingType,
      hoursWorked: editData.billingType === 'hourly' ? (Number(editData.hoursWorked) || 0) : 0,
      hourlyRate: editData.billingType === 'hourly' ? (Number(editData.hourlyRate) || 0) : 0,
      scheduledBy: editData.scheduledBy || undefined,
      workers: selectedWorkerIds,
      worker: selectedWorkerNames.length > 0 ? selectedWorkerNames.join(', ') : (editData.worker || ''),
      status: editData.status,
      paymentStatus: editData.paymentStatus,
      cost: Number(editData.cost) || 0,
      price: Number(editData.price) || 0,
      observations: editData.observations || '',
      pendingItems: editData.pendingItems || '',
      notes: editData.notes || '',
    };

    try {
      await updateCleaningJob({ id, ...payload }).unwrap();
      setActionSuccess('Cleaning record updated.');
      setEditMode(null);
      setEditOpen(false);
    } catch (err) {
      const msg = err?.data?.message || err?.error || 'Failed to update cleaning record.';
      setActionError(msg);
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setEditData(prev => {
      const next = { ...prev, [name]: value };
      if (name === 'hoursWorked' || name === 'hourlyRate') {
        const hrs = Number(name === 'hoursWorked' ? value : prev.hoursWorked) || 0;
        const rate = Number(name === 'hourlyRate' ? value : prev.hourlyRate) || 0;
        if (prev.billingType === 'hourly' && hrs > 0 && rate > 0) {
          next.price = (hrs * rate).toFixed(2);
        }
      }
      return next;
    });
  };

  return (
    <Box>
      <Typography variant="h6" sx={{ mb: 1.5 }}>
        Cleaning Records ({jobs.length})
      </Typography>

      {actionError ? <Alert severity="error" sx={{ mb: 2 }}>{actionError}</Alert> : null}
      {actionSuccess ? <Alert severity="success" sx={{ mb: 2 }}>{actionSuccess}</Alert> : null}

      <TableContainer component={Paper} variant="outlined">
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Date</TableCell>
              <TableCell>Building / Unit</TableCell>
              <TableCell>Type</TableCell>
              <TableCell align="center">Rooms</TableCell>
              <TableCell>Billing</TableCell>
              <TableCell>Scheduled By</TableCell>
              <TableCell>Performed By</TableCell>
              <TableCell>Status</TableCell>
              <TableCell>Payment</TableCell>
              <TableCell>Price</TableCell>
              <TableCell>Notes / Pending</TableCell>
              <TableCell align="right">Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {jobs.map((job) => {
              const hasPending = Boolean(job.pendingItems && job.pendingItems.trim());
              return (
                <TableRow key={job._id} hover>
                  <TableCell sx={{ whiteSpace: 'nowrap' }}>{safeFormatDate(job.serviceDate)}</TableCell>
                  <TableCell>
                    <Typography variant="body2" fontWeight={500}>
                      {job?.building?.name || '-'}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {[job.unit, job.subcategory].filter(Boolean).join(' • ') || '-'}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    {job.serviceFrequency === 'recurring' ? (
                      <Chip
                        size="small"
                        icon={<RepeatIcon />}
                        label={formatRecurrence(job.recurrencePattern) || 'Recurring'}
                        color="info"
                        variant="outlined"
                      />
                    ) : (
                      <Chip size="small" label="One-Time" variant="outlined" />
                    )}
                  </TableCell>
                  <TableCell align="center">
                    <Tooltip title={job.roomDetails || `${job.roomsCleaned || 0} rooms`}>
                      <Typography variant="body2">{job.roomsCleaned || 0}</Typography>
                    </Tooltip>
                  </TableCell>
                  <TableCell>
                    <Chip
                      size="small"
                      label={job.billingType === 'hourly' ? `Hourly${job.hoursWorked ? ` (${job.hoursWorked}h)` : ''}` : 'Contract'}
                      color={job.billingType === 'hourly' ? 'secondary' : 'default'}
                      variant="outlined"
                    />
                  </TableCell>
                  <TableCell>{getScheduledByLabel(job)}</TableCell>
                  <TableCell>{getPerformedByLabel(job)}</TableCell>
                  <TableCell>
                    <Chip size="small" {...statusChipProps(job.status)} />
                  </TableCell>
                  <TableCell>
                    <Chip size="small" {...paymentChipProps(job.paymentStatus || 'pending')} />
                  </TableCell>
                  <TableCell sx={{ whiteSpace: 'nowrap' }}>
                    ${Number(job.price || 0).toFixed(2)}
                  </TableCell>
                  <TableCell sx={{ maxWidth: 200 }}>
                    <Stack spacing={0.5}>
                      {hasPending && (
                        <Tooltip title={job.pendingItems}>
                          <Chip
                            size="small"
                            color="warning"
                            icon={<PendingIcon />}
                            label="Pending Items"
                            sx={{ width: 'fit-content' }}
                          />
                        </Tooltip>
                      )}
                      {job.observations ? (
                        <Tooltip title={job.observations}>
                          <Typography variant="caption" noWrap display="block">
                            {job.observations}
                          </Typography>
                        </Tooltip>
                      ) : !hasPending ? (
                        <Typography variant="caption" color="text.secondary">-</Typography>
                      ) : null}
                    </Stack>
                  </TableCell>
                  <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                    <IconButton color="default" size="small" onClick={() => setViewJob(job)} title="View Details">
                      <ViewIcon fontSize="small" />
                    </IconButton>
                    <IconButton color="primary" size="small" onClick={() => handleEdit(job)} title="Edit">
                      <EditIcon fontSize="small" />
                    </IconButton>
                    <IconButton
                      color="error"
                      size="small"
                      title="Delete"
                      onClick={async () => {
                        setActionError('');
                        setActionSuccess('');
                        if (!window.confirm('Delete this cleaning record?')) return;
                        try {
                          await deleteCleaningJob(job._id).unwrap();
                          setActionSuccess('Cleaning record deleted.');
                        } catch (err) {
                          const msg = err?.data?.message || err?.error || 'Failed to delete cleaning record.';
                          setActionError(msg);
                        }
                      }}
                    >
                      <DeleteIcon fontSize="small" />
                    </IconButton>
                  </TableCell>
                </TableRow>
              );
            })}
            {jobs.length === 0 && (
              <TableRow>
                <TableCell colSpan={12} align="center" sx={{ py: 3 }}>
                  <Typography color="text.secondary">No cleaning records found for the selected filters.</Typography>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>

      {/* View Details Dialog */}
      <Dialog open={Boolean(viewJob)} onClose={() => setViewJob(null)} maxWidth="sm" fullWidth>
        <DialogTitle>Cleaning Record Details</DialogTitle>
        {viewJob && (
          <DialogContent dividers>
            <Grid container spacing={2}>
              <Grid item xs={6}>
                <Typography variant="caption" color="text.secondary">Service Date</Typography>
                <Typography variant="body1">{safeFormatDate(viewJob.serviceDate) || '-'}</Typography>
              </Grid>
              <Grid item xs={6}>
                <Typography variant="caption" color="text.secondary">Building</Typography>
                <Typography variant="body1">{viewJob?.building?.name || '-'}</Typography>
              </Grid>
              <Grid item xs={6}>
                <Typography variant="caption" color="text.secondary">Unit / Apt</Typography>
                <Typography variant="body1">{viewJob.unit || '-'}</Typography>
              </Grid>
              <Grid item xs={6}>
                <Typography variant="caption" color="text.secondary">Service Category</Typography>
                <Typography variant="body1">{viewJob.subcategory || '-'}</Typography>
              </Grid>
              <Grid item xs={6}>
                <Typography variant="caption" color="text.secondary">Service Type</Typography>
                <Typography variant="body1">
                  {viewJob.serviceFrequency === 'recurring'
                    ? `Recurring (${formatRecurrence(viewJob.recurrencePattern) || 'Scheduled'})`
                    : 'One-Time Job'}
                </Typography>
                {viewJob.recurrenceNotes ? (
                  <Typography variant="caption" color="text.secondary">{viewJob.recurrenceNotes}</Typography>
                ) : null}
              </Grid>
              <Grid item xs={6}>
                <Typography variant="caption" color="text.secondary">Rooms Cleaned</Typography>
                <Typography variant="body1">{viewJob.roomsCleaned || 0}</Typography>
                {viewJob.roomDetails ? (
                  <Typography variant="caption" color="text.secondary">{viewJob.roomDetails}</Typography>
                ) : null}
              </Grid>
              <Grid item xs={6}>
                <Typography variant="caption" color="text.secondary">Scheduled By</Typography>
                <Typography variant="body1">{getScheduledByLabel(viewJob)}</Typography>
              </Grid>
              <Grid item xs={6}>
                <Typography variant="caption" color="text.secondary">Performed By</Typography>
                <Typography variant="body1">{getPerformedByLabel(viewJob)}</Typography>
              </Grid>
              <Grid item xs={6}>
                <Typography variant="caption" color="text.secondary">Billing Type</Typography>
                <Typography variant="body1">
                  {viewJob.billingType === 'hourly'
                    ? `Hourly (${viewJob.hoursWorked || 0} hrs × $${Number(viewJob.hourlyRate || 0).toFixed(2)}/hr)`
                    : 'Contract-Based'}
                </Typography>
              </Grid>
              <Grid item xs={6}>
                <Typography variant="caption" color="text.secondary">Cost / Price</Typography>
                <Typography variant="body1">
                  ${Number(viewJob.cost || 0).toFixed(2)} / <strong>${Number(viewJob.price || 0).toFixed(2)}</strong>
                </Typography>
              </Grid>
              <Grid item xs={6}>
                <Typography variant="caption" color="text.secondary" display="block">Job Status</Typography>
                <Chip size="small" {...statusChipProps(viewJob.status)} />
              </Grid>
              <Grid item xs={6}>
                <Typography variant="caption" color="text.secondary" display="block">Payment Status</Typography>
                <Chip size="small" {...paymentChipProps(viewJob.paymentStatus || 'pending')} />
              </Grid>
              <Grid item xs={12}><Divider /></Grid>
              <Grid item xs={12}>
                <Typography variant="caption" color="text.secondary">Observations</Typography>
                <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap' }}>
                  {viewJob.observations || 'None recorded'}
                </Typography>
              </Grid>
              <Grid item xs={12}>
                <Typography variant="caption" color="text.secondary">Pending Items / Follow-ups</Typography>
                <Typography variant="body2" color={viewJob.pendingItems ? 'warning.dark' : 'text.primary'} sx={{ whiteSpace: 'pre-wrap' }}>
                  {viewJob.pendingItems || 'No pending items'}
                </Typography>
              </Grid>
              <Grid item xs={12}>
                <Typography variant="caption" color="text.secondary">Additional Notes</Typography>
                <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap' }}>
                  {viewJob.notes || 'None'}
                </Typography>
              </Grid>
            </Grid>
          </DialogContent>
        )}
        <DialogActions>
          <Button onClick={() => setViewJob(null)}>Close</Button>
          <Button
            variant="contained"
            onClick={() => {
              const target = viewJob;
              setViewJob(null);
              handleEdit(target);
            }}
          >
            Edit Record
          </Button>
        </DialogActions>
      </Dialog>

      {/* Edit Dialog */}
      <Dialog open={editOpen} onClose={handleCancel} maxWidth="md" fullWidth>
        <DialogTitle>Edit Cleaning Record</DialogTitle>
        <DialogContent dividers>
          <Grid container spacing={2} sx={{ pt: 1 }}>
            <Grid item xs={12} sm={6} md={4}>
              <TextField fullWidth size="small" name="serviceDate" label="Service Date" value={editData.serviceDate || ''} onChange={handleChange} type="date" InputLabelProps={{ shrink: true }} />
            </Grid>
            <Grid item xs={12} sm={6} md={4}>
              <BuildingSelector
                value={editData.buildingId || ''}
                onChange={(e) => setEditData(prev => ({ ...prev, buildingId: e.target.value }))}
                size="small"
              />
            </Grid>
            <Grid item xs={12} sm={6} md={4}>
              <TextField fullWidth size="small" name="unit" label="Unit / Apt / Area" value={editData.unit || ''} onChange={handleChange} />
            </Grid>
            <Grid item xs={12} sm={6} md={4}>
              <Autocomplete
                freeSolo
                options={subcategoryOptions}
                value={editData.subcategory || ''}
                onChange={(e, newValue) => setEditData(prev => ({ ...prev, subcategory: newValue || '' }))}
                onInputChange={(e, newInputValue) => setEditData(prev => ({ ...prev, subcategory: newInputValue || '' }))}
                renderInput={(params) => <TextField {...params} fullWidth size="small" label="Service Category" />}
              />
            </Grid>
            <Grid item xs={12} sm={6} md={4}>
              <FormControl fullWidth size="small">
                <InputLabel>Service Type</InputLabel>
                <Select name="serviceFrequency" label="Service Type" value={editData.serviceFrequency || 'one_time'} onChange={handleChange}>
                  <MenuItem value="one_time">One-Time Job</MenuItem>
                  <MenuItem value="recurring">Recurring Service</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            {editData.serviceFrequency === 'recurring' && (
              <>
                <Grid item xs={12} sm={6} md={4}>
                  <FormControl fullWidth size="small">
                    <InputLabel>Recurrence</InputLabel>
                    <Select name="recurrencePattern" label="Recurrence" value={editData.recurrencePattern || 'weekly'} onChange={handleChange}>
                      {RECURRENCE_OPTIONS.map(opt => (
                        <MenuItem key={opt.value} value={opt.value}>{opt.label}</MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                </Grid>
                <Grid item xs={12}>
                  <TextField fullWidth size="small" name="recurrenceNotes" label="Schedule Pattern Notes" value={editData.recurrenceNotes || ''} onChange={handleChange} />
                </Grid>
              </>
            )}
            <Grid item xs={12} sm={4}>
              <TextField fullWidth size="small" name="roomsCleaned" label="Rooms Cleaned" type="number" inputProps={{ min: 0 }} value={editData.roomsCleaned ?? 0} onChange={handleChange} />
            </Grid>
            <Grid item xs={12} sm={8}>
              <TextField fullWidth size="small" name="roomDetails" label="Room / Area Breakdown" value={editData.roomDetails || ''} onChange={handleChange} />
            </Grid>
            <Grid item xs={12} sm={4}>
              <FormControl fullWidth size="small">
                <InputLabel>Scheduled By</InputLabel>
                <Select name="scheduledBy" label="Scheduled By" value={editData.scheduledBy || ''} onChange={handleChange}>
                  <MenuItem value="">Select user...</MenuItem>
                  {allUsers.map(u => (
                    <MenuItem key={u._id} value={u._id}>{u.name} ({u.role})</MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} sm={4}>
              <Autocomplete
                multiple
                options={workerOptions}
                getOptionLabel={(option) => option?.name || ''}
                isOptionEqualToValue={(option, value) => option._id === value._id}
                value={editData.workers || []}
                onChange={(e, newValue) => setEditData(prev => ({ ...prev, workers: newValue }))}
                renderInput={(params) => <TextField {...params} label="Performed By (Workers)" size="small" />}
              />
            </Grid>
            <Grid item xs={12} sm={4}>
              <TextField fullWidth size="small" name="worker" label="Other / External Worker" value={editData.worker || ''} onChange={handleChange} />
            </Grid>
            <Grid item xs={12} sm={4}>
              <FormControl fullWidth size="small">
                <InputLabel>Billing Type</InputLabel>
                <Select name="billingType" label="Billing Type" value={editData.billingType || 'contract'} onChange={handleChange}>
                  <MenuItem value="contract">Contract-Based</MenuItem>
                  <MenuItem value="hourly">Hourly</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            {editData.billingType === 'hourly' && (
              <>
                <Grid item xs={6} sm={4}>
                  <TextField fullWidth size="small" name="hoursWorked" label="Hours Worked" type="number" inputProps={{ min: 0, step: 0.25 }} value={editData.hoursWorked ?? 0} onChange={handleChange} />
                </Grid>
                <Grid item xs={6} sm={4}>
                  <TextField fullWidth size="small" name="hourlyRate" label="Hourly Rate" type="number" inputProps={{ min: 0, step: 0.01 }} InputProps={{ startAdornment: <InputAdornment position="start">$</InputAdornment> }} value={editData.hourlyRate ?? 0} onChange={handleChange} />
                </Grid>
              </>
            )}
            <Grid item xs={6} sm={3}>
              <TextField fullWidth size="small" name="cost" label="Cost" type="number" InputProps={{ startAdornment: <InputAdornment position="start">$</InputAdornment> }} value={editData.cost ?? 0} onChange={handleChange} />
            </Grid>
            <Grid item xs={6} sm={3}>
              <TextField fullWidth size="small" name="price" label="Price" type="number" InputProps={{ startAdornment: <InputAdornment position="start">$</InputAdornment> }} value={editData.price ?? 0} onChange={handleChange} />
            </Grid>
            <Grid item xs={6} sm={3}>
              <FormControl size="small" fullWidth>
                <InputLabel>Status</InputLabel>
                <Select name="status" label="Status" value={editData.status || 'pending'} onChange={handleChange}>
                  <MenuItem value="pending">Pending</MenuItem>
                  <MenuItem value="in_progress">In Progress</MenuItem>
                  <MenuItem value="completed">Completed</MenuItem>
                  <MenuItem value="cancelled">Cancelled</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={6} sm={3}>
              <FormControl size="small" fullWidth>
                <InputLabel>Payment Status</InputLabel>
                <Select name="paymentStatus" label="Payment Status" value={editData.paymentStatus || 'pending'} onChange={handleChange}>
                  <MenuItem value="pending">Pending</MenuItem>
                  <MenuItem value="paid">Paid</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} md={4}>
              <TextField fullWidth size="small" name="observations" label="Observations" value={editData.observations || ''} onChange={handleChange} multiline minRows={3} />
            </Grid>
            <Grid item xs={12} md={4}>
              <TextField fullWidth size="small" name="pendingItems" label="Pending Items / Follow-ups" value={editData.pendingItems || ''} onChange={handleChange} multiline minRows={3} />
            </Grid>
            <Grid item xs={12} md={4}>
              <TextField fullWidth size="small" name="notes" label="Additional Notes" value={editData.notes || ''} onChange={handleChange} multiline minRows={3} />
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={handleCancel}>Cancel</Button>
          <Button onClick={() => handleSave(editMode)} variant="contained" disabled={isUpdating}>
            {isUpdating ? 'Saving...' : 'Save Changes'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default CleaningJobsList;
