import React, { useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  FormControl,
  FormControlLabel,
  Grid,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Stack,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import { Flag as FlagIcon, Search as SearchIcon } from '@mui/icons-material';
import BuildingSelector from '../common/BuildingSelector';
import { useGetApartmentHistoryQuery } from '../../features/cleaning/cleaningJobsApiSlice';
import { safeFormatDate } from '../../utils/dateUtils';
import { CLEANING_TYPE_OPTIONS, getCleaningTypeMeta, money } from './cleaningConstants';

const MONTHS = [
  { value: '', label: 'All Months' },
  { value: '1', label: 'January' },
  { value: '2', label: 'February' },
  { value: '3', label: 'March' },
  { value: '4', label: 'April' },
  { value: '5', label: 'May' },
  { value: '6', label: 'June' },
  { value: '7', label: 'July' },
  { value: '8', label: 'August' },
  { value: '9', label: 'September' },
  { value: '10', label: 'October' },
  { value: '11', label: 'November' },
  { value: '12', label: 'December' },
];

const CleaningHistoryTab = ({ defaultBuildingId = '' }) => {
  const currentYear = new Date().getFullYear();
  const [buildingId, setBuildingId] = useState(defaultBuildingId);
  const [unit, setUnit] = useState('');
  const [year, setYear] = useState(String(currentYear));
  const [month, setMonth] = useState('');
  const [allHistory, setAllHistory] = useState(false);

  const { data, isFetching, error } = useGetApartmentHistoryQuery(
    { buildingId, unit, year: allHistory ? '' : year, month: allHistory ? '' : month, allHistory: allHistory ? 'true' : '' },
    { skip: !buildingId }
  );

  const history = data?.data;
  const years = Array.from({ length: 6 }, (_, i) => String(currentYear - i));

  return (
    <Box>
      <Paper variant="outlined" sx={{ p: 2, mb: 3 }}>
        <Typography variant="subtitle1" fontWeight={600} gutterBottom>
          Permanent Apartment History (e.g., Building A / Unit 503)
        </Typography>
        <Grid container spacing={2} alignItems="center">
          <Grid item xs={12} sm={4} md={3}>
            <BuildingSelector value={buildingId} onChange={(e) => setBuildingId(e.target.value)} size="small" />
          </Grid>
          <Grid item xs={12} sm={4} md={2}>
            <TextField
              fullWidth
              size="small"
              label="Unit / Apt"
              placeholder="e.g. 503 (blank = all)"
              value={unit}
              onChange={(e) => setUnit(e.target.value)}
            />
          </Grid>
          <Grid item xs={6} sm={2} md={2}>
            <FormControl fullWidth size="small" disabled={allHistory}>
              <InputLabel>Year</InputLabel>
              <Select value={year} label="Year" onChange={(e) => setYear(e.target.value)}>
                {years.map(y => <MenuItem key={y} value={y}>{y}</MenuItem>)}
              </Select>
            </FormControl>
          </Grid>
          <Grid item xs={6} sm={2} md={2}>
            <FormControl fullWidth size="small" disabled={allHistory}>
              <InputLabel>Month</InputLabel>
              <Select value={month} label="Month" onChange={(e) => setMonth(e.target.value)}>
                {MONTHS.map(m => <MenuItem key={m.value || 'all'} value={m.value}>{m.label}</MenuItem>)}
              </Select>
            </FormControl>
          </Grid>
          <Grid item xs={12} md={3}>
            <FormControlLabel
              control={<Switch checked={allHistory} onChange={(e) => setAllHistory(e.target.checked)} />}
              label="Full History (All Years)"
            />
          </Grid>
        </Grid>
      </Paper>

      {!buildingId ? (
        <Alert severity="info" icon={<SearchIcon />}>
          Select a Building / Property (and optionally a Unit number like <strong>503</strong>) to view its permanent cleaning history, counts by service type, and empty months.
        </Alert>
      ) : isFetching ? (
        <Box sx={{ py: 4, textAlign: 'center' }}><CircularProgress /></Box>
      ) : error ? (
        <Alert severity="error">Failed to load apartment history.</Alert>
      ) : history ? (
        <>
          {/* Summary KPIs */}
          <Grid container spacing={2} sx={{ mb: 2 }}>
            <Grid item xs={6} md={2.4}>
              <Card variant="outlined"><CardContent sx={{ py: 1.5 }}>
                <Typography variant="caption" color="text.secondary">Total Visits</Typography>
                <Typography variant="h4">{history.totalVisits}</Typography>
              </CardContent></Card>
            </Grid>
            <Grid item xs={6} md={2.4}>
              <Card variant="outlined" sx={{ borderColor: history.openPendingCount > 0 ? 'error.main' : undefined }}>
                <CardContent sx={{ py: 1.5 }}>
                  <Typography variant="caption" color="text.secondary">Open Pending</Typography>
                  <Typography variant="h4" color={history.openPendingCount > 0 ? 'error.main' : 'text.primary'}>
                    {history.openPendingCount}
                  </Typography>
                </CardContent>
              </Card>
            </Grid>
            <Grid item xs={6} md={2.4}>
              <Card variant="outlined"><CardContent sx={{ py: 1.5 }}>
                <Typography variant="caption" color="text.secondary">Total Billed</Typography>
                <Typography variant="h5" color="primary.main">{money(history.financialTotals.totalBilled)}</Typography>
              </CardContent></Card>
            </Grid>
            <Grid item xs={6} md={2.4}>
              <Card variant="outlined"><CardContent sx={{ py: 1.5 }}>
                <Typography variant="caption" color="text.secondary">Total DSJ Cost</Typography>
                <Typography variant="h5" color="warning.main">{money(history.financialTotals.totalCost)}</Typography>
              </CardContent></Card>
            </Grid>
            <Grid item xs={6} md={2.4}>
              <Card variant="outlined"><CardContent sx={{ py: 1.5 }}>
                <Typography variant="caption" color="text.secondary">Est. Profit</Typography>
                <Typography variant="h5" color={history.financialTotals.estimatedProfit >= 0 ? 'success.main' : 'error.main'}>
                  {money(history.financialTotals.estimatedProfit)}
                </Typography>
              </CardContent></Card>
            </Grid>
          </Grid>

          {/* Counts by Service Type */}
          <Paper variant="outlined" sx={{ p: 1.5, mb: 3 }}>
            <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap alignItems="center">
              <Typography variant="caption" color="text.secondary" sx={{ mr: 0.5 }}>Visits by Type:</Typography>
              {CLEANING_TYPE_OPTIONS.map(opt => (
                <Chip
                  key={opt.value}
                  size="small"
                  color={opt.color}
                  variant={history.countsByType?.[opt.value] > 0 ? 'filled' : 'outlined'}
                  label={`${opt.label}: ${history.countsByType?.[opt.value] || 0}`}
                />
              ))}
              <Chip
                size="small"
                variant="outlined"
                label={`Hours: ${history.financialTotals.totalHours}h (Return: ${history.financialTotals.totalReturnHours}h)`}
              />
            </Stack>
          </Paper>

          {/* Monthly Breakdown showing explicit 'Sin servicios registrados / No services recorded' */}
          {!allHistory && (
            <Paper variant="outlined" sx={{ mb: 3 }}>
              <Box sx={{ p: 1.5 }}>
                <Typography variant="subtitle2">Monthly Summary — {history.year}</Typography>
              </Box>
              <TableContainer>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>Month</TableCell>
                      <TableCell>Services</TableCell>
                      <TableCell align="right">Billed</TableCell>
                      <TableCell align="right">DSJ Cost</TableCell>
                      <TableCell align="right">Open Pending</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {(history.monthlyBreakdown || []).map(m => (
                      <TableRow key={m.month} sx={{ bgcolor: m.pendingCount > 0 ? 'rgba(211, 47, 47, 0.06)' : (!m.hasServices ? 'action.hover' : undefined) }}>
                        <TableCell><strong>{m.monthName} {m.year}</strong></TableCell>
                        <TableCell>
                          {m.hasServices ? (
                            <Chip size="small" color="primary" label={`${m.count} service${m.count === 1 ? '' : 's'}`} />
                          ) : (
                            <Typography variant="caption" color="text.secondary" fontStyle="italic">
                              Sin servicios registrados / No services recorded
                            </Typography>
                          )}
                        </TableCell>
                        <TableCell align="right">{m.hasServices ? money(m.totalBilled) : '-'}</TableCell>
                        <TableCell align="right">{m.hasServices ? money(m.totalCost) : '-'}</TableCell>
                        <TableCell align="right">
                          {m.pendingCount > 0 ? <Chip size="small" color="error" label={`${m.pendingCount} open`} /> : '-'}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            </Paper>
          )}

          {/* Chronological Visits Detail */}
          <Paper variant="outlined">
            <Box sx={{ p: 1.5 }}>
              <Typography variant="subtitle2">Chronological Service History ({history.jobs.length})</Typography>
            </Box>
            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Service # / Date</TableCell>
                    <TableCell>Unit</TableCell>
                    <TableCell>Type</TableCell>
                    <TableCell>Performed By / Scheduled By</TableCell>
                    <TableCell align="right">Hours</TableCell>
                    <TableCell align="right">Billed</TableCell>
                    <TableCell align="right">Cost</TableCell>
                    <TableCell align="right">Profit</TableCell>
                    <TableCell>Photos / Pending</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {history.jobs.map(job => {
                    const typeMeta = getCleaningTypeMeta(job.cleaningType);
                    const workersLabel = (job.workers || []).map(w => w.name).filter(Boolean).join(', ') || job.worker || '-';
                    return (
                      <TableRow key={job._id} sx={{ bgcolor: job.hasPendingAlert ? 'rgba(211, 47, 47, 0.08)' : undefined }}>
                        <TableCell sx={{ whiteSpace: 'nowrap' }}>
                          <Typography variant="caption" color="text.secondary" display="block">{job.serviceNumber || '-'}</Typography>
                          <Typography variant="body2">{safeFormatDate(job.serviceDate)}</Typography>
                        </TableCell>
                        <TableCell>{job.unit || '-'}</TableCell>
                        <TableCell><Chip size="small" color={typeMeta.color} label={typeMeta.label} /></TableCell>
                        <TableCell>
                          <Typography variant="body2">{workersLabel}</Typography>
                          <Typography variant="caption" color="text.secondary">
                            Sched: {job.scheduledBy?.name || job.scheduledByName || '-'}
                          </Typography>
                        </TableCell>
                        <TableCell align="right">{job.hoursWorked || 0}h</TableCell>
                        <TableCell align="right">{money(job.clientBilling?.billedAmount)}</TableCell>
                        <TableCell align="right">{money(job.dsjCosts?.total)}</TableCell>
                        <TableCell align="right" sx={{ color: (job.clientBilling?.estimatedProfit || 0) >= 0 ? 'success.main' : 'error.main', fontWeight: 600 }}>
                          {money(job.clientBilling?.estimatedProfit)}
                        </TableCell>
                        <TableCell>
                          <Stack direction="row" spacing={0.5} flexWrap="wrap">
                            {job.photos?.length > 0 && <Chip size="small" variant="outlined" label={`${job.photos.length} photo(s)`} />}
                            {job.hasPendingAlert && <Chip size="small" color="error" icon={<FlagIcon />} label="OPEN / PENDING" />}
                          </Stack>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                  {history.jobs.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={9} align="center" sx={{ py: 3 }}>
                        <Typography color="text.secondary" fontStyle="italic">
                          Sin servicios registrados / No services recorded for this period.
                        </Typography>
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </TableContainer>
          </Paper>
        </>
      ) : null}
    </Box>
  );
};

export default CleaningHistoryTab;
