import React, { useEffect, useMemo, useState } from 'react';
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Autocomplete,
  Box,
  Button,
  Card,
  CardContent,
  FormControl,
  Grid,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  TextField,
  Typography,
} from '@mui/material';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import BuildingSelector from '../../components/common/BuildingSelector';
import CleaningJobsList from '../../components/cleaning/CleaningJobsList';
import CreateCleaningJobForm from '../../components/cleaning/CreateCleaningJobForm';
import { useBuildingContext } from '../../contexts/BuildingContext';
import {
  useGetCleaningJobsQuery,
  useGetCleaningJobSubcategoriesQuery,
} from '../../features/cleaning/cleaningJobsApiSlice';
import { useGetUsersQuery } from '../../features/users/usersApiSlice';

const GeneralCleaningPage = () => {
  const { selectedBuilding } = useBuildingContext();
  const { data: subcategoriesData } = useGetCleaningJobSubcategoriesQuery();
  const { data: usersData } = useGetUsersQuery();
  const colorStorageKey = 'cleaningColorSettings';

  const defaultColorSettings = useMemo(() => ({
    status: {
      pending: '#f59e0b',
      in_progress: '#3b82f6',
      completed: '#22c55e',
      cancelled: '#9ca3af',
    },
    payment: {
      pending: '#f59e0b',
      paid: '#22c55e',
    },
  }), []);

  const [colorSettings, setColorSettings] = useState(defaultColorSettings);
  const [filters, setFilters] = useState({
    buildingId: '',
    startDate: null,
    endDate: null,
    paymentStatus: '',
    status: '',
    serviceFrequency: '',
    billingType: '',
    scheduledBy: '',
    hasPendingItems: '',
    subcategory: '',
    observations: '',
  });

  const { data: summaryData } = useGetCleaningJobsQuery(filters);
  const summaryJobs = summaryData?.data?.cleaningJobs || [];

  const stats = useMemo(() => ({
    total: summaryJobs.length,
    recurring: summaryJobs.filter(j => j.serviceFrequency === 'recurring').length,
    rooms: summaryJobs.reduce((sum, j) => sum + (Number(j.roomsCleaned) || 0), 0),
    pendingItems: summaryJobs.filter(j => j.pendingItems && String(j.pendingItems).trim()).length,
  }), [summaryJobs]);

  const subcategoryOptions = subcategoriesData?.data?.subcategories || [];
  const allUsers = usersData?.data?.users || usersData?.users || [];

  const [weekAnchorDate, setWeekAnchorDate] = useState(() => new Date());

  useEffect(() => {
    try {
      const raw = localStorage.getItem(colorStorageKey);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return;
      setColorSettings({
        status: { ...defaultColorSettings.status, ...(parsed.status || {}) },
        payment: { ...defaultColorSettings.payment, ...(parsed.payment || {}) },
      });
    } catch (e) {
      // ignore
    }
  }, [defaultColorSettings]);

  useEffect(() => {
    try {
      localStorage.setItem(colorStorageKey, JSON.stringify(colorSettings));
    } catch (e) {
      // ignore
    }
  }, [colorSettings]);

  useEffect(() => {
    if (!filters.buildingId && selectedBuilding?._id) {
      setFilters(prev => ({ ...prev, buildingId: selectedBuilding._id }));
    }
  }, [selectedBuilding, filters.buildingId]);

  const toDate = (value) => {
    if (!value) return null;
    if (value instanceof Date) return value;
    if (typeof value === 'object' && value?.$d instanceof Date) return value.$d;
    if (typeof value === 'object' && typeof value.toDate === 'function') return value.toDate();
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? null : d;
  };

  const startOfWeek = (date) => {
    const d = new Date(date);
    d.setHours(0, 0, 0, 0);
    const day = d.getDay();
    const diff = (day === 0 ? -6 : 1) - day;
    d.setDate(d.getDate() + diff);
    return d;
  };

  const endOfWeek = (date) => {
    const start = startOfWeek(date);
    const end = new Date(start);
    end.setDate(end.getDate() + 6);
    end.setHours(23, 59, 59, 999);
    return end;
  };

  const applyWeek = (anchor) => {
    const anchorDate = toDate(anchor) || new Date();
    setWeekAnchorDate(anchorDate);
    setFilters(prev => ({
      ...prev,
      startDate: startOfWeek(anchorDate),
      endDate: endOfWeek(anchorDate),
    }));
  };

  const weekRangeLabel = (() => {
    const start = toDate(filters.startDate);
    const end = toDate(filters.endDate);
    if (!start || !end) return '';
    const s = start.toLocaleDateString('en-US', { month: 'numeric', day: 'numeric' });
    const e = end.toLocaleDateString('en-US', { month: 'numeric', day: 'numeric' });
    return `${s} - ${e}`;
  })();

  const handleFilterChange = (filterName, value) => {
    setFilters(prev => ({ ...prev, [filterName]: value }));
  };

  const handleResetFilters = () => {
    setFilters({
      buildingId: '',
      startDate: null,
      endDate: null,
      paymentStatus: '',
      status: '',
      serviceFrequency: '',
      billingType: '',
      scheduledBy: '',
      hasPendingItems: '',
      subcategory: '',
      observations: '',
    });
    setWeekAnchorDate(new Date());
  };

  return (
    <Box sx={{ p: 3 }}>
      <Typography variant="h4" component="h1" gutterBottom>
        General Cleaning Management
      </Typography>

      {/* Summary KPI Cards */}
      <Grid container spacing={2} sx={{ mb: 3 }}>
        <Grid item xs={6} md={3}>
          <Card variant="outlined">
            <CardContent sx={{ py: 1.5 }}>
              <Typography variant="caption" color="text.secondary">Total Records</Typography>
              <Typography variant="h4">{stats.total}</Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={6} md={3}>
          <Card variant="outlined">
            <CardContent sx={{ py: 1.5 }}>
              <Typography variant="caption" color="text.secondary">Recurring Services</Typography>
              <Typography variant="h4" color="info.main">{stats.recurring}</Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={6} md={3}>
          <Card variant="outlined">
            <CardContent sx={{ py: 1.5 }}>
              <Typography variant="caption" color="text.secondary">Total Rooms Cleaned</Typography>
              <Typography variant="h4" color="success.main">{stats.rooms}</Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={6} md={3}>
          <Card
            variant="outlined"
            sx={{ cursor: 'pointer', borderColor: stats.pendingItems > 0 ? 'warning.main' : undefined }}
            onClick={() => handleFilterChange('hasPendingItems', filters.hasPendingItems === 'true' ? '' : 'true')}
          >
            <CardContent sx={{ py: 1.5 }}>
              <Typography variant="caption" color="text.secondary">With Pending Items</Typography>
              <Typography variant="h4" color={stats.pendingItems > 0 ? 'warning.main' : 'text.primary'}>
                {stats.pendingItems}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      <Paper sx={{ p: 2, mb: 3 }}>
        <Grid container spacing={2} alignItems="center">
          <Grid item xs={12} sm={6} md={3}>
            <BuildingSelector
              value={filters.buildingId}
              onChange={(e) => handleFilterChange('buildingId', e.target.value)}
              size="small"
            />
          </Grid>
          <Grid item xs={6} sm={3} md={2}>
            <FormControl fullWidth size="small">
              <InputLabel>Service Type</InputLabel>
              <Select
                value={filters.serviceFrequency}
                label="Service Type"
                onChange={(e) => handleFilterChange('serviceFrequency', e.target.value)}
              >
                <MenuItem value="">All Types</MenuItem>
                <MenuItem value="one_time">One-Time</MenuItem>
                <MenuItem value="recurring">Recurring</MenuItem>
              </Select>
            </FormControl>
          </Grid>
          <Grid item xs={6} sm={3} md={2}>
            <FormControl fullWidth size="small">
              <InputLabel>Billing</InputLabel>
              <Select
                value={filters.billingType}
                label="Billing"
                onChange={(e) => handleFilterChange('billingType', e.target.value)}
              >
                <MenuItem value="">All Billing</MenuItem>
                <MenuItem value="contract">Contract-Based</MenuItem>
                <MenuItem value="hourly">Hourly</MenuItem>
              </Select>
            </FormControl>
          </Grid>
          <Grid item xs={6} sm={3} md={2}>
            <FormControl fullWidth size="small">
              <InputLabel>Status</InputLabel>
              <Select
                value={filters.status}
                label="Status"
                onChange={(e) => handleFilterChange('status', e.target.value)}
              >
                <MenuItem value="">All Status</MenuItem>
                <MenuItem value="pending">Pending</MenuItem>
                <MenuItem value="in_progress">In Progress</MenuItem>
                <MenuItem value="completed">Completed</MenuItem>
                <MenuItem value="cancelled">Cancelled</MenuItem>
              </Select>
            </FormControl>
          </Grid>
          <Grid item xs={6} sm={3} md={3}>
            <FormControl fullWidth size="small">
              <InputLabel>Payment</InputLabel>
              <Select
                value={filters.paymentStatus}
                label="Payment"
                onChange={(e) => handleFilterChange('paymentStatus', e.target.value)}
              >
                <MenuItem value="">All Payments</MenuItem>
                <MenuItem value="pending">Pending Payment</MenuItem>
                <MenuItem value="paid">Paid</MenuItem>
              </Select>
            </FormControl>
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <FormControl fullWidth size="small">
              <InputLabel>Scheduled By</InputLabel>
              <Select
                value={filters.scheduledBy}
                label="Scheduled By"
                onChange={(e) => handleFilterChange('scheduledBy', e.target.value)}
              >
                <MenuItem value="">Anyone</MenuItem>
                {allUsers.map(u => (
                  <MenuItem key={u._id} value={u._id}>{u.name}</MenuItem>
                ))}
              </Select>
            </FormControl>
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <Autocomplete
              freeSolo
              options={subcategoryOptions}
              value={filters.subcategory || ''}
              onChange={(e, newValue) => handleFilterChange('subcategory', newValue || '')}
              onInputChange={(e, newInputValue) => handleFilterChange('subcategory', newInputValue || '')}
              renderInput={(params) => (
                <TextField {...params} label="Service Category" fullWidth size="small" />
              )}
            />
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <TextField
              label="Search notes / pending items"
              value={filters.observations}
              onChange={(e) => handleFilterChange('observations', e.target.value)}
              fullWidth
              size="small"
            />
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <FormControl fullWidth size="small">
              <InputLabel>Pending Items</InputLabel>
              <Select
                value={filters.hasPendingItems}
                label="Pending Items"
                onChange={(e) => handleFilterChange('hasPendingItems', e.target.value)}
              >
                <MenuItem value="">All Records</MenuItem>
                <MenuItem value="true">Has Pending Items</MenuItem>
              </Select>
            </FormControl>
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <DatePicker
              label="Start Date"
              value={filters.startDate}
              onChange={(newValue) => handleFilterChange('startDate', newValue)}
              slotProps={{ textField: { fullWidth: true, size: 'small' } }}
            />
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <DatePicker
              label="End Date"
              value={filters.endDate}
              onChange={(newValue) => handleFilterChange('endDate', newValue)}
              slotProps={{ textField: { fullWidth: true, size: 'small' } }}
            />
          </Grid>
          <Grid item xs={6} sm={3} md={2}>
            <Button variant="outlined" size="small" onClick={() => applyWeek(new Date())} fullWidth>
              This Week{weekRangeLabel ? `: ${weekRangeLabel}` : ''}
            </Button>
          </Grid>
          <Grid item xs={3} sm={1.5} md={1}>
            <Button
              variant="outlined"
              size="small"
              onClick={() => {
                const prev = new Date(weekAnchorDate);
                prev.setDate(prev.getDate() - 7);
                applyWeek(prev);
              }}
              fullWidth
            >
              Prev
            </Button>
          </Grid>
          <Grid item xs={3} sm={1.5} md={1}>
            <Button
              variant="outlined"
              size="small"
              onClick={() => {
                const next = new Date(weekAnchorDate);
                next.setDate(next.getDate() + 7);
                applyWeek(next);
              }}
              fullWidth
            >
              Next
            </Button>
          </Grid>
          <Grid item xs={12} sm={6} md={2}>
            <Button variant="text" size="small" onClick={handleResetFilters} fullWidth>
              Reset Filters
            </Button>
          </Grid>
        </Grid>
      </Paper>

      <Accordion sx={{ mb: 3 }}>
        <AccordionSummary expandIcon={<ExpandMoreIcon />}>
          <Typography variant="subtitle1">Color Settings</Typography>
        </AccordionSummary>
        <AccordionDetails>
          <Grid container spacing={2} alignItems="center">
            <Grid item xs={12} md={6}>
              <Typography variant="subtitle2" sx={{ mb: 1 }}>Job Status</Typography>
              <Grid container spacing={2}>
                <Grid item xs={12} sm={6}>
                  <TextField
                    fullWidth size="small" label="Pending" type="color"
                    value={colorSettings.status.pending}
                    onChange={(e) => setColorSettings(prev => ({ ...prev, status: { ...prev.status, pending: e.target.value } }))}
                    InputLabelProps={{ shrink: true }}
                  />
                </Grid>
                <Grid item xs={12} sm={6}>
                  <TextField
                    fullWidth size="small" label="In Progress" type="color"
                    value={colorSettings.status.in_progress}
                    onChange={(e) => setColorSettings(prev => ({ ...prev, status: { ...prev.status, in_progress: e.target.value } }))}
                    InputLabelProps={{ shrink: true }}
                  />
                </Grid>
                <Grid item xs={12} sm={6}>
                  <TextField
                    fullWidth size="small" label="Completed" type="color"
                    value={colorSettings.status.completed}
                    onChange={(e) => setColorSettings(prev => ({ ...prev, status: { ...prev.status, completed: e.target.value } }))}
                    InputLabelProps={{ shrink: true }}
                  />
                </Grid>
                <Grid item xs={12} sm={6}>
                  <TextField
                    fullWidth size="small" label="Cancelled" type="color"
                    value={colorSettings.status.cancelled}
                    onChange={(e) => setColorSettings(prev => ({ ...prev, status: { ...prev.status, cancelled: e.target.value } }))}
                    InputLabelProps={{ shrink: true }}
                  />
                </Grid>
              </Grid>
            </Grid>

            <Grid item xs={12} md={6}>
              <Typography variant="subtitle2" sx={{ mb: 1 }}>Payment Status</Typography>
              <Grid container spacing={2}>
                <Grid item xs={12} sm={6}>
                  <TextField
                    fullWidth size="small" label="Pending Payment" type="color"
                    value={colorSettings.payment.pending}
                    onChange={(e) => setColorSettings(prev => ({ ...prev, payment: { ...prev.payment, pending: e.target.value } }))}
                    InputLabelProps={{ shrink: true }}
                  />
                </Grid>
                <Grid item xs={12} sm={6}>
                  <TextField
                    fullWidth size="small" label="Paid" type="color"
                    value={colorSettings.payment.paid}
                    onChange={(e) => setColorSettings(prev => ({ ...prev, payment: { ...prev.payment, paid: e.target.value } }))}
                    InputLabelProps={{ shrink: true }}
                  />
                </Grid>
              </Grid>
            </Grid>

            <Grid item xs={12}>
              <Box sx={{ display: 'flex', gap: 2, justifyContent: 'flex-end' }}>
                <Button variant="outlined" onClick={() => setColorSettings(defaultColorSettings)}>
                  Reset Colors
                </Button>
              </Box>
            </Grid>
          </Grid>
        </AccordionDetails>
      </Accordion>

      <Paper sx={{ p: 2 }}>
        <CreateCleaningJobForm />
        <CleaningJobsList filters={filters} colorSettings={colorSettings} />
      </Paper>
    </Box>
  );
};

export default GeneralCleaningPage;
