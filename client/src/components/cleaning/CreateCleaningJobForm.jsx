import React, { useEffect, useMemo, useState } from 'react';
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Alert,
  Autocomplete,
  Box,
  Button,
  Checkbox,
  Chip,
  FormControl,
  Grid,
  IconButton,
  InputAdornment,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import {
  Add as AddIcon,
  Delete as DeleteIcon,
  ExpandMore as ExpandMoreIcon,
  Flag as FlagIcon,
  PhotoCamera as PhotoCameraIcon,
} from '@mui/icons-material';
import { useSelector } from 'react-redux';
import { selectCurrentUser } from '../../features/auth/authSlice';
import {
  useCreateCleaningJobMutation,
  useGetCleaningJobSubcategoriesQuery,
  useUploadCleaningPhotoMutation,
} from '../../features/cleaning/cleaningJobsApiSlice';
import { useGetUsersQuery } from '../../features/users/usersApiSlice';
import BuildingSelector from '../common/BuildingSelector';
import { useBuildingContext } from '../../contexts/BuildingContext';
import {
  CLEANING_TYPE_OPTIONS,
  DEFAULT_CHECKLIST_ITEMS,
  PAYMENT_MODE_OPTIONS,
  RECURRENCE_OPTIONS,
  RETURN_REASON_OPTIONS,
  calcHoursFromClock,
  getStaticPhotoUrl,
  money,
} from './cleaningConstants';

const createEmptyWorkerLog = () => ({
  worker: '',
  workerName: '',
  clockIn: '',
  clockOut: '',
  breakMinutes: 0,
  effectiveHours: 0,
  returnHours: 0,
  paymentMode: 'hourly',
  agreedRate: 0,
  paidAmount: 0,
});

const getInitialFormState = (buildingId = '', schedulerId = '') => ({
  serviceDate: new Date().toISOString().slice(0, 10),
  buildingId,
  unit: '',
  cleaningType: 'general_clean',
  subcategory: '',
  serviceFrequency: 'one_time',
  recurrencePattern: 'weekly',
  recurrenceNotes: '',
  roomsCleaned: '',
  roomDetails: '',
  billingType: 'contract',
  hoursWorked: '',
  hourlyRate: '',
  scheduledBy: schedulerId,
  supervisor: '',
  returnAssignedTo: '',
  workers: [],
  worker: '',
  checklist: DEFAULT_CHECKLIST_ITEMS.map(item => ({ ...item })),
  workerLogs: [],
  dsjCosts: { labor: '', materials: '', transport: '', subcontract: '', returnVisit: '', other: '' },
  clientBilling: { billedAmount: '', collectedAmount: '' },
  photos: [],
  returnVisits: [],
  status: 'pending',
  paymentStatus: 'pending',
  observations: '',
  incidents: '',
  supervisorObservations: '',
  pendingItems: '',
  notes: '',
});

