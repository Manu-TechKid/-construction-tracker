import React, { useMemo, useState, useEffect } from 'react';
import {
  Alert,
  AlertTitle,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  Grid,
  IconButton,
  Link,
  MenuItem,
  Paper,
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
import { DatePicker, LocalizationProvider } from '@mui/x-date-pickers';
import { AdapterDateFns } from '@mui/x-date-pickers/AdapterDateFns';
import {
  Add as AddIcon,
  CheckCircle as CheckCircleIcon,
  Delete as DeleteIcon,
  Edit as EditIcon,
  NotificationsActive as NotificationsActiveIcon,
  Phone as PhoneIcon,
  Schedule as ScheduleIcon,
  Visibility as ViewIcon,
} from '@mui/icons-material';
import { useSelector } from 'react-redux';
import { toast } from 'react-toastify';
import { selectCurrentUser } from '../../features/auth/authSlice';
import { useGetBuildingsQuery } from '../../features/buildings/buildingsApiSlice';
import { useGetUsersQuery } from '../../features/users/usersApiSlice';
import {
  useCompleteFollowUpMutation,
  useCreateCallMutation,
  useDeleteCallMutation,
  useGetCallsQuery,
  useGetCallStatsQuery,
  useGetDueFollowUpsQuery,
  useSnoozeFollowUpMutation,
  useUpdateCallMutation,
} from '../../features/calls/callsApiSlice';
import { loadFilters, saveFilters } from '../../utils/filterStorage';

const CALLS_FILTERS_KEY = 'ct_filters_calls';

const outcomeOptions = [
  { value: 'no_answer', label: 'No Answer', color: 'default' },
  { value: 'left_message', label: 'Left Message', color: 'info' },
  { value: 'not_interested', label: 'Not Interested', color: 'default' },
  { value: 'interested', label: 'Interested', color: 'success' },
  { value: 'meeting_scheduled', label: 'Meeting Scheduled', color: 'success' },
  { value: 'requested_estimate', label: 'Requested Estimate', color: 'warning' },
  { value: 'existing_client_request', label: 'Client Request', color: 'primary' },
];

const typeOptions = [
  { value: 'phone', label: 'Phone' },
  { value: 'in_person', label: 'In-Person' },
  { value: 'whatsapp', label: 'WhatsApp' },
  { value: 'email', label: 'Email' },
];

const directionOptions = [
  { value: 'outbound', label: 'Outbound' },
  { value: 'inbound', label: 'Inbound' },
];

const reminderLeadOptions = [
  { value: 0, label: 'On the callback date' },
  { value: 1, label: '1 day before callback' },
  { value: 2, label: '2 days before callback (Recommended)' },
  { value: 3, label: '3 days before callback' },
  { value: 5, label: '5 days before callback' },
  { value: 7, label: '1 week before callback' },
];

const followUpTabOptions = [
  { value: '', label: 'All Calls' },
  { value: 'due', label: 'Due Reminders' },
  { value: 'overdue', label: 'Overdue' },
  { value: 'pending', label: 'Pending Follow-Ups' },
  { value: 'completed', label: 'Completed' },
];

const getOutcomeMeta = (value) =>
  outcomeOptions.find((o) => o.value === value) || { label: value || 'Unknown', color: 'default' };

const getTypeLabel = (value) =>
  typeOptions.find((o) => o.value === value)?.label || value || '-';

const formatUtcDate = (dateVal) => {
  if (!dateVal) return '-';
  const d = new Date(dateVal);
  if (Number.isNaN(d.getTime())) return '-';
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
};

const computeLocalReminderPreview = (callbackDate, daysBefore) => {
  if (!callbackDate) return null;
  const d = new Date(callbackDate);
  if (Number.isNaN(d.getTime())) return null;
  const target = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  target.setDate(target.getDate() - Number(daysBefore || 0));
  return target.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
};

const createInitialFormState = (defaultUserId = '') => ({
  isProspect: false,
  building: '',
  prospectCompanyName: '',
  contactName: '',
  contactRole: '',
  contactPhone: '',
  contactEmail: '',
  type: 'phone',
  direction: 'outbound',
  purpose: '',
  outcome: 'no_answer',
  notes: '',
  nextActionDate: null,
  nextActionType: 'phone',
  nextActionNote: '',
  reminderDaysBefore: 2,
  assignedTo: defaultUserId,
});

const formStateFromCall = (call, defaultUserId = '') => ({
  isProspect: !!call.isProspect,
  building: call.isProspect ? '' : (call.building?._id || call.building || ''),
  prospectCompanyName: call.isProspect ? call.prospect?.companyName || '' : '',
  contactName: call.contactName || '',
  contactRole: call.contactRole || '',
  contactPhone: call.contactPhone || '',
  contactEmail: call.contactEmail || '',
  type: call.type || 'phone',
  direction: call.direction || 'outbound',
  purpose: call.purpose || '',
  outcome: call.outcome || 'no_answer',
  notes: call.notes || '',
  nextActionDate: call.nextAction?.date ? new Date(call.nextAction.date) : null,
  nextActionType: call.nextAction?.type || 'phone',
  nextActionNote: call.nextAction?.note || '',
  reminderDaysBefore: call.nextAction?.reminderDaysBefore ?? 2,
  assignedTo: call.nextAction?.assignedTo?._id || call.nextAction?.assignedTo || defaultUserId,
});

const getFollowUpBadge = (call) => {
  const next = call.nextAction;
  if (!next?.date) return null;
  const meta = call.followUpMeta || {};
  const status = meta.status || next.status || 'pending';

  if (status === 'completed') {
    return { label: 'Done', color: 'success', variant: 'outlined' };
  }
  if (meta.urgency === 'overdue') {
    return { label: `Overdue (${Math.abs(meta.daysUntilCallback)}d)`, color: 'error', variant: 'filled' };
  }
  if (meta.urgency === 'due_today') {
    return { label: 'Due Today', color: 'warning', variant: 'filled' };
  }
  if (meta.urgency === 'upcoming') {
    return { label: `Remind Now (${meta.daysUntilCallback}d left)`, color: 'warning', variant: 'outlined' };
  }
  return { label: 'Scheduled', color: 'info', variant: 'outlined' };
};

const Calls = () => {
  const currentUser = useSelector(selectCurrentUser);
  const currentUserId = currentUser?._id || currentUser?.id || '';

  const defaultFilters = {
    startDate: null,
    endDate: null,
    buildingId: '',
    outcome: '',
    type: '',
    direction: '',
    followUpStatus: '',
    search: '',
  };

  const [filters, setFilters] = useState(() => {
    const saved = loadFilters(CALLS_FILTERS_KEY, defaultFilters);
    return {
      ...defaultFilters,
      ...saved,
      startDate: saved.startDate ? new Date(saved.startDate) : null,
      endDate: saved.endDate ? new Date(saved.endDate) : null,
    };
  });
  const [addOpen, setAddOpen] = useState(false);
  const [viewCall, setViewCall] = useState(null);
  const [form, setForm] = useState(() => createInitialFormState(currentUserId));
  const [editingCall, setEditingCall] = useState(null);

  const { data: buildingsData } = useGetBuildingsQuery();
  const { data: usersData } = useGetUsersQuery();
  const buildings = buildingsData?.data?.buildings || [];
  const users = usersData?.data?.users || usersData?.users || [];

  const queryParams = useMemo(() => ({
    startDate: filters.startDate ? filters.startDate.toISOString() : undefined,
    endDate: filters.endDate ? filters.endDate.toISOString() : undefined,
    buildingId: filters.buildingId || undefined,
    outcome: filters.outcome || undefined,
    type: filters.type || undefined,
    direction: filters.direction || undefined,
    followUpStatus: filters.followUpStatus || undefined,
    search: filters.search?.trim() || undefined,
    limit: 100,
  }), [filters]);

  const { data: callsData, refetch, isFetching } = useGetCallsQuery(queryParams);
  const { data: statsData } = useGetCallStatsQuery(queryParams);
  const { data: dueFollowUpsData } = useGetDueFollowUpsQuery();

  const [createCall, { isLoading: isCreating }] = useCreateCallMutation();
  const [updateCall, { isLoading: isUpdating }] = useUpdateCallMutation();
  const [deleteCall] = useDeleteCallMutation();
  const [completeFollowUp] = useCompleteFollowUpMutation();
  const [snoozeFollowUp] = useSnoozeFollowUpMutation();

  useEffect(() => {
    saveFilters(CALLS_FILTERS_KEY, {
      ...filters,
      startDate: filters.startDate ? filters.startDate.toISOString() : null,
      endDate: filters.endDate ? filters.endDate.toISOString() : null,
    });
  }, [filters]);

  const calls = callsData?.data?.callLogs || [];
  const byOutcome = statsData?.data?.byOutcome || [];
  const totals = statsData?.data?.totals || {
    total: 0,
    meetings: 0,
    pendingFollowUps: 0,
    dueFollowUps: 0,
    overdueFollowUps: 0,
  };
  const dueFollowUps = dueFollowUpsData?.data?.followUps || [];

  const reminderPreview = useMemo(
    () => computeLocalReminderPreview(form.nextActionDate, form.reminderDaysBefore),
    [form.nextActionDate, form.reminderDaysBefore]
  );

  const handleOpenAdd = () => {
    setEditingCall(null);
    setForm(createInitialFormState(currentUserId));
    setAddOpen(true);
  };

  const handleCloseAdd = () => {
    setAddOpen(false);
    setEditingCall(null);
    setForm(createInitialFormState(currentUserId));
  };

  const handleResetFilters = () => {
    setFilters({ ...defaultFilters });
  };

  const handleSave = async () => {
    try {
      if (!form.isProspect && !form.building) {
        toast.warning('Select a building or mark as prospect');
        return;
      }
      if (form.isProspect && !form.prospectCompanyName.trim()) {
        toast.warning('Enter the prospect company name');
        return;
      }

      const nextAction = form.nextActionDate
        ? {
            date: form.nextActionDate,
            type: form.nextActionType || 'phone',
            note: form.nextActionNote || '',
            reminderDaysBefore: Number(form.reminderDaysBefore ?? 2),
            assignedTo: form.assignedTo || currentUserId || undefined,
          }
        : null;

      const payload = {
        isProspect: form.isProspect,
        building: form.isProspect ? undefined : form.building,
        prospect: form.isProspect ? { companyName: form.prospectCompanyName.trim() } : undefined,
        contactName: form.contactName || undefined,
        contactRole: form.contactRole || undefined,
        contactPhone: form.contactPhone || undefined,
        contactEmail: form.contactEmail || undefined,
        type: form.type,
        direction: form.direction,
        purpose: form.purpose || undefined,
        outcome: form.outcome,
        notes: form.notes || undefined,
        nextAction,
      };

      if (editingCall) {
        await updateCall({ id: editingCall._id, ...payload }).unwrap();
        toast.success(
          nextAction
            ? `Call updated — reminder set for ${reminderPreview}`
            : 'Call updated'
        );
      } else {
        await createCall(payload).unwrap();
        toast.success(
          nextAction
            ? `Call saved — follow-up reminder set for ${reminderPreview}`
            : 'Call saved'
        );
      }

      handleCloseAdd();
      refetch();
    } catch (err) {
      toast.error(err?.data?.message || err?.message || 'Failed to save call');
    }
  };

  const handleEdit = (call) => {
    setEditingCall(call);
    setForm(formStateFromCall(call, currentUserId));
    setAddOpen(true);
  };

  const handleCompleteFollowUp = async (call) => {
    try {
      await completeFollowUp({ id: call._id }).unwrap();
      toast.success('Follow-up marked as completed');
    } catch (err) {
      toast.error(err?.data?.message || 'Failed to complete follow-up');
    }
  };

  const handleSnoozeFollowUp = async (call, days) => {
    try {
      await snoozeFollowUp({ id: call._id, days }).unwrap();
      toast.success(`Follow-up rescheduled by +${days} day${days > 1 ? 's' : ''}`);
    } catch (err) {
      toast.error(err?.data?.message || 'Failed to reschedule follow-up');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this call log? Any linked follow-up reminder will also be removed.')) return;
    try {
      await deleteCall(id).unwrap();
      toast.success('Call log deleted');
      refetch();
    } catch (err) {
      toast.error(err?.data?.message || err?.message || 'Failed to delete');
    }
  };

  return (
    <LocalizationProvider dateAdapter={AdapterDateFns}>
      <Box sx={{ p: { xs: 1, sm: 2 } }}>
        <Box display="flex" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={1.5} mb={2}>
          <Box>
            <Typography variant="h4">Calls & Follow-Ups</Typography>
            <Typography variant="body2" color="text.secondary">
              Track client & prospect calls with automatic follow-up reminders.
            </Typography>
          </Box>
          <Button variant="contained" startIcon={<AddIcon />} onClick={handleOpenAdd}>
            Add Call
          </Button>
        </Box>

        {/* Active Follow-Up Reminder Banner */}
        {dueFollowUps.length > 0 && (
          <Alert
            severity={dueFollowUps.some(f => f.followUpMeta?.urgency === 'overdue') ? 'error' : 'warning'}
            icon={<NotificationsActiveIcon />}
            sx={{ mb: 2 }}
          >
            <AlertTitle>
              {dueFollowUps.length} Call Follow-Up Reminder{dueFollowUps.length === 1 ? '' : 's'} Require Attention
            </AlertTitle>
            <Stack spacing={1} sx={{ mt: 1 }}>
              {dueFollowUps.slice(0, 5).map((call) => {
                const badge = getFollowUpBadge(call);
                const clientName = call.isProspect
                  ? (call.prospect?.companyName || 'Prospect')
                  : (call.building?.name || 'Building');
                return (
                  <Box
                    key={call._id}
                    sx={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 1,
                      p: 1,
                      borderRadius: 1,
                      bgcolor: 'background.paper',
                    }}
                  >
                    <Box>
                      <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
                        {badge && <Chip size="small" label={badge.label} color={badge.color} variant={badge.variant} />}
                        <Typography variant="subtitle2">
                          {clientName}{call.contactName ? ` — ${call.contactName}` : ''}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          Callback: <strong>{formatUtcDate(call.nextAction?.date)}</strong>
                        </Typography>
                        {call.contactPhone && (
                          <Link href={`tel:${call.contactPhone}`} underline="hover" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.3, fontSize: 13 }}>
                            <PhoneIcon sx={{ fontSize: 14 }} />
                            {call.contactPhone}
                          </Link>
                        )}
                      </Stack>
                      {call.nextAction?.note && (
                        <Typography variant="caption" color="text.secondary" display="block">
                          Note: {call.nextAction.note}
                        </Typography>
                      )}
                    </Box>
                    <Stack direction="row" spacing={0.5}>
                      <Button size="small" variant="outlined" onClick={() => handleSnoozeFollowUp(call, 1)}>
                        +1d
                      </Button>
                      <Button size="small" variant="outlined" onClick={() => handleSnoozeFollowUp(call, 3)}>
                        +3d
                      </Button>
                      <Button
                        size="small"
                        variant="contained"
                        color="success"
                        startIcon={<CheckCircleIcon />}
                        onClick={() => handleCompleteFollowUp(call)}
                      >
                        Done
                      </Button>
                    </Stack>
                  </Box>
                );
              })}
              {dueFollowUps.length > 5 && (
                <Typography variant="caption" color="text.secondary">
                  + {dueFollowUps.length - 5} more — click &quot;Due Reminders&quot; below to view all.
                </Typography>
              )}
            </Stack>
          </Alert>
        )}

        {/* KPI Cards */}
        <Grid container spacing={2} sx={{ mb: 2 }}>
          <Grid item xs={6} sm={3}>
            <Card variant="outlined">
              <CardContent sx={{ py: 1.5 }}>
                <Typography variant="caption" color="text.secondary">Total Calls</Typography>
                <Typography variant="h4">{totals.total || 0}</Typography>
              </CardContent>
            </Card>
          </Grid>
          <Grid item xs={6} sm={3}>
            <Card variant="outlined">
              <CardContent sx={{ py: 1.5 }}>
                <Typography variant="caption" color="text.secondary">Meetings Scheduled</Typography>
                <Typography variant="h4" color="success.main">{totals.meetings || 0}</Typography>
              </CardContent>
            </Card>
          </Grid>
          <Grid item xs={6} sm={3}>
            <Card
              variant="outlined"
              sx={{ cursor: 'pointer' }}
              onClick={() => setFilters((p) => ({ ...p, followUpStatus: p.followUpStatus === 'pending' ? '' : 'pending' }))}
            >
              <CardContent sx={{ py: 1.5 }}>
                <Typography variant="caption" color="text.secondary">Pending Follow-Ups</Typography>
                <Typography variant="h4" color="info.main">{totals.pendingFollowUps || 0}</Typography>
              </CardContent>
            </Card>
          </Grid>
          <Grid item xs={6} sm={3}>
            <Card
              variant="outlined"
              sx={{
                cursor: 'pointer',
                borderColor: totals.overdueFollowUps > 0 ? 'error.main' : totals.dueFollowUps > 0 ? 'warning.main' : undefined,
              }}
              onClick={() => setFilters((p) => ({ ...p, followUpStatus: p.followUpStatus === 'due' ? '' : 'due' }))}
            >
              <CardContent sx={{ py: 1.5 }}>
                <Typography variant="caption" color="text.secondary">Due / Overdue Reminders</Typography>
                <Typography variant="h4" color={totals.overdueFollowUps > 0 ? 'error.main' : totals.dueFollowUps > 0 ? 'warning.main' : 'text.primary'}>
                  {totals.dueFollowUps || 0}
                  {totals.overdueFollowUps > 0 ? (
                    <Typography component="span" variant="body2" color="error.main" sx={{ ml: 1 }}>
                      ({totals.overdueFollowUps} overdue)
                    </Typography>
                  ) : null}
                </Typography>
              </CardContent>
            </Card>
          </Grid>
        </Grid>

        {/* Outcome Breakdown */}
        {byOutcome.length > 0 && (
          <Card variant="outlined" sx={{ mb: 2 }}>
            <CardContent sx={{ py: 1.25 }}>
              <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                <Typography variant="caption" color="text.secondary" sx={{ mr: 0.5 }}>
                  By Outcome:
                </Typography>
                {byOutcome.map((o) => {
                  const meta = getOutcomeMeta(o._id);
                  return (
                    <Chip
                      key={o._id || 'unknown'}
                      size="small"
                      color={meta.color}
                      variant={filters.outcome === o._id ? 'filled' : 'outlined'}
                      label={`${meta.label}: ${o.count}`}
                      onClick={() => setFilters((p) => ({ ...p, outcome: p.outcome === o._id ? '' : o._id }))}
                    />
                  );
                })}
              </Stack>
            </CardContent>
          </Card>
        )}

        {/* Quick Follow-Up Filter Chips */}
        <Stack direction="row" spacing={1} mb={2} flexWrap="wrap" useFlexGap alignItems="center">
          {followUpTabOptions.map((tab) => (
            <Chip
              key={tab.value || 'all'}
              label={tab.label}
              color={filters.followUpStatus === tab.value ? 'primary' : 'default'}
              variant={filters.followUpStatus === tab.value ? 'filled' : 'outlined'}
              onClick={() => setFilters((p) => ({ ...p, followUpStatus: tab.value }))}
            />
          ))}
        </Stack>

        {/* Filters */}
        <Card variant="outlined" sx={{ mb: 2 }}>
          <CardContent>
            <Grid container spacing={2} alignItems="center">
              <Grid item xs={12} sm={3}>
                <DatePicker
                  label="Start Date"
                  value={filters.startDate}
                  onChange={(d) => setFilters((p) => ({ ...p, startDate: d }))}
                  slotProps={{ textField: { fullWidth: true, size: 'small' } }}
                />
              </Grid>
              <Grid item xs={12} sm={3}>
                <DatePicker
                  label="End Date"
                  value={filters.endDate}
                  onChange={(d) => setFilters((p) => ({ ...p, endDate: d }))}
                  slotProps={{ textField: { fullWidth: true, size: 'small' } }}
                />
              </Grid>
              <Grid item xs={12} sm={3}>
                <TextField
                  select
                  fullWidth
                  size="small"
                  label="Building"
                  value={filters.buildingId}
                  onChange={(e) => setFilters((p) => ({ ...p, buildingId: e.target.value }))}
                >
                  <MenuItem value="">All Buildings</MenuItem>
                  {buildings.map((b) => (
                    <MenuItem key={b._id} value={b._id}>{b.name}</MenuItem>
                  ))}
                </TextField>
              </Grid>
              <Grid item xs={12} sm={3}>
                <TextField
                  fullWidth
                  size="small"
                  label="Search client, phone, notes..."
                  value={filters.search}
                  onChange={(e) => setFilters((p) => ({ ...p, search: e.target.value }))}
                />
              </Grid>
              <Grid item xs={6} sm={3}>
                <TextField select fullWidth size="small" label="Outcome" value={filters.outcome} onChange={(e) => setFilters((p) => ({ ...p, outcome: e.target.value }))}>
                  <MenuItem value="">All</MenuItem>
                  {outcomeOptions.map((o) => <MenuItem key={o.value} value={o.value}>{o.label}</MenuItem>)}
                </TextField>
              </Grid>
              <Grid item xs={6} sm={3}>
                <TextField select fullWidth size="small" label="Type" value={filters.type} onChange={(e) => setFilters((p) => ({ ...p, type: e.target.value }))}>
                  <MenuItem value="">All</MenuItem>
                  {typeOptions.map((o) => <MenuItem key={o.value} value={o.value}>{o.label}</MenuItem>)}
                </TextField>
              </Grid>
              <Grid item xs={6} sm={3}>
                <TextField select fullWidth size="small" label="Direction" value={filters.direction} onChange={(e) => setFilters((p) => ({ ...p, direction: e.target.value }))}>
                  <MenuItem value="">All</MenuItem>
                  {directionOptions.map((o) => <MenuItem key={o.value} value={o.value}>{o.label}</MenuItem>)}
                </TextField>
              </Grid>
              <Grid item xs={6} sm={3}>
                <Button variant="text" fullWidth onClick={handleResetFilters}>
                  Reset Filters
                </Button>
              </Grid>
            </Grid>
          </CardContent>
        </Card>

        {/* Calls Table */}
        <Card variant="outlined">
          <TableContainer component={Paper} elevation={0}>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Date</TableCell>
                  <TableCell>Building / Prospect</TableCell>
                  <TableCell>Contact</TableCell>
                  <TableCell>Type</TableCell>
                  <TableCell>Outcome</TableCell>
                  <TableCell>Follow-Up & Reminder</TableCell>
                  <TableCell align="right">Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {calls.map((c) => {
                  const outcomeMeta = getOutcomeMeta(c.outcome);
                  const followUpBadge = getFollowUpBadge(c);
                  const isPendingFollowUp = Boolean(c.nextAction?.date) && c.nextAction?.status !== 'completed';
                  return (
                    <TableRow key={c._id} hover>
                      <TableCell sx={{ whiteSpace: 'nowrap' }}>
                        <Typography variant="body2">{new Date(c.createdAt).toLocaleDateString()}</Typography>
                        <Typography variant="caption" color="text.secondary">
                          {new Date(c.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Stack direction="row" spacing={0.5} alignItems="center">
                          <Typography variant="body2" fontWeight={500}>
                            {c.isProspect ? (c.prospect?.companyName || 'Prospect') : (c.building?.name || 'Building')}
                          </Typography>
                          {c.isProspect && <Chip label="Prospect" size="small" variant="outlined" color="secondary" sx={{ height: 18, fontSize: 10 }} />}
                        </Stack>
                        {c.notes && (
                          <Tooltip title={c.notes}>
                            <Typography variant="caption" color="text.secondary" noWrap display="block" sx={{ maxWidth: 200 }}>
                              {c.notes}
                            </Typography>
                          </Tooltip>
                        )}
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2">{c.contactName || '-'}</Typography>
                        {c.contactPhone && (
                          <Link href={`tel:${c.contactPhone}`} underline="hover" variant="caption">
                            {c.contactPhone}
                          </Link>
                        )}
                      </TableCell>
                      <TableCell>
                        <Stack direction="row" spacing={0.5}>
                          <Chip label={getTypeLabel(c.type)} size="small" />
                          <Chip label={c.direction === 'inbound' ? 'In' : 'Out'} size="small" variant="outlined" />
                        </Stack>
                      </TableCell>
                      <TableCell>
                        <Chip label={outcomeMeta.label} size="small" color={outcomeMeta.color} />
                      </TableCell>
                      <TableCell>
                        {c.nextAction?.date ? (
                          <Stack spacing={0.3}>
                            <Stack direction="row" spacing={0.5} alignItems="center" flexWrap="wrap">
                              <ScheduleIcon sx={{ fontSize: 14, color: 'text.secondary' }} />
                              <Typography variant="body2" fontWeight={500}>
                                {formatUtcDate(c.nextAction.date)}
                              </Typography>
                              {followUpBadge && (
                                <Chip
                                  size="small"
                                  label={followUpBadge.label}
                                  color={followUpBadge.color}
                                  variant={followUpBadge.variant}
                                  sx={{ height: 20, fontSize: 11 }}
                                />
                              )}
                            </Stack>
                            {c.nextAction.reminderDate && c.nextAction.status !== 'completed' && (
                              <Typography variant="caption" color="text.secondary">
                                Reminds: {formatUtcDate(c.nextAction.reminderDate)}
                              </Typography>
                            )}
                          </Stack>
                        ) : (
                          <Typography variant="caption" color="text.secondary">-</Typography>
                        )}
                      </TableCell>
                      <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                        {isPendingFollowUp && (
                          <Tooltip title="Mark follow-up done">
                            <IconButton color="success" size="small" onClick={() => handleCompleteFollowUp(c)}>
                              <CheckCircleIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                        )}
                        <Tooltip title="View details">
                          <IconButton size="small" onClick={() => setViewCall(c)}>
                            <ViewIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="Edit call">
                          <IconButton color="primary" size="small" onClick={() => handleEdit(c)}>
                            <EditIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="Delete call">
                          <IconButton color="error" size="small" onClick={() => handleDelete(c._id)}>
                            <DeleteIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      </TableCell>
                    </TableRow>
                  );
                })}
                {calls.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={7} align="center" sx={{ py: 3 }}>
                      <Typography color="text.secondary">
                        {isFetching ? 'Loading calls...' : 'No calls found'}
                      </Typography>
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </TableContainer>
        </Card>

        {/* View Call Details Dialog */}
        <Dialog open={Boolean(viewCall)} onClose={() => setViewCall(null)} maxWidth="sm" fullWidth>
          <DialogTitle>Call Details</DialogTitle>
          {viewCall && (
            <DialogContent dividers>
              <Grid container spacing={2}>
                <Grid item xs={6}>
                  <Typography variant="caption" color="text.secondary">Logged Date</Typography>
                  <Typography variant="body2">{new Date(viewCall.createdAt).toLocaleString()}</Typography>
                </Grid>
                <Grid item xs={6}>
                  <Typography variant="caption" color="text.secondary">Logged By</Typography>
                  <Typography variant="body2">{viewCall.createdBy?.name || '-'}</Typography>
                </Grid>
                <Grid item xs={6}>
                  <Typography variant="caption" color="text.secondary">Client / Prospect</Typography>
                  <Typography variant="body2" fontWeight={500}>
                    {viewCall.isProspect ? viewCall.prospect?.companyName : viewCall.building?.name}
                  </Typography>
                </Grid>
                <Grid item xs={6}>
                  <Typography variant="caption" color="text.secondary">Contact</Typography>
                  <Typography variant="body2">{viewCall.contactName || '-'}</Typography>
                  {viewCall.contactPhone && <Typography variant="caption">{viewCall.contactPhone}</Typography>}
                </Grid>
                <Grid item xs={6}>
                  <Typography variant="caption" color="text.secondary">Type / Direction</Typography>
                  <Typography variant="body2">{getTypeLabel(viewCall.type)} ({viewCall.direction})</Typography>
                </Grid>
                <Grid item xs={6}>
                  <Typography variant="caption" color="text.secondary" display="block">Outcome</Typography>
                  <Chip size="small" label={getOutcomeMeta(viewCall.outcome).label} color={getOutcomeMeta(viewCall.outcome).color} />
                </Grid>
                <Grid item xs={12}>
                  <Typography variant="caption" color="text.secondary">Call Notes</Typography>
                  <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap' }}>
                    {viewCall.notes || 'No notes recorded'}
                  </Typography>
                </Grid>
                {viewCall.nextAction?.date && (
                  <>
                    <Grid item xs={12}><Divider /></Grid>
                    <Grid item xs={6}>
                      <Typography variant="caption" color="text.secondary">Follow-Up Date</Typography>
                      <Typography variant="body2" fontWeight={600}>
                        {formatUtcDate(viewCall.nextAction.date)}
                      </Typography>
                    </Grid>
                    <Grid item xs={6}>
                      <Typography variant="caption" color="text.secondary">Reminder Triggers On</Typography>
                      <Typography variant="body2">
                        {formatUtcDate(viewCall.nextAction.reminderDate)} ({viewCall.nextAction.reminderDaysBefore ?? 2}d before)
                      </Typography>
                    </Grid>
                    <Grid item xs={12}>
                      <Typography variant="caption" color="text.secondary">Follow-Up Note</Typography>
                      <Typography variant="body2">{viewCall.nextAction.note || '-'}</Typography>
                    </Grid>
                  </>
                )}
              </Grid>
            </DialogContent>
          )}
          <DialogActions>
            <Button onClick={() => setViewCall(null)}>Close</Button>
            {viewCall?.nextAction?.date && viewCall.nextAction.status !== 'completed' && (
              <Button
                color="success"
                variant="outlined"
                onClick={() => {
                  handleCompleteFollowUp(viewCall);
                  setViewCall(null);
                }}
              >
                Mark Follow-Up Done
              </Button>
            )}
            <Button
              variant="contained"
              onClick={() => {
                const target = viewCall;
                setViewCall(null);
                handleEdit(target);
              }}
            >
              Edit Call
            </Button>
          </DialogActions>
        </Dialog>

        {/* Add / Edit Call Dialog */}
        <Dialog open={addOpen} onClose={handleCloseAdd} maxWidth="md" fullWidth>
          <DialogTitle>{editingCall ? 'Edit Call' : 'Log New Call'}</DialogTitle>
          <DialogContent dividers>
            <Stack spacing={2} sx={{ mt: 1 }}>
              <TextField
                select
                size="small"
                label="Who is this for?"
                value={form.isProspect ? 'prospect' : 'building'}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    isProspect: e.target.value === 'prospect',
                    building: '',
                    prospectCompanyName: '',
                  }))
                }
                fullWidth
              >
                <MenuItem value="building">Existing Building / Client</MenuItem>
                <MenuItem value="prospect">Prospect (new)</MenuItem>
              </TextField>

              {!form.isProspect ? (
                <TextField
                  select
                  size="small"
                  label="Building"
                  value={form.building}
                  onChange={(e) => setForm((p) => ({ ...p, building: e.target.value }))}
                  fullWidth
                  required
                >
                  <MenuItem value="">Select building</MenuItem>
                  {buildings.map((b) => <MenuItem key={b._id} value={b._id}>{b.name}</MenuItem>)}
                </TextField>
              ) : (
                <TextField
                  size="small"
                  label="Prospect Company Name"
                  value={form.prospectCompanyName}
                  onChange={(e) => setForm((p) => ({ ...p, prospectCompanyName: e.target.value }))}
                  fullWidth
                  required
                />
              )}

              <Grid container spacing={2}>
                <Grid item xs={12} sm={4}>
                  <TextField size="small" label="Contact Name" value={form.contactName} onChange={(e) => setForm((p) => ({ ...p, contactName: e.target.value }))} fullWidth />
                </Grid>
                <Grid item xs={12} sm={4}>
                  <TextField size="small" label="Phone" value={form.contactPhone} onChange={(e) => setForm((p) => ({ ...p, contactPhone: e.target.value }))} fullWidth />
                </Grid>
                <Grid item xs={12} sm={4}>
                  <TextField size="small" label="Email" value={form.contactEmail} onChange={(e) => setForm((p) => ({ ...p, contactEmail: e.target.value }))} fullWidth />
                </Grid>
              </Grid>

              <Grid container spacing={2}>
                <Grid item xs={12} sm={4}>
                  <TextField select size="small" label="Type" value={form.type} onChange={(e) => setForm((p) => ({ ...p, type: e.target.value }))} fullWidth>
                    {typeOptions.map((o) => <MenuItem key={o.value} value={o.value}>{o.label}</MenuItem>)}
                  </TextField>
                </Grid>
                <Grid item xs={12} sm={4}>
                  <TextField select size="small" label="Direction" value={form.direction} onChange={(e) => setForm((p) => ({ ...p, direction: e.target.value }))} fullWidth>
                    {directionOptions.map((o) => <MenuItem key={o.value} value={o.value}>{o.label}</MenuItem>)}
                  </TextField>
                </Grid>
                <Grid item xs={12} sm={4}>
                  <TextField select size="small" label="Outcome" value={form.outcome} onChange={(e) => setForm((p) => ({ ...p, outcome: e.target.value }))} fullWidth>
                    {outcomeOptions.map((o) => <MenuItem key={o.value} value={o.value}>{o.label}</MenuItem>)}
                  </TextField>
                </Grid>
              </Grid>

              <TextField
                size="small"
                label="Notes"
                placeholder="Summary of the conversation, client requests, etc."
                value={form.notes}
                onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
                fullWidth
                multiline
                minRows={2}
              />

              {/* Follow-Up Reminder Card */}
              <Paper variant="outlined" sx={{ p: 2, bgcolor: 'action.hover' }}>
                <Stack direction="row" spacing={1} alignItems="center" mb={1.5}>
                  <NotificationsActiveIcon color="primary" fontSize="small" />
                  <Typography variant="subtitle2">Follow-Up Reminder (Optional)</Typography>
                </Stack>
                <Grid container spacing={2}>
                  <Grid item xs={12} sm={4}>
                    <DatePicker
                      label="Callback / Follow-up Date"
                      value={form.nextActionDate}
                      onChange={(d) => setForm((p) => ({ ...p, nextActionDate: d }))}
                      slotProps={{
                        textField: {
                          fullWidth: true,
                          size: 'small',
                          helperText: 'e.g. Feb 4 if client asked for a callback',
                        },
                      }}
                    />
                  </Grid>
                  <Grid item xs={12} sm={4}>
                    <TextField
                      select
                      size="small"
                      label="Notify Before Callback"
                      value={form.reminderDaysBefore}
                      onChange={(e) => setForm((p) => ({ ...p, reminderDaysBefore: Number(e.target.value) }))}
                      fullWidth
                      disabled={!form.nextActionDate}
                    >
                      {reminderLeadOptions.map((o) => (
                        <MenuItem key={o.value} value={o.value}>{o.label}</MenuItem>
                      ))}
                    </TextField>
                  </Grid>
                  <Grid item xs={12} sm={4}>
                    <TextField
                      select
                      size="small"
                      label="Action Type"
                      value={form.nextActionType}
                      onChange={(e) => setForm((p) => ({ ...p, nextActionType: e.target.value }))}
                      fullWidth
                      disabled={!form.nextActionDate}
                    >
                      {typeOptions.map((o) => <MenuItem key={o.value} value={o.value}>{o.label}</MenuItem>)}
                    </TextField>
                  </Grid>
                  <Grid item xs={12} sm={6}>
                    <TextField
                      select
                      size="small"
                      label="Assign Reminder To"
                      value={form.assignedTo}
                      onChange={(e) => setForm((p) => ({ ...p, assignedTo: e.target.value }))}
                      fullWidth
                      disabled={!form.nextActionDate}
                    >
                      <MenuItem value="">Me (default)</MenuItem>
                      {users.map((u) => (
                        <MenuItem key={u._id} value={u._id}>{u.name} ({u.role})</MenuItem>
                      ))}
                    </TextField>
                  </Grid>
                  <Grid item xs={12} sm={6}>
                    <TextField
                      size="small"
                      label="Follow-up Note"
                      placeholder="e.g. Confirm quote approval"
                      value={form.nextActionNote}
                      onChange={(e) => setForm((p) => ({ ...p, nextActionNote: e.target.value }))}
                      fullWidth
                      disabled={!form.nextActionDate}
                    />
                  </Grid>
                </Grid>

                {form.nextActionDate && reminderPreview && (
                  <Alert severity="info" sx={{ mt: 1.5 }}>
                    Automatic notification will trigger on <strong>{reminderPreview}</strong> (
                    {Number(form.reminderDaysBefore) === 0
                      ? 'same day as'
                      : `${form.reminderDaysBefore} day${form.reminderDaysBefore === 1 ? '' : 's'} before`}{' '}
                    callback on <strong>{new Date(form.nextActionDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</strong>).
                    {!form.isProspect && ' A building Reminder will also be synced automatically.'}
                  </Alert>
                )}
              </Paper>
            </Stack>
          </DialogContent>
          <DialogActions>
            <Button onClick={handleCloseAdd}>Cancel</Button>
            <Button onClick={handleSave} variant="contained" disabled={isCreating || isUpdating}>
              {isCreating || isUpdating ? 'Saving...' : editingCall ? 'Save Changes' : 'Save Call'}
            </Button>
          </DialogActions>
        </Dialog>
      </Box>
    </LocalizationProvider>
  );
};

export default Calls;
