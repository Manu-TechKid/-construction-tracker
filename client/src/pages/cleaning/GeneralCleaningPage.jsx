import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  FormControl,
  Grid,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Tab,
  Tabs,
  TextField,
  Typography,
} from '@mui/material';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import { Flag as FlagIcon } from '@mui/icons-material';
import BuildingSelector from '../../components/common/BuildingSelector';
import CleaningJobsList from '../../components/cleaning/CleaningJobsList';
import CreateCleaningJobForm from '../../components/cleaning/CreateCleaningJobForm';
import CleaningHistoryTab from '../../components/cleaning/CleaningHistoryTab';
import CleaningReportsTab from '../../components/cleaning/CleaningReportsTab';
import { useBuildingContext } from '../../contexts/BuildingContext';
import { useGetCleaningJobsQuery } from '../../features/cleaning/cleaningJobsApiSlice';
import { CLEANING_TYPE_OPTIONS, money } from '../../components/cleaning/cleaningConstants';

const GeneralCleaningPage = () => {
  const { selectedBuilding } = useBuildingContext();
  const [activeTab, setActiveTab] = useState(0);
  const [filters, setFilters] = useState({
    buildingId: '',
    unit: '',
    startDate: null,
    endDate: null,
    paymentStatus: '',
    status: '',
    cleaningType: '',
    serviceFrequency: '',
    billingType: '',
    hasPendingItems: '',
    observations: '',
  });

  const { data: summaryData } = useGetCleaningJobsQuery(filters);

  const stats = useMemo(() => {
    const jobs = summaryData?.data?.cleaningJobs || [];
    return {
      total: jobs.length,
      openPending: jobs.filter(j => j.hasPendingAlert).length,
      rooms: jobs.reduce((sum, j) => sum + (Number(j.roomsCleaned) || 0), 0),
      totalBilled: jobs.reduce((sum, j) => sum + (Number(j.clientBilling?.billedAmount ?? j.price) || 0), 0),
      totalProfit: jobs.reduce((sum, j) => sum + (Number(j.clientBilling?.estimatedProfit) || 0), 0),
    };
  }, [summaryData]);

  useEffect(() => {
    if (!filters.buildingId && selectedBuilding?._id) {
      setFilters(prev => ({ ...prev, buildingId: selectedBuilding._id }));
    }
  }, [selectedBuilding, filters.buildingId]);

  const handleFilterChange = (name, value) => setFilters(prev => ({ ...prev, [name]: value }));
  const handleResetFilters = () =>
    setFilters({
      buildingId: '',
      unit: '',
      startDate: null,
      endDate: null,
      paymentStatus: '',
      status: '',
      cleaningType: '',
      serviceFrequency: '',
      billingType: '',
      hasPendingItems: '',
      observations: '',
    });

  const pendingFilters = useMemo(() => ({ ...filters, hasPendingItems: 'true' }), [filters]);

  return (
    <Box sx={{ p: { xs: 1.5, sm: 3 } }}>
      <Typography variant="h4" component="h1" gutterBottom>
        DSJ Cleaning Control & Tracking
      </Typography>

      {/* Top KPI Cards */}
      <Grid container spacing={2} sx={{ mb: 2 }}>
        <Grid item xs={6} md={2.4}>
          <Card variant="outlined"><CardContent sx={{ py: 1.5 }}>
            <Typography variant="caption" color="text.secondary">Total Services</Typography>
            <Typography variant="h4">{stats.total}</Typography>
          </CardContent></Card>
        </Grid>
        <Grid item xs={6} md={2.4}>
          <Card
            variant="outlined"
            sx={{ cursor: 'pointer', borderColor: stats.openPending > 0 ? 'error.main' : undefined, bgcolor: stats.openPending > 0 ? 'rgba(211,47,47,0.06)' : undefined }}
            onClick={() => setActiveTab(1)}
          >
            <CardContent sx={{ py: 1.5 }}>
              <Typography variant="caption" color={stats.openPending > 0 ? 'error.main' : 'text.secondary'}>
                Open / Pending (RED)
              </Typography>
              <Typography variant="h4" color={stats.openPending > 0 ? 'error.main' : 'text.primary'}>
                {stats.openPending}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={6} md={2.4}>
          <Card variant="outlined"><CardContent sx={{ py: 1.5 }}>
            <Typography variant="caption" color="text.secondary">Rooms Cleaned</Typography>
            <Typography variant="h4" color="info.main">{stats.rooms}</Typography>
          </CardContent></Card>
        </Grid>
        <Grid item xs={6} md={2.4}>
          <Card variant="outlined"><CardContent sx={{ py: 1.5 }}>
            <Typography variant="caption" color="text.secondary">Total Billed</Typography>
            <Typography variant="h5" color="primary.main">{money(stats.totalBilled)}</Typography>
          </CardContent></Card>
        </Grid>
        <Grid item xs={12} md={2.4}>
          <Card variant="outlined"><CardContent sx={{ py: 1.5 }}>
            <Typography variant="caption" color="text.secondary">Est. DSJ Profit</Typography>
            <Typography variant="h5" color={stats.totalProfit >= 0 ? 'success.main' : 'error.main'}>
              {money(stats.totalProfit)}
            </Typography>
          </CardContent></Card>
        </Grid>
      </Grid>

      {stats.openPending > 0 && (
        <Alert
          severity="error"
          icon={<FlagIcon />}
          sx={{ mb: 2 }}
          action={
            <Button color="inherit" size="small" variant="outlined" onClick={() => setActiveTab(1)}>
              View Open Apartments
            </Button>
          }
        >
          <strong>{stats.openPending} apartment{stats.openPending === 1 ? '' : 's'}</strong> remain <strong>OPEN (RED ALERT)</strong> with incomplete tasks or scheduled touch-up / painting return visits.
        </Alert>
      )}

      {/* Main 4-Tab Hub */}
      <Paper variant="outlined" sx={{ mb: 2 }}>
        <Tabs value={activeTab} onChange={(e, v) => setActiveTab(v)} variant="scrollable" scrollButtons="auto">
          <Tab label="Services & Records" />
          <Tab label={<Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>Pending & Return Visits {stats.openPending > 0 && <Chip size="small" color="error" label={stats.openPending} />}</Box>} />
          <Tab label="Apartment History" />
          <Tab label="Reports (Weekly / Annual)" />
        </Tabs>
      </Paper>

      {(activeTab === 0 || activeTab === 1) && (
        <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
          <Grid container spacing={2} alignItems="center">
            <Grid item xs={12} sm={4} md={3}>
              <BuildingSelector value={filters.buildingId} onChange={(e) => handleFilterChange('buildingId', e.target.value)} size="small" />
            </Grid>
            <Grid item xs={6} sm={4} md={2}>
              <TextField fullWidth size="small" label="Unit / Apt" value={filters.unit} onChange={(e) => handleFilterChange('unit', e.target.value)} />
            </Grid>
            <Grid item xs={6} sm={4} md={2}>
              <FormControl fullWidth size="small">
                <InputLabel>Cleaning Type</InputLabel>
                <Select value={filters.cleaningType} label="Cleaning Type" onChange={(e) => handleFilterChange('cleaningType', e.target.value)}>
                  <MenuItem value="">All Types</MenuItem>
                  {CLEANING_TYPE_OPTIONS.map(o => <MenuItem key={o.value} value={o.value}>{o.label}</MenuItem>)}
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={6} sm={4} md={2}>
              <FormControl fullWidth size="small">
                <InputLabel>Frequency</InputLabel>
                <Select value={filters.serviceFrequency} label="Frequency" onChange={(e) => handleFilterChange('serviceFrequency', e.target.value)}>
                  <MenuItem value="">All</MenuItem>
                  <MenuItem value="one_time">One-Time</MenuItem>
                  <MenuItem value="recurring">Recurring</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={6} sm={4} md={3}>
              <TextField fullWidth size="small" label="Search #, notes, pending..." value={filters.observations} onChange={(e) => handleFilterChange('observations', e.target.value)} />
            </Grid>
            <Grid item xs={6} sm={4} md={2.5}>
              <DatePicker label="Start Date" value={filters.startDate} onChange={(v) => handleFilterChange('startDate', v)} slotProps={{ textField: { fullWidth: true, size: 'small' } }} />
            </Grid>
            <Grid item xs={6} sm={4} md={2.5}>
              <DatePicker label="End Date" value={filters.endDate} onChange={(v) => handleFilterChange('endDate', v)} slotProps={{ textField: { fullWidth: true, size: 'small' } }} />
            </Grid>
            <Grid item xs={6} sm={4} md={2}>
              <FormControl fullWidth size="small">
                <InputLabel>Status</InputLabel>
                <Select value={filters.status} label="Status" onChange={(e) => handleFilterChange('status', e.target.value)}>
                  <MenuItem value="">All</MenuItem>
                  <MenuItem value="pending">Pending</MenuItem>
                  <MenuItem value="in_progress">In Progress</MenuItem>
                  <MenuItem value="completed">Completed</MenuItem>
                  <MenuItem value="cancelled">Cancelled</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={6} sm={4} md={2}>
              <Button fullWidth variant="text" onClick={handleResetFilters}>Reset Filters</Button>
            </Grid>
          </Grid>
        </Paper>
      )}

      {activeTab === 0 && (
        <Paper sx={{ p: 2 }}>
          <CreateCleaningJobForm />
          <CleaningJobsList filters={filters} />
        </Paper>
      )}

      {activeTab === 1 && (
        <Paper sx={{ p: 2 }}>
          <Alert severity="error" sx={{ mb: 2 }}>
            Apartments stay <strong>OPEN</strong> and highlighted in <strong>RED</strong> until all flagged checklist tasks and scheduled return visits are resolved and validated by a supervisor.
          </Alert>
          <CleaningJobsList filters={pendingFilters} />
        </Paper>
      )}

      {activeTab === 2 && (
        <Paper sx={{ p: 2 }}>
          <CleaningHistoryTab defaultBuildingId={filters.buildingId} />
        </Paper>
      )}

      {activeTab === 3 && (
        <Paper sx={{ p: 2 }}>
          <CleaningReportsTab />
        </Paper>
      )}
    </Box>
  );
};

export default GeneralCleaningPage;
