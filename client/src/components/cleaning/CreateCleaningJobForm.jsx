import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Autocomplete,
  Box,
  Button,
  Divider,
  FormControl,
  Grid,
  InputAdornment,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  TextField,
  Typography,
} from '@mui/material';
import { useSelector } from 'react-redux';
import { selectCurrentUser } from '../../features/auth/authSlice';
import {
  useCreateCleaningJobMutation,
  useGetCleaningJobSubcategoriesQuery,
} from '../../features/cleaning/cleaningJobsApiSlice';
import { useGetUsersQuery } from '../../features/users/usersApiSlice';
import BuildingSelector from '../common/BuildingSelector';
import { useBuildingContext } from '../../contexts/BuildingContext';

const RECURRENCE_OPTIONS = [
  { value: 'daily', label: 'Daily' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'biweekly', label: 'Bi-weekly (Every 2 weeks)' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'quarterly', label: 'Quarterly' },
  { value: 'custom', label: 'Custom Schedule' },
];

const getInitialFormState = (buildingId = '', schedulerId = '') => ({
  serviceDate: new Date().toISOString().slice(0, 10),
  buildingId,
  unit: '',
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
  workers: [],
  worker: '',
  status: 'pending',
  paymentStatus: 'pending',
  cost: '',
  price: '',
  observations: '',
  pendingItems: '',
  notes: '',
});

