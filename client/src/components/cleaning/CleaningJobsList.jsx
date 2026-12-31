import React, { useMemo, useState } from 'react';
import {
  Alert,
  Autocomplete,
  Box,
  Button,
  Checkbox,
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
  CheckCircle as CheckCircleIcon,
  Delete as DeleteIcon,
  Edit as EditIcon,
  Flag as FlagIcon,
  Repeat as RepeatIcon,
  Verified as VerifiedIcon,
  Visibility as ViewIcon,
} from '@mui/icons-material';
import {
  useApproveCleaningJobMutation,
  useDeleteCleaningJobMutation,
  useGetCleaningJobsQuery,
  useManageReturnVisitMutation,
  useUpdateCleaningJobMutation,
} from '../../features/cleaning/cleaningJobsApiSlice';
import { useGetUsersQuery } from '../../features/users/usersApiSlice';
import { safeFormatDate } from '../../utils/dateUtils';
import BuildingSelector from '../common/BuildingSelector';
import {
  CLEANING_TYPE_OPTIONS,
  RETURN_REASON_OPTIONS,
  combineWorkerNames,
  extractExternalWorkerName,
  formatRecurrenceLabel,
  getCleaningTypeMeta,
  getReturnReasonLabel,
  getStaticPhotoUrl,
  getSystemWorkerNames,
  money,
} from './cleaningConstants';

const getPerformedByLabel = (job) => combineWorkerNames(job);

const getScheduledByLabel = (job) => {
  if (job.scheduledBy && typeof job.scheduledBy === 'object' && job.scheduledBy.name) return job.scheduledBy.name;
  return job.scheduledByName || job.createdBy?.name || '-';
};