const CreateCleaningJobForm = () => {
  const currentUser = useSelector(selectCurrentUser);
  const currentUserId = currentUser?._id || currentUser?.id || '';

  const [createCleaningJob, { isLoading }] = useCreateCleaningJobMutation();
  const [uploadCleaningPhoto, { isLoading: isUploadingPhoto }] = useUploadCleaningPhotoMutation();
  const { data: subcategoriesData } = useGetCleaningJobSubcategoriesQuery();
  const { data: usersData } = useGetUsersQuery();
  const { selectedBuilding } = useBuildingContext();

  const [submitError, setSubmitError] = useState('');
  const [submitSuccess, setSubmitSuccess] = useState('');
  const [customTaskLabel, setCustomTaskLabel] = useState('');
  const [photoType, setPhotoType] = useState('before');
  const [formData, setFormData] = useState(() =>
    getInitialFormState(selectedBuilding?._id || '', currentUserId)
  );

  const subcategoryOptions = subcategoriesData?.data?.subcategories || [];

  const allUsers = useMemo(() => {
    const list = usersData?.data?.users || usersData?.users || [];
    return Array.isArray(list) ? list : [];
  }, [usersData]);

  const workerOptions = useMemo(() => {
    const workersOnly = allUsers.filter(u => u.role === 'worker' && u.isActive !== false);
    return workersOnly.length > 0 ? workersOnly : allUsers;
  }, [allUsers]);

  useEffect(() => {
    if (!formData.buildingId && selectedBuilding?._id) {
      setFormData(prev => ({ ...prev, buildingId: selectedBuilding._id }));
    }
  }, [selectedBuilding, formData.buildingId]);

  useEffect(() => {
    if (!formData.scheduledBy && currentUserId) {
      setFormData(prev => ({ ...prev, scheduledBy: currentUserId }));
    }
  }, [currentUserId, formData.scheduledBy]);

  const hasPendingFlag = useMemo(() => {
    return (
      formData.checklist.some(i => i.isPending) ||
      formData.returnVisits.some(rv => rv.description || rv.scheduledDate) ||
      Boolean(formData.pendingItems.trim())
    );
  }, [formData.checklist, formData.returnVisits, formData.pendingItems]);

  // Live financial preview (matching Danilo's $300 - $150 = $150 example)
  const financialPreview = useMemo(() => {
    const workerEarned = formData.workerLogs.reduce((sum, wl) => {
      const hrs = Number(wl.effectiveHours) > 0 ? Number(wl.effectiveHours) : calcHoursFromClock(wl.clockIn, wl.clockOut, wl.breakMinutes);
      const rHrs = Number(wl.returnHours) || 0;
      const rate = Number(wl.agreedRate) || 0;
      const earned = wl.paymentMode === 'hourly' ? (hrs + rHrs) * rate : rate;
      return sum + earned;
    }, 0);
    const labor = Number(formData.dsjCosts.labor) > 0 ? Number(formData.dsjCosts.labor) : workerEarned;
    const materials = Number(formData.dsjCosts.materials) || 0;
    const transport = Number(formData.dsjCosts.transport) || 0;
    const subcontract = Number(formData.dsjCosts.subcontract) || 0;
    const rvCost = formData.returnVisits.reduce((s, r) => s + (Number(r.cost) || 0), 0);
    const returnVisit = Number(formData.dsjCosts.returnVisit) > 0 ? Number(formData.dsjCosts.returnVisit) : rvCost;
    const other = Number(formData.dsjCosts.other) || 0;
    const totalCost = labor + materials + transport + subcontract + returnVisit + other;

    const billed = Number(formData.clientBilling.billedAmount) || 0;
    const collected = Number(formData.clientBilling.collectedAmount) || 0;
    return {
      labor,
      totalCost,
      billed,
      collected,
      receivable: billed - collected,
      profit: billed - totalCost,
    };
  }, [formData.workerLogs, formData.dsjCosts, formData.clientBilling, formData.returnVisits]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const toggleChecklist = (idx, field) => {
    setFormData(prev => {
      const next = [...prev.checklist];
      const current = { ...next[idx] };
      if (field === 'completed') {
        current.completed = !current.completed;
        if (current.completed) current.isPending = false;
      } else if (field === 'isPending') {
        current.isPending = !current.isPending;
        if (current.isPending) current.completed = false;
      }
      next[idx] = current;
      return { ...prev, checklist: next };
    });
  };

  const addCustomTask = () => {
    if (!customTaskLabel.trim()) return;
    setFormData(prev => ({
      ...prev,
      checklist: [
        ...prev.checklist,
        { key: `custom_${Date.now()}`, label: customTaskLabel.trim(), completed: false, isPending: false, isCustom: true, note: '' },
      ],
    }));
    setCustomTaskLabel('');
  };

  const handlePhotoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const fd = new FormData();
      fd.append('photo', file);
      fd.append('type', photoType);
      const res = await uploadCleaningPhoto(fd).unwrap();
      if (res?.data?.photo) {
        setFormData(prev => ({ ...prev, photos: [...prev.photos, res.data.photo] }));
      }
    } catch (err) {
      setSubmitError(err?.data?.message || 'Failed to upload photo.');
    }
    e.target.value = '';
  };

  const updateWorkerLog = (idx, field, value) => {
    setFormData(prev => {
      const next = [...prev.workerLogs];
      const row = { ...next[idx], [field]: value };
      if (field === 'worker') {
        const u = allUsers.find(x => x._id === value);
        row.workerName = u?.name || '';
      }
      if (['clockIn', 'clockOut', 'breakMinutes'].includes(field)) {
        const hrs = calcHoursFromClock(row.clockIn, row.clockOut, row.breakMinutes);
        if (hrs > 0) row.effectiveHours = hrs;
      }
      next[idx] = row;
      return { ...prev, workerLogs: next };
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitError('');
    setSubmitSuccess('');

    if (!formData.buildingId) {
      setSubmitError('Please select a building before adding the cleaning record.');
      return;
    }

    if (formData.status === 'completed' && hasPendingFlag) {
      setSubmitError('Cannot save as Completed while checklist items or return visits are flagged pending (RED). Change status to In Progress or resolve pending items first.');
      return;
    }

    const selectedWorkerIds = formData.workers.map(w => (typeof w === 'object' ? w._id : w)).filter(Boolean);

    const payload = {
      serviceDate: formData.serviceDate || undefined,
      buildingId: formData.buildingId,
      unit: formData.unit.trim(),
      cleaningType: formData.cleaningType,
      subcategory: formData.subcategory.trim(),
      serviceFrequency: formData.serviceFrequency,
      recurrencePattern: formData.serviceFrequency === 'recurring' ? formData.recurrencePattern : '',
      recurrenceNotes: formData.serviceFrequency === 'recurring' ? formData.recurrenceNotes.trim() : '',
      roomsCleaned: formData.roomsCleaned === '' ? 0 : Number(formData.roomsCleaned),
      roomDetails: formData.roomDetails.trim(),
      billingType: formData.billingType,
      hoursWorked: formData.hoursWorked === '' ? 0 : Number(formData.hoursWorked),
      hourlyRate: formData.hourlyRate === '' ? 0 : Number(formData.hourlyRate),
      scheduledBy: formData.scheduledBy || currentUserId || undefined,
      supervisor: formData.supervisor || undefined,
      returnAssignedTo: formData.returnAssignedTo || undefined,
      workers: selectedWorkerIds,
      worker: formData.worker.trim(),
      checklist: formData.checklist,
      workerLogs: formData.workerLogs.filter(wl => wl.worker || wl.workerName || Number(wl.effectiveHours) > 0 || Number(wl.agreedRate) > 0),
      dsjCosts: {
        labor: financialPreview.labor,
        materials: Number(formData.dsjCosts.materials) || 0,
        transport: Number(formData.dsjCosts.transport) || 0,
        subcontract: Number(formData.dsjCosts.subcontract) || 0,
        returnVisit: Number(formData.dsjCosts.returnVisit) || 0,
        other: Number(formData.dsjCosts.other) || 0,
      },
      clientBilling: {
        billedAmount: financialPreview.billed,
        collectedAmount: financialPreview.collected,
      },
      photos: formData.photos,
      returnVisits: formData.returnVisits.filter(rv => rv.description || rv.scheduledDate || rv.assignedTo),
      status: formData.status,
      paymentStatus: financialPreview.billed > 0 && financialPreview.collected >= financialPreview.billed ? 'paid' : formData.paymentStatus,
      observations: formData.observations.trim(),
      incidents: formData.incidents.trim(),
      supervisorObservations: formData.supervisorObservations.trim(),
      pendingItems: formData.pendingItems.trim(),
      notes: formData.notes.trim(),
    };

    try {
      const res = await createCleaningJob(payload).unwrap();
      const sNum = res?.data?.cleaningJob?.serviceNumber || '';
      setSubmitSuccess(`Cleaning record ${sNum} saved successfully.`);
      setFormData(getInitialFormState(formData.buildingId, currentUserId));
    } catch (err) {
      setSubmitError(err?.data?.message || err?.error || 'Failed to add cleaning record.');
    }
  };

  return (
    <Paper
      variant="outlined"
      sx={{
        p: 2.5,
        mb: 3,
        borderColor: hasPendingFlag ? 'error.main' : undefined,
        borderWidth: hasPendingFlag ? 2 : 1,
      }}
    >
      <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={1} mb={2}>
        <Typography variant="h6">New Cleaning Service Record</Typography>
        {hasPendingFlag && (
          <Chip color="error" icon={<FlagIcon />} label="RED ALERT: Open Pending Items — Apartment stays open" />
        )}
      </Stack>

      {submitError && <Alert severity="error" sx={{ mb: 2 }}>{submitError}</Alert>}
      {submitSuccess && <Alert severity="success" sx={{ mb: 2 }}>{submitSuccess}</Alert>}

      <form onSubmit={handleSubmit}>
        {/* 1. Identification & Responsibilities */}
        <Accordion defaultExpanded>
          <AccordionSummary expandIcon={<ExpandMoreIcon />}>
            <Typography variant="subtitle2">1. Service Identification, Type & People</Typography>
          </AccordionSummary>
          <AccordionDetails>
            <Grid container spacing={2}>
              <Grid item xs={12} sm={6} md={3}>
                <TextField name="serviceDate" label="Service Date" type="date" value={formData.serviceDate} fullWidth size="small" InputLabelProps={{ shrink: true }} onChange={handleChange} />
              </Grid>
              <Grid item xs={12} sm={6} md={3}>
                <BuildingSelector hideChip value={formData.buildingId} onChange={(e) => setFormData(prev => ({ ...prev, buildingId: e.target.value }))} size="small" />
              </Grid>
              <Grid item xs={6} sm={3} md={2}>
                <TextField name="unit" label="Unit / Apt" placeholder="e.g. 503" value={formData.unit} fullWidth size="small" onChange={handleChange} />
              </Grid>
              <Grid item xs={6} sm={3} md={2}>
                <FormControl fullWidth size="small">
                  <InputLabel>Cleaning Type</InputLabel>
                  <Select name="cleaningType" label="Cleaning Type" value={formData.cleaningType} onChange={handleChange}>
                    {CLEANING_TYPE_OPTIONS.map(o => <MenuItem key={o.value} value={o.value}>{o.label}</MenuItem>)}
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={6} sm={3} md={2}>
                <FormControl fullWidth size="small">
                  <InputLabel>Frequency</InputLabel>
                  <Select name="serviceFrequency" label="Frequency" value={formData.serviceFrequency} onChange={handleChange}>
                    <MenuItem value="one_time">One-Time</MenuItem>
                    <MenuItem value="recurring">Recurring</MenuItem>
                  </Select>
                </FormControl>
              </Grid>

              {formData.serviceFrequency === 'recurring' && (
                <>
                  <Grid item xs={6} sm={3} md={3}>
                    <FormControl fullWidth size="small">
                      <InputLabel>Recurrence</InputLabel>
                      <Select name="recurrencePattern" label="Recurrence" value={formData.recurrencePattern} onChange={handleChange}>
                        {RECURRENCE_OPTIONS.map(o => <MenuItem key={o.value} value={o.value}>{o.label}</MenuItem>)}
                      </Select>
                    </FormControl>
                  </Grid>
                  <Grid item xs={12} sm={6} md={5}>
                    <TextField name="recurrenceNotes" label="Recurrence Notes" placeholder="e.g. Every Tue & Fri" value={formData.recurrenceNotes} fullWidth size="small" onChange={handleChange} />
                  </Grid>
                </>
              )}

              <Grid item xs={6} sm={3} md={2}>
                <TextField name="roomsCleaned" label="Rooms Cleaned" type="number" inputProps={{ min: 0 }} value={formData.roomsCleaned} fullWidth size="small" onChange={handleChange} />
              </Grid>
              <Grid item xs={12} sm={6} md={4}>
                <TextField name="roomDetails" label="Room / Area Breakdown" placeholder="2 bed, 2 bath, kitchen" value={formData.roomDetails} fullWidth size="small" onChange={handleChange} />
              </Grid>
              <Grid item xs={12} sm={6} md={3}>
                <Autocomplete
                  freeSolo
                  options={subcategoryOptions}
                  value={formData.subcategory || ''}
                  onChange={(e, val) => setFormData(prev => ({ ...prev, subcategory: val || '' }))}
                  onInputChange={(e, val) => setFormData(prev => ({ ...prev, subcategory: val || '' }))}
                  renderInput={(params) => <TextField {...params} label="Category / Tag" fullWidth size="small" />}
                />
              </Grid>
              <Grid item xs={6} sm={3} md={3}>
                <FormControl fullWidth size="small">
                  <InputLabel>Status</InputLabel>
                  <Select name="status" label="Status" value={formData.status} onChange={handleChange}>
                    <MenuItem value="pending">Pending</MenuItem>
                    <MenuItem value="in_progress">In Progress</MenuItem>
                    <MenuItem value="completed">Completed</MenuItem>
                    <MenuItem value="cancelled">Cancelled</MenuItem>
                  </Select>
                </FormControl>
              </Grid>

              <Grid item xs={12} sm={6} md={3}>
                <FormControl fullWidth size="small">
                  <InputLabel>Scheduled By</InputLabel>
                  <Select name="scheduledBy" label="Scheduled By" value={formData.scheduledBy} onChange={handleChange}>
                    <MenuItem value="">Select...</MenuItem>
                    {allUsers.map(u => <MenuItem key={u._id} value={u._id}>{u.name}</MenuItem>)}
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={12} sm={6} md={3}>
                <FormControl fullWidth size="small">
                  <InputLabel>Supervisor</InputLabel>
                  <Select name="supervisor" label="Supervisor" value={formData.supervisor} onChange={handleChange}>
                    <MenuItem value="">None</MenuItem>
                    {allUsers.map(u => <MenuItem key={u._id} value={u._id}>{u.name}</MenuItem>)}
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={12} sm={6} md={3}>
                <Autocomplete
                  multiple
                  options={workerOptions}
                  getOptionLabel={(o) => o?.name || ''}
                  isOptionEqualToValue={(o, v) => o._id === v._id}
                  value={formData.workers}
                  onChange={(e, val) => setFormData(prev => ({ ...prev, workers: val }))}
                  renderInput={(params) => <TextField {...params} label="Performed By (Workers)" size="small" />}
                />
              </Grid>
              <Grid item xs={12} sm={6} md={3}>
                <TextField
                  name="worker"
                  label="External Worker Name (Optional)"
                  placeholder="e.g. Xiomara Acevedo"
                  helperText="Only if not in the list above (e.g. subcontractor)"
                  value={formData.worker}
                  fullWidth
                  size="small"
                  onChange={handleChange}
                />
              </Grid>
            </Grid>
          </AccordionDetails>
        </Accordion>

        {/* 2. Task Checklist (9 Standard + Custom Tasks) */}
        <Accordion>
          <AccordionSummary expandIcon={<ExpandMoreIcon />}>
            <Stack direction="row" spacing={1} alignItems="center">
              <Typography variant="subtitle2">2. Cleaning Checklist</Typography>
              <Chip size="small" color="success" variant="outlined" label={`${formData.checklist.filter(i => i.completed).length}/${formData.checklist.length} done`} />
              {formData.checklist.some(i => i.isPending) && (
                <Chip size="small" color="error" icon={<FlagIcon />} label={`${formData.checklist.filter(i => i.isPending).length} pending (RED)`} />
              )}
            </Stack>
          </AccordionSummary>
          <AccordionDetails>
            <Grid container spacing={1}>
              {formData.checklist.map((item, idx) => (
                <Grid item xs={12} sm={6} md={4} key={item.key || idx}>
                  <Paper
                    variant="outlined"
                    sx={{
                      p: 1,
                      borderColor: item.isPending ? 'error.main' : item.completed ? 'success.main' : undefined,
                      bgcolor: item.isPending ? 'rgba(211,47,47,0.08)' : item.completed ? 'rgba(46,125,50,0.06)' : undefined,
                    }}
                  >
                    <Stack direction="row" alignItems="center" justifyContent="space-between">
                      <Stack direction="row" alignItems="center">
                        <Checkbox size="small" color="success" checked={item.completed} onChange={() => toggleChecklist(idx, 'completed')} />
                        <Typography variant="body2" fontWeight={item.isPending ? 600 : 400} color={item.isPending ? 'error.dark' : undefined}>
                          {item.label}
                        </Typography>
                      </Stack>
                      <Button
                        size="small"
                        color="error"
                        variant={item.isPending ? 'contained' : 'text'}
                        sx={{ minWidth: 0, px: 1, py: 0.25, fontSize: 11 }}
                        onClick={() => toggleChecklist(idx, 'isPending')}
                      >
                        {item.isPending ? 'PENDING!' : 'Flag'}
                      </Button>
                    </Stack>
                  </Paper>
                </Grid>
              ))}
            </Grid>
            <Stack direction="row" spacing={1} sx={{ mt: 2 }}>
              <TextField size="small" label="Add Custom Task" value={customTaskLabel} onChange={(e) => setCustomTaskLabel(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addCustomTask(); } }} />
              <Button variant="outlined" startIcon={<AddIcon />} onClick={addCustomTask}>Add</Button>
            </Stack>
          </AccordionDetails>
        </Accordion>

        {/* 3. Times, Worker Payments, DSJ Costs & Client Profit */}
        <Accordion>
          <AccordionSummary expandIcon={<ExpandMoreIcon />}>
            <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
              <Typography variant="subtitle2">3. Hours, Worker Pay, DSJ Costs & Profit</Typography>
              {(financialPreview.billed > 0 || financialPreview.totalCost > 0) && (
                <Chip
                  size="small"
                  color={financialPreview.profit >= 0 ? 'success' : 'error'}
                  label={`Billed ${money(financialPreview.billed)} − Cost ${money(financialPreview.totalCost)} = Profit ${money(financialPreview.profit)}`}
                />
              )}
            </Stack>
          </AccordionSummary>
          <AccordionDetails>
            <Stack direction="row" justifyContent="space-between" alignItems="center" mb={1}>
              <Typography variant="caption" fontWeight={600}>Worker Time & Payment Logs</Typography>
              <Button size="small" startIcon={<AddIcon />} onClick={() => setFormData(p => ({ ...p, workerLogs: [...p.workerLogs, createEmptyWorkerLog()] }))}>
                Add Worker Entry
              </Button>
            </Stack>
            {formData.workerLogs.map((wl, idx) => (
              <Grid container spacing={1} key={idx} sx={{ mb: 1.5, p: 1, border: '1px solid', borderColor: 'divider', borderRadius: 1 }} alignItems="center">
                <Grid item xs={12} sm={2}>
                  <FormControl fullWidth size="small">
                    <InputLabel>Worker</InputLabel>
                    <Select label="Worker" value={wl.worker} onChange={(e) => updateWorkerLog(idx, 'worker', e.target.value)}>
                      <MenuItem value="">Select...</MenuItem>
                      {allUsers.map(u => <MenuItem key={u._id} value={u._id}>{u.name}</MenuItem>)}
                    </Select>
                  </FormControl>
                </Grid>
                <Grid item xs={4} sm={1.3}><TextField size="small" type="time" label="In" InputLabelProps={{ shrink: true }} value={wl.clockIn} onChange={(e) => updateWorkerLog(idx, 'clockIn', e.target.value)} fullWidth /></Grid>
                <Grid item xs={4} sm={1.3}><TextField size="small" type="time" label="Out" InputLabelProps={{ shrink: true }} value={wl.clockOut} onChange={(e) => updateWorkerLog(idx, 'clockOut', e.target.value)} fullWidth /></Grid>
                <Grid item xs={4} sm={1}><TextField size="small" type="number" label="Brk(m)" value={wl.breakMinutes} onChange={(e) => updateWorkerLog(idx, 'breakMinutes', e.target.value)} fullWidth /></Grid>
                <Grid item xs={4} sm={1}><TextField size="small" type="number" label="Eff Hrs" value={wl.effectiveHours} onChange={(e) => updateWorkerLog(idx, 'effectiveHours', e.target.value)} fullWidth /></Grid>
                <Grid item xs={4} sm={1}><TextField size="small" type="number" label="Ret Hrs" value={wl.returnHours} onChange={(e) => updateWorkerLog(idx, 'returnHours', e.target.value)} fullWidth /></Grid>
                <Grid item xs={4} sm={1.4}>
                  <FormControl fullWidth size="small">
                    <InputLabel>Pay Mode</InputLabel>
                    <Select label="Pay Mode" value={wl.paymentMode} onChange={(e) => updateWorkerLog(idx, 'paymentMode', e.target.value)}>
                      {PAYMENT_MODE_OPTIONS.map(o => <MenuItem key={o.value} value={o.value}>{o.label}</MenuItem>)}
                    </Select>
                  </FormControl>
                </Grid>
                <Grid item xs={5} sm={1.2}><TextField size="small" type="number" label="Rate $" value={wl.agreedRate} onChange={(e) => updateWorkerLog(idx, 'agreedRate', e.target.value)} fullWidth /></Grid>
                <Grid item xs={5} sm={1.2}><TextField size="small" type="number" label="Paid $" value={wl.paidAmount} onChange={(e) => updateWorkerLog(idx, 'paidAmount', e.target.value)} fullWidth /></Grid>
                <Grid item xs={2} sm={0.6}>
                  <IconButton size="small" color="error" onClick={() => setFormData(p => ({ ...p, workerLogs: p.workerLogs.filter((_, i) => i !== idx) }))}>
                    <DeleteIcon fontSize="small" />
                  </IconButton>
                </Grid>
              </Grid>
            ))}

            <Typography variant="caption" fontWeight={600} display="block" sx={{ mt: 2, mb: 1 }}>DSJ Costs & Client Billing</Typography>
            <Grid container spacing={1.5}>
              <Grid item xs={6} sm={4} md={2}><TextField size="small" fullWidth type="number" label="Labor $" value={formData.dsjCosts.labor} placeholder={financialPreview.labor > 0 ? String(financialPreview.labor) : '0'} onChange={(e) => setFormData(p => ({ ...p, dsjCosts: { ...p.dsjCosts, labor: e.target.value } }))} /></Grid>
              <Grid item xs={6} sm={4} md={2}><TextField size="small" fullWidth type="number" label="Materials $" value={formData.dsjCosts.materials} onChange={(e) => setFormData(p => ({ ...p, dsjCosts: { ...p.dsjCosts, materials: e.target.value } }))} /></Grid>
              <Grid item xs={6} sm={4} md={2}><TextField size="small" fullWidth type="number" label="Transport $" value={formData.dsjCosts.transport} onChange={(e) => setFormData(p => ({ ...p, dsjCosts: { ...p.dsjCosts, transport: e.target.value } }))} /></Grid>
              <Grid item xs={6} sm={4} md={2}><TextField size="small" fullWidth type="number" label="Subcontract $" value={formData.dsjCosts.subcontract} onChange={(e) => setFormData(p => ({ ...p, dsjCosts: { ...p.dsjCosts, subcontract: e.target.value } }))} /></Grid>
              <Grid item xs={6} sm={4} md={2}><TextField size="small" fullWidth type="number" label="Return Cost $" value={formData.dsjCosts.returnVisit} onChange={(e) => setFormData(p => ({ ...p, dsjCosts: { ...p.dsjCosts, returnVisit: e.target.value } }))} /></Grid>
              <Grid item xs={6} sm={4} md={2}><TextField size="small" fullWidth type="number" label="Other Cost $" value={formData.dsjCosts.other} onChange={(e) => setFormData(p => ({ ...p, dsjCosts: { ...p.dsjCosts, other: e.target.value } }))} /></Grid>

              <Grid item xs={6} sm={4} md={3}>
                <TextField size="small" fullWidth type="number" label="Client Billed Price" InputProps={{ startAdornment: <InputAdornment position="start">$</InputAdornment> }} value={formData.clientBilling.billedAmount} onChange={(e) => setFormData(p => ({ ...p, clientBilling: { ...p.clientBilling, billedAmount: e.target.value } }))} />
              </Grid>
              <Grid item xs={6} sm={4} md={3}>
                <TextField size="small" fullWidth type="number" label="Amount Collected" InputProps={{ startAdornment: <InputAdornment position="start">$</InputAdornment> }} value={formData.clientBilling.collectedAmount} onChange={(e) => setFormData(p => ({ ...p, clientBilling: { ...p.clientBilling, collectedAmount: e.target.value } }))} />
              </Grid>
              <Grid item xs={12} sm={4} md={6}>
                <Alert severity={financialPreview.profit >= 0 ? 'success' : 'error'} sx={{ py: 0.5 }}>
                  Total Cost: <strong>{money(financialPreview.totalCost)}</strong> | Receivable: <strong>{money(financialPreview.receivable)}</strong> | Est. DSJ Profit: <strong>{money(financialPreview.profit)}</strong>
                </Alert>
              </Grid>
            </Grid>
          </AccordionDetails>
        </Accordion>

        {/* 4. Photos, Pending Return Visit & Notes */}
        <Accordion>
          <AccordionSummary expandIcon={<ExpandMoreIcon />}>
            <Typography variant="subtitle2">4. Photos (Before/After), Pending Touch-Ups & Notes</Typography>
          </AccordionSummary>
          <AccordionDetails>
            <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" mb={2}>
              <FormControl size="small" sx={{ minWidth: 130 }}>
                <InputLabel>Photo Type</InputLabel>
                <Select label="Photo Type" value={photoType} onChange={(e) => setPhotoType(e.target.value)}>
                  <MenuItem value="before">Before</MenuItem>
                  <MenuItem value="after">After</MenuItem>
                  <MenuItem value="pending">Pending Issue</MenuItem>
                  <MenuItem value="closure">Closure</MenuItem>
                </Select>
              </FormControl>
              <Button component="label" variant="outlined" startIcon={<PhotoCameraIcon />} disabled={isUploadingPhoto}>
                {isUploadingPhoto ? 'Uploading...' : 'Upload Photo'}
                <input type="file" hidden accept="image/*" onChange={handlePhotoUpload} />
              </Button>
              {formData.photos.map((p, idx) => (
                <Chip
                  key={idx}
                  label={`${p.type}: ${p.filename || 'photo'}`}
                  avatar={<Box component="img" src={getStaticPhotoUrl(p.url)} alt="" sx={{ width: 24, height: 24, borderRadius: '50%' }} />}
                  onDelete={() => setFormData(prev => ({ ...prev, photos: prev.photos.filter((_, i) => i !== idx) }))}
                />
              ))}
            </Stack>

            <Stack direction="row" justifyContent="space-between" alignItems="center" mb={1}>
              <Typography variant="caption" fontWeight={600} color="error.main">
                Return Visit / Manager Touch-Up Request (Flags RED Alert)
              </Typography>
              <Button
                size="small"
                color="error"
                variant="outlined"
                startIcon={<FlagIcon />}
                onClick={() => setFormData(p => ({ ...p, returnVisits: [...p.returnVisits, { reason: 'touch_up', description: '', assignedTo: '', scheduledDate: '', hours: 0, cost: 0, status: 'pending' }] }))}
              >
                Add Return Visit
              </Button>
            </Stack>
            {formData.returnVisits.map((rv, idx) => (
              <Grid container spacing={1} key={idx} sx={{ mb: 1.5, p: 1, bgcolor: 'rgba(211,47,47,0.06)', border: '1px solid #ef9a9a', borderRadius: 1 }} alignItems="center">
                <Grid item xs={6} sm={2.5}>
                  <FormControl fullWidth size="small">
                    <InputLabel>Reason</InputLabel>
                    <Select label="Reason" value={rv.reason} onChange={(e) => { const next = [...formData.returnVisits]; next[idx] = { ...rv, reason: e.target.value }; setFormData(p => ({ ...p, returnVisits: next })); }}>
                      {RETURN_REASON_OPTIONS.map(o => <MenuItem key={o.value} value={o.value}>{o.label}</MenuItem>)}
                    </Select>
                  </FormControl>
                </Grid>
                <Grid item xs={6} sm={3.5}>
                  <TextField size="small" fullWidth label="Details (e.g. re-clean after paint)" value={rv.description} onChange={(e) => { const next = [...formData.returnVisits]; next[idx] = { ...rv, description: e.target.value }; setFormData(p => ({ ...p, returnVisits: next })); }} />
                </Grid>
                <Grid item xs={6} sm={2.5}>
                  <FormControl fullWidth size="small">
                    <InputLabel>Assigned To</InputLabel>
                    <Select label="Assigned To" value={rv.assignedTo} onChange={(e) => { const next = [...formData.returnVisits]; next[idx] = { ...rv, assignedTo: e.target.value }; setFormData(p => ({ ...p, returnVisits: next })); }}>
                      <MenuItem value="">Select...</MenuItem>
                      {allUsers.map(u => <MenuItem key={u._id} value={u._id}>{u.name}</MenuItem>)}
                    </Select>
                  </FormControl>
                </Grid>
                <Grid item xs={5} sm={2.5}>
                  <TextField size="small" fullWidth type="date" label="Return Date" InputLabelProps={{ shrink: true }} value={rv.scheduledDate} onChange={(e) => { const next = [...formData.returnVisits]; next[idx] = { ...rv, scheduledDate: e.target.value }; setFormData(p => ({ ...p, returnVisits: next })); }} />
                </Grid>
                <Grid item xs={1} sm={1}>
                  <IconButton size="small" color="error" onClick={() => setFormData(p => ({ ...p, returnVisits: p.returnVisits.filter((_, i) => i !== idx) }))}>
                    <DeleteIcon fontSize="small" />
                  </IconButton>
                </Grid>
              </Grid>
            ))}

            <Grid container spacing={2} sx={{ mt: 0.5 }}>
              <Grid item xs={12} md={3}><TextField name="observations" label="Observations" value={formData.observations} fullWidth size="small" multiline minRows={2} onChange={handleChange} /></Grid>
              <Grid item xs={12} md={3}><TextField name="pendingItems" label="Pending Items (RED Alert)" value={formData.pendingItems} fullWidth size="small" multiline minRows={2} onChange={handleChange} /></Grid>
              <Grid item xs={12} md={3}><TextField name="incidents" label="Incidents / Issues" value={formData.incidents} fullWidth size="small" multiline minRows={2} onChange={handleChange} /></Grid>
              <Grid item xs={12} md={3}><TextField name="supervisorObservations" label="Supervisor Notes" value={formData.supervisorObservations} fullWidth size="small" multiline minRows={2} onChange={handleChange} /></Grid>
            </Grid>
          </AccordionDetails>
        </Accordion>

        <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1.5, mt: 2 }}>
          <Button type="button" variant="outlined" onClick={() => setFormData(getInitialFormState(formData.buildingId, currentUserId))}>
            Clear
          </Button>
          <Button type="submit" variant="contained" color={hasPendingFlag ? 'error' : 'primary'} disabled={isLoading || !formData.buildingId}>
            {isLoading ? 'Saving...' : (hasPendingFlag ? 'Save Record (RED Alert Open)' : 'Save Cleaning Record')}
          </Button>
        </Box>
      </form>
    </Paper>
  );
};

export default CreateCleaningJobForm;