const CreateCleaningJobForm = () => {
  const currentUser = useSelector(selectCurrentUser);
  const currentUserId = currentUser?._id || currentUser?.id || '';

  const [createCleaningJob, { isLoading }] = useCreateCleaningJobMutation();
  const { data: subcategoriesData } = useGetCleaningJobSubcategoriesQuery();
  const { data: usersData } = useGetUsersQuery();
  const { selectedBuilding } = useBuildingContext();

  const [submitError, setSubmitError] = useState('');
  const [submitSuccess, setSubmitSuccess] = useState('');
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

  const hourlyTotalPreview = useMemo(() => {
    const hrs = Number(formData.hoursWorked) || 0;
    const rate = Number(formData.hourlyRate) || 0;
    return hrs > 0 && rate > 0 ? hrs * rate : 0;
  }, [formData.hoursWorked, formData.hourlyRate]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => {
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

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitError('');
    setSubmitSuccess('');

    if (!formData.buildingId) {
      setSubmitError('Please select a building before adding the cleaning record.');
      return;
    }

    const selectedWorkerIds = formData.workers.map(w => (typeof w === 'object' ? w._id : w)).filter(Boolean);
    const selectedWorkerNames = formData.workers
      .map(w => (typeof w === 'object' ? w.name : allUsers.find(u => u._id === w)?.name))
      .filter(Boolean);

    const payload = {
      serviceDate: formData.serviceDate || undefined,
      buildingId: formData.buildingId,
      unit: formData.unit.trim(),
      subcategory: formData.subcategory.trim(),
      serviceFrequency: formData.serviceFrequency,
      recurrencePattern: formData.serviceFrequency === 'recurring' ? formData.recurrencePattern : '',
      recurrenceNotes: formData.serviceFrequency === 'recurring' ? formData.recurrenceNotes.trim() : '',
      roomsCleaned: formData.roomsCleaned === '' ? 0 : Number(formData.roomsCleaned),
      roomDetails: formData.roomDetails.trim(),
      billingType: formData.billingType,
      hoursWorked: formData.billingType === 'hourly' ? (Number(formData.hoursWorked) || 0) : 0,
      hourlyRate: formData.billingType === 'hourly' ? (Number(formData.hourlyRate) || 0) : 0,
      scheduledBy: formData.scheduledBy || currentUserId || undefined,
      workers: selectedWorkerIds,
      worker: formData.worker.trim() || selectedWorkerNames.join(', '),
      status: formData.status,
      paymentStatus: formData.paymentStatus,
      cost: formData.cost === '' ? 0 : Number(formData.cost),
      price: formData.price === '' ? (formData.billingType === 'hourly' ? hourlyTotalPreview : 0) : Number(formData.price),
      observations: formData.observations.trim(),
      pendingItems: formData.pendingItems.trim(),
      notes: formData.notes.trim(),
    };

    try {
      await createCleaningJob(payload).unwrap();
      setSubmitSuccess('Cleaning record added successfully.');
      setFormData(getInitialFormState(formData.buildingId, currentUserId));
    } catch (err) {
      const msg = err?.data?.message || err?.error || 'Failed to add cleaning record.';
      setSubmitError(msg);
    }
  };

  return (
    <Paper sx={{ p: 2.5, mb: 3 }} variant="outlined">
      <Typography variant="h6" gutterBottom>
        Add New Cleaning Record
      </Typography>

      {submitError ? <Alert severity="error" sx={{ mb: 2 }}>{submitError}</Alert> : null}
      {submitSuccess ? <Alert severity="success" sx={{ mb: 2 }}>{submitSuccess}</Alert> : null}

      <form onSubmit={handleSubmit}>
        <Grid container spacing={2}>
          {/* Section 1: Location & Date */}
          <Grid item xs={12}>
            <Typography variant="subtitle2" color="text.secondary">
              Service Details
            </Typography>
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <TextField
              name="serviceDate"
              label="Service Date"
              type="date"
              value={formData.serviceDate}
              fullWidth
              size="small"
              InputLabelProps={{ shrink: true }}
              onChange={handleChange}
            />
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <BuildingSelector
              value={formData.buildingId}
              onChange={(e) => setFormData(prev => ({ ...prev, buildingId: e.target.value }))}
              size="small"
            />
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <TextField
              name="unit"
              label="Unit / Apt / Area"
              value={formData.unit}
              fullWidth
              size="small"
              onChange={handleChange}
            />
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <Autocomplete
              freeSolo
              options={subcategoryOptions}
              value={formData.subcategory || ''}
              onChange={(e, newValue) => setFormData(prev => ({ ...prev, subcategory: newValue || '' }))}
              onInputChange={(e, newInputValue) => setFormData(prev => ({ ...prev, subcategory: newInputValue || '' }))}
              renderInput={(params) => (
                <TextField {...params} label="Service Category" fullWidth size="small" placeholder="e.g. Deep Clean, Turnover" />
              )}
            />
          </Grid>

          {/* Section 2: Frequency & Scope */}
          <Grid item xs={12} sm={6} md={3}>
            <FormControl fullWidth size="small">
              <InputLabel>Service Type</InputLabel>
              <Select
                name="serviceFrequency"
                label="Service Type"
                value={formData.serviceFrequency}
                onChange={handleChange}
              >
                <MenuItem value="one_time">One-Time Job</MenuItem>
                <MenuItem value="recurring">Recurring Service</MenuItem>
              </Select>
            </FormControl>
          </Grid>

          {formData.serviceFrequency === 'recurring' && (
            <>
              <Grid item xs={12} sm={6} md={3}>
                <FormControl fullWidth size="small">
                  <InputLabel>Recurrence</InputLabel>
                  <Select
                    name="recurrencePattern"
                    label="Recurrence"
                    value={formData.recurrencePattern}
                    onChange={handleChange}
                  >
                    {RECURRENCE_OPTIONS.map(opt => (
                      <MenuItem key={opt.value} value={opt.value}>{opt.label}</MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={12} sm={12} md={6}>
                <TextField
                  name="recurrenceNotes"
                  label="Schedule Pattern Notes"
                  placeholder="e.g. Every Tuesday & Friday at 8:00 AM"
                  value={formData.recurrenceNotes}
                  fullWidth
                  size="small"
                  onChange={handleChange}
                />
              </Grid>
            </>
          )}

          <Grid item xs={12} sm={6} md={3}>
            <TextField
              name="roomsCleaned"
              label="Rooms Cleaned"
              type="number"
              inputProps={{ min: 0, step: 1 }}
              value={formData.roomsCleaned}
              fullWidth
              size="small"
              onChange={handleChange}
            />
          </Grid>
          <Grid item xs={12} sm={6} md={formData.serviceFrequency === 'recurring' ? 9 : 6}>
            <TextField
              name="roomDetails"
              label="Room / Area Breakdown"
              placeholder="e.g. 2 bedrooms, 2 bathrooms, kitchen, hallway"
              value={formData.roomDetails}
              fullWidth
              size="small"
              onChange={handleChange}
            />
          </Grid>

          <Grid item xs={12}><Divider sx={{ my: 0.5 }} /></Grid>

          {/* Section 3: People */}
          <Grid item xs={12}>
            <Typography variant="subtitle2" color="text.secondary">
              People Assigned
            </Typography>
          </Grid>
          <Grid item xs={12} sm={6} md={4}>
            <FormControl fullWidth size="small">
              <InputLabel>Scheduled By</InputLabel>
              <Select
                name="scheduledBy"
                label="Scheduled By"
                value={formData.scheduledBy}
                onChange={handleChange}
              >
                <MenuItem value="">Select user...</MenuItem>
                {allUsers.map(u => (
                  <MenuItem key={u._id} value={u._id}>
                    {u.name} ({u.role})
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Grid>
          <Grid item xs={12} sm={6} md={4}>
            <Autocomplete
              multiple
              options={workerOptions}
              getOptionLabel={(option) => option?.name || ''}
              isOptionEqualToValue={(option, value) => option._id === value._id}
              value={formData.workers}
              onChange={(e, newValue) => setFormData(prev => ({ ...prev, workers: newValue }))}
              renderInput={(params) => (
                <TextField {...params} label="Performed By (Workers)" size="small" placeholder="Select worker(s)" />
              )}
            />
          </Grid>
          <Grid item xs={12} sm={12} md={4}>
            <TextField
              name="worker"
              label="Other / External Worker Name"
              placeholder="Optional free-text name"
              value={formData.worker}
              fullWidth
              size="small"
              onChange={handleChange}
            />
          </Grid>

          <Grid item xs={12}><Divider sx={{ my: 0.5 }} /></Grid>

          {/* Section 4: Billing & Status */}
          <Grid item xs={12}>
            <Typography variant="subtitle2" color="text.secondary">
              Billing & Status
            </Typography>
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <FormControl fullWidth size="small">
              <InputLabel>Billing Type</InputLabel>
              <Select
                name="billingType"
                label="Billing Type"
                value={formData.billingType}
                onChange={handleChange}
              >
                <MenuItem value="contract">Contract-Based</MenuItem>
                <MenuItem value="hourly">Hourly</MenuItem>
              </Select>
            </FormControl>
          </Grid>

          {formData.billingType === 'hourly' && (
            <>
              <Grid item xs={6} sm={3} md={2}>
                <TextField
                  name="hoursWorked"
                  label="Hours Worked"
                  type="number"
                  inputProps={{ min: 0, step: 0.25 }}
                  value={formData.hoursWorked}
                  fullWidth
                  size="small"
                  onChange={handleChange}
                />
              </Grid>
              <Grid item xs={6} sm={3} md={2}>
                <TextField
                  name="hourlyRate"
                  label="Hourly Rate"
                  type="number"
                  inputProps={{ min: 0, step: 0.01 }}
                  InputProps={{ startAdornment: <InputAdornment position="start">$</InputAdornment> }}
                  value={formData.hourlyRate}
                  fullWidth
                  size="small"
                  onChange={handleChange}
                />
              </Grid>
            </>
          )}

          <Grid item xs={6} sm={3} md={2}>
            <TextField
              name="cost"
              label="Cost"
              type="number"
              inputProps={{ min: 0, step: 0.01 }}
              InputProps={{ startAdornment: <InputAdornment position="start">$</InputAdornment> }}
              value={formData.cost}
              fullWidth
              size="small"
              onChange={handleChange}
            />
          </Grid>
          <Grid item xs={6} sm={3} md={2}>
            <TextField
              name="price"
              label="Price"
              type="number"
              inputProps={{ min: 0, step: 0.01 }}
              InputProps={{ startAdornment: <InputAdornment position="start">$</InputAdornment> }}
              value={formData.price}
              fullWidth
              size="small"
              helperText={
                formData.billingType === 'hourly' && hourlyTotalPreview > 0
                  ? `Calc: $${hourlyTotalPreview.toFixed(2)}`
                  : undefined
              }
              onChange={handleChange}
            />
          </Grid>
          <Grid item xs={6} sm={3} md={2}>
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
          <Grid item xs={6} sm={3} md={2}>
            <FormControl fullWidth size="small">
              <InputLabel>Payment</InputLabel>
              <Select name="paymentStatus" label="Payment" value={formData.paymentStatus} onChange={handleChange}>
                <MenuItem value="pending">Pending Payment</MenuItem>
                <MenuItem value="paid">Paid</MenuItem>
              </Select>
            </FormControl>
          </Grid>

          <Grid item xs={12}><Divider sx={{ my: 0.5 }} /></Grid>

          {/* Section 5: Notes, Observations & Pending Items */}
          <Grid item xs={12}>
            <Typography variant="subtitle2" color="text.secondary">
              Notes & Follow-Up
            </Typography>
          </Grid>
          <Grid item xs={12} md={4}>
            <TextField
              name="observations"
              label="Observations"
              placeholder="Condition observed, areas needing extra attention..."
              value={formData.observations}
              fullWidth
              size="small"
              multiline
              minRows={3}
              onChange={handleChange}
            />
          </Grid>
          <Grid item xs={12} md={4}>
            <TextField
              name="pendingItems"
              label="Pending Items / Follow-ups"
              placeholder="Anything unfinished or needing follow-up next visit..."
              value={formData.pendingItems}
              fullWidth
              size="small"
              multiline
              minRows={3}
              onChange={handleChange}
            />
          </Grid>
          <Grid item xs={12} md={4}>
            <TextField
              name="notes"
              label="Additional Notes"
              placeholder="General notes or client comments..."
              value={formData.notes}
              fullWidth
              size="small"
              multiline
              minRows={3}
              onChange={handleChange}
            />
          </Grid>

          <Grid item xs={12}>
            <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1.5 }}>
              <Button
                type="button"
                variant="outlined"
                onClick={() => setFormData(getInitialFormState(formData.buildingId, currentUserId))}
              >
                Clear
              </Button>
              <Button
                type="submit"
                variant="contained"
                disabled={isLoading || !formData.buildingId}
              >
                {isLoading ? 'Saving...' : 'Save Cleaning Record'}
              </Button>
            </Box>
          </Grid>
        </Grid>
      </form>
    </Paper>
  );
};

export default CreateCleaningJobForm;