const CleaningJobsList = ({ filters, colorSettings }) => {
  const { data: cleaningJobsData, isLoading, error } = useGetCleaningJobsQuery(filters);
  const [updateCleaningJob, { isLoading: isUpdating }] = useUpdateCleaningJobMutation();
  const [deleteCleaningJob] = useDeleteCleaningJobMutation();
  const [approveCleaningJob] = useApproveCleaningJobMutation();
  const [manageReturnVisit] = useManageReturnVisitMutation();
  const { data: usersData } = useGetUsersQuery();

  const [viewJob, setViewJob] = useState(null);
  const [editJob, setEditJob] = useState(null);
  const [editData, setEditData] = useState({});
  const [rvDialogJob, setRvDialogJob] = useState(null);
  const [rvForm, setRvForm] = useState({ reason: 'touch_up', description: '', assignedTo: '', scheduledDate: '', cost: '' });
  const [actionError, setActionError] = useState('');
  const [actionSuccess, setActionSuccess] = useState('');

  const allUsers = useMemo(() => {
    const list = usersData?.data?.users || usersData?.users || [];
    return Array.isArray(list) ? list : [];
  }, [usersData]);

  const effectiveColors = useMemo(() => ({
    status: {
      pending: '#f59e0b',
      in_progress: '#3b82f6',
      completed: '#22c55e',
      cancelled: '#9ca3af',
      ...(colorSettings?.status || {}),
    },
  }), [colorSettings]);

  if (isLoading) return <Box sx={{ py: 4, textAlign: 'center' }}><CircularProgress /></Box>;
  if (error) return <Alert severity="error">Error loading cleaning records.</Alert>;

  const jobs = cleaningJobsData?.data?.cleaningJobs || [];

  const statusChip = (status) => {
    const map = {
      completed: { label: 'Completed', sx: { bgcolor: effectiveColors.status.completed, color: '#fff' } },
      in_progress: { label: 'In Progress', sx: { bgcolor: effectiveColors.status.in_progress, color: '#fff' } },
      cancelled: { label: 'Cancelled', variant: 'outlined', sx: { borderColor: effectiveColors.status.cancelled, color: effectiveColors.status.cancelled } },
      pending: { label: 'Pending', sx: { bgcolor: effectiveColors.status.pending, color: '#fff' } },
    };
    return map[status] || map.pending;
  };

  const handleOpenEdit = (job) => {
    setEditJob(job);
    setActionError('');

    const mappedWorkers = Array.isArray(job.workers)
      ? job.workers
          .map((w) => {
            if (typeof w === 'object' && w?._id) {
              return allUsers.find((u) => u._id === w._id) || w;
            }
            return allUsers.find((u) => u._id === w) || null;
          })
          .filter(Boolean)
      : [];

    setEditData({
      serviceDate: job?.serviceDate ? String(job.serviceDate).slice(0, 10) : '',
      buildingId: job?.building?._id ? String(job.building._id) : '',
      unit: job.unit || '',
      cleaningType: job.cleaningType || 'general_clean',
      serviceFrequency: job.serviceFrequency || 'one_time',
      roomsCleaned: job.roomsCleaned ?? 0,
      roomDetails: job.roomDetails || '',
      scheduledBy: job?.scheduledBy?._id || (typeof job?.scheduledBy === 'string' ? job.scheduledBy : ''),
      supervisor: job?.supervisor?._id || (typeof job?.supervisor === 'string' ? job.supervisor : ''),
      workers: mappedWorkers,
      worker: extractExternalWorkerName(job),
      status: job.status || 'pending',
      paymentStatus: job.paymentStatus || 'pending',
      dsjCosts: {
        labor: job.dsjCosts?.labor ?? 0,
        materials: job.dsjCosts?.materials ?? 0,
        transport: job.dsjCosts?.transport ?? 0,
        subcontract: job.dsjCosts?.subcontract ?? 0,
        returnVisit: job.dsjCosts?.returnVisit ?? 0,
        other: job.dsjCosts?.other ?? 0,
      },
      clientBilling: {
        billedAmount: job.clientBilling?.billedAmount ?? job.price ?? 0,
        collectedAmount: job.clientBilling?.collectedAmount ?? 0,
      },
      checklist: (job.checklist || []).map(i => ({ ...i })),
      observations: job.observations || '',
      pendingItems: job.pendingItems || '',
      incidents: job.incidents || '',
      supervisorObservations: job.supervisorObservations || '',
      notes: job.notes || '',
    });
  };

  const handleSaveEdit = async () => {
    setActionError('');
    setActionSuccess('');
    try {
      const payload = {
        ...editData,
        scheduledBy: editData.scheduledBy || null,
        supervisor: editData.supervisor || null,
        workers: Array.isArray(editData.workers)
          ? editData.workers.map((w) => (typeof w === 'object' ? w._id : w)).filter(Boolean)
          : [],
        worker: String(editData.worker || '').trim(),
      };
      await updateCleaningJob({ id: editJob._id, ...payload }).unwrap();
      setActionSuccess('Cleaning record updated.');
      setEditJob(null);
    } catch (err) {
      setActionError(err?.data?.message || err?.error || 'Failed to update cleaning record.');
    }
  };

  const handleApprove = async (job) => {
    setActionError('');
    setActionSuccess('');
    try {
      const res = await approveCleaningJob({ id: job._id }).unwrap();
      setActionSuccess(`Service ${job.serviceNumber || ''} validated, approved, and closed.`);
      if (viewJob?._id === job._id) setViewJob(res?.data?.cleaningJob || null);
    } catch (err) {
      setActionError(err?.data?.message || 'Cannot approve while pending items are open.');
    }
  };

  const handleAddReturnVisit = async () => {
    if (!rvDialogJob || !rvForm.description.trim()) return;
    try {
      const res = await manageReturnVisit({
        id: rvDialogJob._id,
        action: 'add',
        ...rvForm,
        cost: Number(rvForm.cost) || 0,
      }).unwrap();
      setActionSuccess('Return visit / touch-up scheduled — apartment flagged in RED.');
      setRvDialogJob(null);
      setRvForm({ reason: 'touch_up', description: '', assignedTo: '', scheduledDate: '', cost: '' });
      if (viewJob?._id === rvDialogJob._id) setViewJob(res?.data?.cleaningJob || null);
    } catch (err) {
      setActionError(err?.data?.message || 'Failed to add return visit.');
    }
  };

  const handleResolveReturnVisit = async (job, rvId) => {
    try {
      const res = await manageReturnVisit({ id: job._id, action: 'resolve', returnVisitId: rvId }).unwrap();
      setActionSuccess('Return visit resolved.');
      if (viewJob?._id === job._id) setViewJob(res?.data?.cleaningJob || null);
    } catch (err) {
      setActionError(err?.data?.message || 'Failed to resolve return visit.');
    }
  };

  return (
    <Box>
      <Typography variant="h6" sx={{ mb: 1.5 }}>
        Cleaning Services ({jobs.length})
      </Typography>
      {actionError && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setActionError('')}>{actionError}</Alert>}
      {actionSuccess && <Alert severity="success" sx={{ mb: 2 }} onClose={() => setActionSuccess('')}>{actionSuccess}</Alert>}

      <TableContainer component={Paper} variant="outlined">
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Service # / Date</TableCell>
              <TableCell>Property / Unit</TableCell>
              <TableCell>Type</TableCell>
              <TableCell>People</TableCell>
              <TableCell align="center">Checklist</TableCell>
              <TableCell align="right">Billed</TableCell>
              <TableCell align="right">DSJ Cost</TableCell>
              <TableCell align="right">Est. Profit</TableCell>
              <TableCell>Status / Alert</TableCell>
              <TableCell align="right">Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {jobs.map((job) => {
              const typeMeta = getCleaningTypeMeta(job.cleaningType);
              const isRed = Boolean(job.hasPendingAlert);
              const doneCount = (job.checklist || []).filter(i => i.completed).length;
              const totalCount = (job.checklist || []).length;
              const pendingRvCount = (job.returnVisits || []).filter(r => r.status !== 'completed').length;
              const profit = job.clientBilling?.estimatedProfit ?? ((job.price || 0) - (job.cost || 0));

              return (
                <TableRow
                  key={job._id}
                  hover
                  sx={{
                    bgcolor: isRed ? 'rgba(211, 47, 47, 0.08)' : undefined,
                    borderLeft: isRed ? '4px solid #d32f2f' : undefined,
                  }}
                >
                  <TableCell sx={{ whiteSpace: 'nowrap' }}>
                    <Typography variant="caption" color={isRed ? 'error.main' : 'text.secondary'} fontWeight={600} display="block">
                      {job.serviceNumber || '-'}
                    </Typography>
                    <Typography variant="body2">{safeFormatDate(job.serviceDate)}</Typography>
                  </TableCell>
                  <TableCell>
                    <Typography variant="body2" fontWeight={500}>{job?.building?.name || '-'}</Typography>
                    <Typography variant="caption" color="text.secondary">
                      {job.unit ? `Unit ${job.unit}` : 'General'}{job.roomsCleaned ? ` • ${job.roomsCleaned} rms` : ''}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    <Stack spacing={0.5} alignItems="flex-start">
                      <Chip size="small" color={typeMeta.color} label={typeMeta.label} />
                      {job.serviceFrequency === 'recurring' && (
                        <Chip size="small" variant="outlined" icon={<RepeatIcon />} label={formatRecurrenceLabel(job.recurrencePattern) || 'Recurring'} sx={{ height: 18, fontSize: 10 }} />
                      )}
                    </Stack>
                  </TableCell>
                  <TableCell>
                    <Typography variant="body2" fontWeight={500}>
                      {getPerformedByLabel(job)}
                    </Typography>
                    {extractExternalWorkerName(job) && (
                      <Chip
                        size="small"
                        variant="outlined"
                        color="info"
                        label={`Ext: ${extractExternalWorkerName(job)}`}
                        sx={{ height: 18, fontSize: 10, my: 0.25 }}
                      />
                    )}
                    <Typography variant="caption" color="text.secondary" display="block">
                      Sched: {getScheduledByLabel(job)}
                    </Typography>
                    {(job.supervisor?.name || job.supervisorName) && (
                      <Typography variant="caption" color="text.secondary" display="block">
                        Sup: {job.supervisor?.name || job.supervisorName}
                      </Typography>
                    )}
                  </TableCell>
                  <TableCell align="center">
                    {totalCount > 0 ? (
                      <Chip size="small" variant="outlined" color={isRed ? 'error' : (doneCount === totalCount ? 'success' : 'default')} label={`${doneCount}/${totalCount}`} />
                    ) : '-'}
                  </TableCell>
                  <TableCell align="right">{money(job.clientBilling?.billedAmount ?? job.price)}</TableCell>
                  <TableCell align="right">{money(job.dsjCosts?.total ?? job.cost)}</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 600, color: profit >= 0 ? 'success.main' : 'error.main' }}>
                    {money(profit)}
                  </TableCell>
                  <TableCell>
                    <Stack spacing={0.5} alignItems="flex-start">
                      <Stack direction="row" spacing={0.5} alignItems="center">
                        <Chip size="small" {...statusChip(job.status)} />
                        {job.finalApproval?.approved && (
                          <Tooltip title={`Approved by ${job.finalApproval.approvedByName || 'Supervisor'}`}>
                            <VerifiedIcon color="success" fontSize="small" />
                          </Tooltip>
                        )}
                      </Stack>
                      {isRed && (
                        <Chip
                          size="small"
                          color="error"
                          icon={<FlagIcon />}
                          label={pendingRvCount > 0 ? `OPEN (${pendingRvCount} return)` : 'OPEN / PENDING'}
                          sx={{ height: 20, fontSize: 10 }}
                        />
                      )}
                    </Stack>
                  </TableCell>
                  <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                    <Tooltip title="Add Touch-Up / Return Visit (RED Alert)">
                      <IconButton size="small" color="error" onClick={() => setRvDialogJob(job)}>
                        <FlagIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                    <Tooltip title="View Full Record">
                      <IconButton size="small" onClick={() => setViewJob(job)}>
                        <ViewIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                    <Tooltip title="Edit Record">
                      <IconButton size="small" color="primary" onClick={() => handleOpenEdit(job)}>
                        <EditIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                    <Tooltip title="Delete">
                      <IconButton
                        size="small"
                        color="error"
                        onClick={async () => {
                          if (!window.confirm('Delete this cleaning record?')) return;
                          try {
                            await deleteCleaningJob(job._id).unwrap();
                            setActionSuccess('Cleaning record deleted.');
                          } catch (err) {
                            setActionError(err?.data?.message || 'Failed to delete.');
                          }
                        }}
                      >
                        <DeleteIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                  </TableCell>
                </TableRow>
              );
            })}
            {jobs.length === 0 && (
              <TableRow><TableCell colSpan={10} align="center" sx={{ py: 3 }}>No cleaning records found.</TableCell></TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>

      {/* Full View Details Dialog */}
      <Dialog open={Boolean(viewJob)} onClose={() => setViewJob(null)} maxWidth="md" fullWidth>
        <DialogTitle>
          <Stack direction="row" justifyContent="space-between" alignItems="center">
            <span>{viewJob?.serviceNumber || 'Cleaning Record'} — {viewJob?.building?.name} {viewJob?.unit ? `/ Unit ${viewJob.unit}` : ''}</span>
            {viewJob?.hasPendingAlert && <Chip color="error" icon={<FlagIcon />} label="RED ALERT: APARTMENT OPEN" />}
          </Stack>
        </DialogTitle>
        {viewJob && (
          <DialogContent dividers>
            <Grid container spacing={2}>
              <Grid item xs={6} sm={3}><Typography variant="caption" color="text.secondary">Date</Typography><Typography>{safeFormatDate(viewJob.serviceDate)}</Typography></Grid>
              <Grid item xs={6} sm={3}><Typography variant="caption" color="text.secondary">Cleaning Type</Typography><Typography>{getCleaningTypeMeta(viewJob.cleaningType).label}</Typography></Grid>
              <Grid item xs={6} sm={3}><Typography variant="caption" color="text.secondary">Rooms</Typography><Typography>{viewJob.roomsCleaned || 0} {viewJob.roomDetails ? `(${viewJob.roomDetails})` : ''}</Typography></Grid>
              <Grid item xs={6} sm={3}><Typography variant="caption" color="text.secondary">Scheduled By</Typography><Typography>{getScheduledByLabel(viewJob)}</Typography></Grid>
              <Grid item xs={6} sm={3}><Typography variant="caption" color="text.secondary">Performed By (System)</Typography><Typography>{getSystemWorkerNames(viewJob).join(', ') || '-'}</Typography></Grid>
              <Grid item xs={6} sm={3}><Typography variant="caption" color="text.secondary">External Worker Name</Typography><Typography>{extractExternalWorkerName(viewJob) || '-'}</Typography></Grid>
              <Grid item xs={6} sm={3}><Typography variant="caption" color="text.secondary">Supervisor</Typography><Typography>{viewJob.supervisor?.name || viewJob.supervisorName || '-'}</Typography></Grid>
              <Grid item xs={6} sm={3}><Typography variant="caption" color="text.secondary">Final Approval</Typography><Typography>{viewJob.finalApproval?.approved ? `Approved by ${viewJob.finalApproval.approvedByName || 'Supervisor'}` : 'Not approved yet'}</Typography></Grid>

              <Grid item xs={12}><Divider /></Grid>
              <Grid item xs={12}>
                <Alert severity={(viewJob.clientBilling?.estimatedProfit || 0) >= 0 ? 'success' : 'error'}>
                  Billed: <strong>{money(viewJob.clientBilling?.billedAmount)}</strong> | Collected: <strong>{money(viewJob.clientBilling?.collectedAmount)}</strong> | Receivable: <strong>{money(viewJob.clientBilling?.pendingReceivable)}</strong> | DSJ Cost: <strong>{money(viewJob.dsjCosts?.total)}</strong> (Labor {money(viewJob.dsjCosts?.labor)}, Mat {money(viewJob.dsjCosts?.materials)}, Trans {money(viewJob.dsjCosts?.transport)}, Sub {money(viewJob.dsjCosts?.subcontract)}, Ret {money(viewJob.dsjCosts?.returnVisit)}) | Est. Profit: <strong>{money(viewJob.clientBilling?.estimatedProfit)}</strong>
                </Alert>
              </Grid>

              {viewJob.checklist?.length > 0 && (
                <Grid item xs={12}>
                  <Typography variant="subtitle2" gutterBottom>Checklist</Typography>
                  <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                    {viewJob.checklist.map((item, idx) => (
                      <Chip key={idx} size="small" label={item.label} color={item.isPending ? 'error' : item.completed ? 'success' : 'default'} variant={item.isPending || item.completed ? 'filled' : 'outlined'} />
                    ))}
                  </Stack>
                </Grid>
              )}

              {viewJob.returnVisits?.length > 0 && (
                <Grid item xs={12}>
                  <Typography variant="subtitle2" color="error.main" gutterBottom>Return Visits / Touch-Up History</Typography>
                  <Stack spacing={1}>
                    {viewJob.returnVisits.map(rv => (
                      <Paper key={rv._id} variant="outlined" sx={{ p: 1.25, bgcolor: rv.status !== 'completed' ? 'rgba(211,47,47,0.08)' : undefined, borderColor: rv.status !== 'completed' ? 'error.main' : 'success.main' }}>
                        <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={1}>
                          <Box>
                            <Chip size="small" color={rv.status === 'completed' ? 'success' : 'error'} label={`${getReturnReasonLabel(rv.reason)} — ${rv.status.toUpperCase()}`} sx={{ mr: 1 }} />
                            <Typography variant="body2" component="span">{rv.description}</Typography>
                            <Typography variant="caption" display="block" color="text.secondary">
                              Assigned: {rv.assignedTo?.name || rv.assignedToName || '-'} • Scheduled: {rv.scheduledDate ? safeFormatDate(rv.scheduledDate) : '-'} • Hrs: {rv.hours || 0} • Cost: {money(rv.cost)}
                            </Typography>
                          </Box>
                          {rv.status !== 'completed' && (
                            <Button size="small" color="success" variant="contained" startIcon={<CheckCircleIcon />} onClick={() => handleResolveReturnVisit(viewJob, rv._id)}>
                              Mark Resolved
                            </Button>
                          )}
                        </Stack>
                      </Paper>
                    ))}
                  </Stack>
                </Grid>
              )}

              {viewJob.photos?.length > 0 && (
                <Grid item xs={12}>
                  <Typography variant="subtitle2" gutterBottom>Photos ({viewJob.photos.length})</Typography>
                  <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                    {viewJob.photos.map((p, idx) => (
                      <Box key={idx} sx={{ textAlign: 'center' }}>
                        <Box component="img" src={getStaticPhotoUrl(p.url)} alt={p.type} sx={{ width: 110, height: 85, objectFit: 'cover', borderRadius: 1, border: '1px solid', borderColor: 'divider' }} />
                        <Typography variant="caption" display="block">{p.type}</Typography>
                      </Box>
                    ))}
                  </Stack>
                </Grid>
              )}

              <Grid item xs={12} md={6}><Typography variant="caption" color="text.secondary">Observations</Typography><Typography variant="body2">{viewJob.observations || 'None'}</Typography></Grid>
              <Grid item xs={12} md={6}><Typography variant="caption" color="error.main">Pending Items</Typography><Typography variant="body2">{viewJob.pendingItems || 'None'}</Typography></Grid>
              <Grid item xs={12} md={6}><Typography variant="caption" color="text.secondary">Incidents</Typography><Typography variant="body2">{viewJob.incidents || 'None'}</Typography></Grid>
              <Grid item xs={12} md={6}><Typography variant="caption" color="text.secondary">Supervisor Observations</Typography><Typography variant="body2">{viewJob.supervisorObservations || 'None'}</Typography></Grid>
            </Grid>
          </DialogContent>
        )}
        <DialogActions>
          <Button onClick={() => setViewJob(null)}>Close</Button>
          <Button color="error" variant="outlined" startIcon={<FlagIcon />} onClick={() => setRvDialogJob(viewJob)}>Add Touch-Up / Return</Button>
          {!viewJob?.finalApproval?.approved && (
            <Button color="success" variant="contained" startIcon={<VerifiedIcon />} disabled={viewJob?.hasPendingAlert} onClick={() => handleApprove(viewJob)}>
              Approve & Close
            </Button>
          )}
        </DialogActions>
      </Dialog>

      {/* Add Return Visit Dialog */}
      <Dialog open={Boolean(rvDialogJob)} onClose={() => setRvDialogJob(null)} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ color: 'error.main' }}>Schedule Touch-Up / Return Visit (Red Alert)</DialogTitle>
        <DialogContent dividers>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <FormControl fullWidth size="small">
              <InputLabel>Reason</InputLabel>
              <Select label="Reason" value={rvForm.reason} onChange={(e) => setRvForm(p => ({ ...p, reason: e.target.value }))}>
                {RETURN_REASON_OPTIONS.map(o => <MenuItem key={o.value} value={o.value}>{o.label}</MenuItem>)}
              </Select>
            </FormControl>
            <TextField fullWidth size="small" label="What needs to be done?" placeholder="e.g. Building manager asked for re-clean after painting" value={rvForm.description} onChange={(e) => setRvForm(p => ({ ...p, description: e.target.value }))} multiline minRows={2} />
            <FormControl fullWidth size="small">
              <InputLabel>Assigned Person</InputLabel>
              <Select label="Assigned Person" value={rvForm.assignedTo} onChange={(e) => setRvForm(p => ({ ...p, assignedTo: e.target.value }))}>
                <MenuItem value="">Select...</MenuItem>
                {allUsers.map(u => <MenuItem key={u._id} value={u._id}>{u.name}</MenuItem>)}
              </Select>
            </FormControl>
            <Grid container spacing={2}>
              <Grid item xs={6}><TextField fullWidth size="small" type="date" label="Scheduled Return Date" InputLabelProps={{ shrink: true }} value={rvForm.scheduledDate} onChange={(e) => setRvForm(p => ({ ...p, scheduledDate: e.target.value }))} /></Grid>
              <Grid item xs={6}><TextField fullWidth size="small" type="number" label="Est. Extra Cost $" value={rvForm.cost} onChange={(e) => setRvForm(p => ({ ...p, cost: e.target.value }))} /></Grid>
            </Grid>
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setRvDialogJob(null)}>Cancel</Button>
          <Button color="error" variant="contained" onClick={handleAddReturnVisit}>Flag RED & Schedule</Button>
        </DialogActions>
      </Dialog>

      {/* Edit Cleaning Record Dialog */}
      <Dialog open={Boolean(editJob)} onClose={() => setEditJob(null)} maxWidth="md" fullWidth>
        <DialogTitle>Edit Cleaning Record {editJob?.serviceNumber || ''}</DialogTitle>
        <DialogContent dividers>
          <Grid container spacing={2} sx={{ pt: 1 }}>
            <Grid item xs={6} sm={4}><TextField fullWidth size="small" type="date" label="Service Date" InputLabelProps={{ shrink: true }} value={editData.serviceDate || ''} onChange={(e) => setEditData(p => ({ ...p, serviceDate: e.target.value }))} /></Grid>
            <Grid item xs={12} sm={4}><BuildingSelector hideChip value={editData.buildingId || ''} onChange={(e) => setEditData(p => ({ ...p, buildingId: e.target.value }))} size="small" /></Grid>
            <Grid item xs={6} sm={4}><TextField fullWidth size="small" label="Unit / Apt" value={editData.unit || ''} onChange={(e) => setEditData(p => ({ ...p, unit: e.target.value }))} /></Grid>
            <Grid item xs={6} sm={3}>
              <FormControl fullWidth size="small"><InputLabel>Cleaning Type</InputLabel>
                <Select label="Cleaning Type" value={editData.cleaningType || 'general_clean'} onChange={(e) => setEditData(p => ({ ...p, cleaningType: e.target.value }))}>
                  {CLEANING_TYPE_OPTIONS.map(o => <MenuItem key={o.value} value={o.value}>{o.label}</MenuItem>)}
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={6} sm={3}>
              <FormControl fullWidth size="small"><InputLabel>Frequency</InputLabel>
                <Select label="Frequency" value={editData.serviceFrequency || 'one_time'} onChange={(e) => setEditData(p => ({ ...p, serviceFrequency: e.target.value }))}>
                  <MenuItem value="one_time">One-Time</MenuItem>
                  <MenuItem value="recurring">Recurring</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={6} sm={3}>
              <FormControl fullWidth size="small"><InputLabel>Status</InputLabel>
                <Select label="Status" value={editData.status || 'pending'} onChange={(e) => setEditData(p => ({ ...p, status: e.target.value }))}>
                  <MenuItem value="pending">Pending</MenuItem>
                  <MenuItem value="in_progress">In Progress</MenuItem>
                  <MenuItem value="completed">Completed</MenuItem>
                  <MenuItem value="cancelled">Cancelled</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={6} sm={3}>
              <TextField fullWidth size="small" type="number" label="Rooms Cleaned" value={editData.roomsCleaned ?? 0} onChange={(e) => setEditData(p => ({ ...p, roomsCleaned: e.target.value }))} />
            </Grid>

            {/* People Section — Editable Scheduler, Supervisor, System Workers & External Worker */}
            <Grid item xs={12}>
              <Divider><Typography variant="caption" color="text.secondary">PEOPLE</Typography></Divider>
            </Grid>
            <Grid item xs={12} sm={6} md={3}>
              <FormControl fullWidth size="small">
                <InputLabel>Scheduled By</InputLabel>
                <Select
                  label="Scheduled By"
                  value={editData.scheduledBy || ''}
                  onChange={(e) => setEditData(p => ({ ...p, scheduledBy: e.target.value }))}
                >
                  <MenuItem value="">None</MenuItem>
                  {allUsers.map(u => <MenuItem key={u._id} value={u._id}>{u.name}</MenuItem>)}
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} sm={6} md={3}>
              <FormControl fullWidth size="small">
                <InputLabel>Supervisor</InputLabel>
                <Select
                  label="Supervisor"
                  value={editData.supervisor || ''}
                  onChange={(e) => setEditData(p => ({ ...p, supervisor: e.target.value }))}
                >
                  <MenuItem value="">None</MenuItem>
                  {allUsers.map(u => <MenuItem key={u._id} value={u._id}>{u.name}</MenuItem>)}
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} sm={6} md={3}>
              <Autocomplete
                multiple
                options={allUsers}
                getOptionLabel={(o) => o?.name || ''}
                isOptionEqualToValue={(o, v) => o._id === v._id}
                value={Array.isArray(editData.workers) ? editData.workers : []}
                onChange={(e, val) => setEditData(p => ({ ...p, workers: val }))}
                renderInput={(params) => <TextField {...params} label="Performed By (Workers)" size="small" />}
              />
            </Grid>
            <Grid item xs={12} sm={6} md={3}>
              <TextField
                fullWidth
                size="small"
                label="External Worker Name (Optional)"
                placeholder="e.g. Xiomara Acevedo"
                helperText="Only if not in the list above"
                value={editData.worker || ''}
                onChange={(e) => setEditData(p => ({ ...p, worker: e.target.value }))}
              />
            </Grid>
            <Grid item xs={12}>
              <Divider><Typography variant="caption" color="text.secondary">FINANCIALS</Typography></Divider>
            </Grid>

            <Grid item xs={6} sm={3}><TextField fullWidth size="small" type="number" label="Billed $" value={editData.clientBilling?.billedAmount ?? 0} onChange={(e) => setEditData(p => ({ ...p, clientBilling: { ...p.clientBilling, billedAmount: e.target.value } }))} /></Grid>
            <Grid item xs={6} sm={3}><TextField fullWidth size="small" type="number" label="Collected $" value={editData.clientBilling?.collectedAmount ?? 0} onChange={(e) => setEditData(p => ({ ...p, clientBilling: { ...p.clientBilling, collectedAmount: e.target.value } }))} /></Grid>
            <Grid item xs={6} sm={3}><TextField fullWidth size="small" type="number" label="Labor $" value={editData.dsjCosts?.labor ?? 0} onChange={(e) => setEditData(p => ({ ...p, dsjCosts: { ...p.dsjCosts, labor: e.target.value } }))} /></Grid>
            <Grid item xs={6} sm={3}><TextField fullWidth size="small" type="number" label="Materials $" value={editData.dsjCosts?.materials ?? 0} onChange={(e) => setEditData(p => ({ ...p, dsjCosts: { ...p.dsjCosts, materials: e.target.value } }))} /></Grid>
            <Grid item xs={6} sm={3}><TextField fullWidth size="small" type="number" label="Transport $" value={editData.dsjCosts?.transport ?? 0} onChange={(e) => setEditData(p => ({ ...p, dsjCosts: { ...p.dsjCosts, transport: e.target.value } }))} /></Grid>
            <Grid item xs={6} sm={3}><TextField fullWidth size="small" type="number" label="Subcontract $" value={editData.dsjCosts?.subcontract ?? 0} onChange={(e) => setEditData(p => ({ ...p, dsjCosts: { ...p.dsjCosts, subcontract: e.target.value } }))} /></Grid>
            <Grid item xs={6} sm={3}><TextField fullWidth size="small" type="number" label="Return Cost $" value={editData.dsjCosts?.returnVisit ?? 0} onChange={(e) => setEditData(p => ({ ...p, dsjCosts: { ...p.dsjCosts, returnVisit: e.target.value } }))} /></Grid>
            <Grid item xs={6} sm={3}><TextField fullWidth size="small" type="number" label="Other Cost $" value={editData.dsjCosts?.other ?? 0} onChange={(e) => setEditData(p => ({ ...p, dsjCosts: { ...p.dsjCosts, other: e.target.value } }))} /></Grid>

            {editData.checklist?.length > 0 && (
              <Grid item xs={12}>
                <Typography variant="caption" fontWeight={600} display="block" mb={0.5}>Checklist (Resolve flagged items before marking Completed)</Typography>
                <Grid container spacing={1}>
                  {editData.checklist.map((item, idx) => (
                    <Grid item xs={6} sm={4} key={idx}>
                      <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ border: '1px solid', borderColor: item.isPending ? 'error.main' : 'divider', borderRadius: 1, px: 0.5, bgcolor: item.isPending ? 'rgba(211,47,47,0.06)' : undefined }}>
                        <Stack direction="row" alignItems="center">
                          <Checkbox size="small" checked={Boolean(item.completed)} onChange={() => { const next = [...editData.checklist]; next[idx] = { ...item, completed: !item.completed, isPending: false }; setEditData(p => ({ ...p, checklist: next })); }} />
                          <Typography variant="caption">{item.label}</Typography>
                        </Stack>
                        <Button size="small" color="error" sx={{ minWidth: 0, fontSize: 10 }} onClick={() => { const next = [...editData.checklist]; next[idx] = { ...item, isPending: !item.isPending, completed: false }; setEditData(p => ({ ...p, checklist: next })); }}>
                          {item.isPending ? 'Clear' : 'Flag'}
                        </Button>
                      </Stack>
                    </Grid>
                  ))}
                </Grid>
              </Grid>
            )}

            <Grid item xs={12} md={6}><TextField fullWidth size="small" label="Pending Items (RED Alert)" multiline minRows={2} value={editData.pendingItems || ''} onChange={(e) => setEditData(p => ({ ...p, pendingItems: e.target.value }))} /></Grid>
            <Grid item xs={12} md={6}><TextField fullWidth size="small" label="Observations" multiline minRows={2} value={editData.observations || ''} onChange={(e) => setEditData(p => ({ ...p, observations: e.target.value }))} /></Grid>
            <Grid item xs={12} md={6}><TextField fullWidth size="small" label="Incidents" multiline minRows={2} value={editData.incidents || ''} onChange={(e) => setEditData(p => ({ ...p, incidents: e.target.value }))} /></Grid>
            <Grid item xs={12} md={6}><TextField fullWidth size="small" label="Supervisor Observations" multiline minRows={2} value={editData.supervisorObservations || ''} onChange={(e) => setEditData(p => ({ ...p, supervisorObservations: e.target.value }))} /></Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setEditJob(null)}>Cancel</Button>
          <Button variant="contained" onClick={handleSaveEdit} disabled={isUpdating}>{isUpdating ? 'Saving...' : 'Save Changes'}</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default CleaningJobsList;
