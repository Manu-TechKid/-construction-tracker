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
  Grid,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Stack,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tabs,
  TextField,
  Typography,
} from '@mui/material';
import { Download as DownloadIcon } from '@mui/icons-material';
import BuildingSelector from '../common/BuildingSelector';
import { useGetCleaningReportsQuery } from '../../features/cleaning/cleaningJobsApiSlice';
import { CLEANING_TYPE_OPTIONS, money } from './cleaningConstants';

const downloadCsv = (filename, headers, rows) => {
  const escape = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const csv = [headers.map(escape).join(','), ...rows.map(r => r.map(escape).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  link.click();
};

const CleaningReportsTab = () => {
  const currentYear = new Date().getFullYear();
  const [period, setPeriod] = useState('annual');
  const [year, setYear] = useState(String(currentYear));
  const [month, setMonth] = useState(String(new Date().getMonth() + 1));
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [buildingId, setBuildingId] = useState('');
  const [subTab, setSubTab] = useState(0);

  const { data, isFetching, error } = useGetCleaningReportsQuery({
    period,
    year,
    month: period === 'monthly' ? month : '',
    startDate: period === 'custom' ? startDate : '',
    endDate: period === 'custom' ? endDate : '',
    buildingId,
  });

  const report = data?.data;
  const dsj = report?.byDSJ;
  const years = Array.from({ length: 6 }, (_, i) => String(currentYear - i));

  const handleExport = () => {
    if (!report) return;
    if (subTab === 1) {
      downloadCsv(
        `cleaning-report-workers-${period}.csv`,
        ['Worker', 'Jobs', 'Total Hours', 'Return Hours', 'Buildings', 'Units', 'Earned', 'Paid', 'Pending Balance'],
        report.byWorker.map(w => [
          w.workerName, w.jobCount, w.totalHours, w.returnHours, w.buildings.join('; '), w.unitsCount,
          w.totalEarned, w.totalPaid, w.pendingBalance,
        ])
      );
    } else if (subTab === 2) {
      downloadCsv(
        `cleaning-report-apartments-${period}.csv`,
        ['Building', 'Unit', 'Visits', 'Open Pending', 'Hours', 'Billed', 'DSJ Cost', 'Est. Profit'],
        report.byApartment.map(a => [
          a.buildingName, a.unit, a.visits, a.pendingVisits, a.totalHours, a.totalBilled, a.totalCost, a.estimatedProfit,
        ])
      );
    } else if (subTab === 3) {
      downloadCsv(
        `cleaning-report-properties-${period}.csv`,
        ['Property', 'Units Serviced', 'Services', 'Open Pending', 'Hours', 'Billed', 'Collected', 'DSJ Cost', 'Est. Profit'],
        report.byProperty.map(p => [
          p.buildingName, p.uniqueUnitsServiced, p.totalServices, p.pendingServices, p.totalHours,
          p.totalBilled, p.totalCollected, p.totalCost, p.estimatedProfit,
        ])
      );
    } else if (dsj) {
      downloadCsv(
        `cleaning-report-dsj-${period}.csv`,
        ['Metric', 'Amount'],
        [
          ['Total Services', dsj.totalServices],
          ['Open Pending Services', dsj.openPendingServices],
          ['Total Hours', dsj.totalHours],
          ['Total Billed', dsj.totalBilled],
          ['Total Collected', dsj.totalCollected],
          ['Pending Receivable', dsj.pendingReceivable],
          ['Labor Cost', dsj.totalLabor],
          ['Materials Cost', dsj.totalMaterials],
          ['Transport Cost', dsj.totalTransport],
          ['Subcontract Cost', dsj.totalSubcontract],
          ['Return Visit Cost', dsj.totalReturnVisitCost],
          ['Other Costs', dsj.totalOtherCost],
          ['Total DSJ Cost', dsj.totalCost],
          ['Estimated Profit', dsj.estimatedProfit],
        ]
      );
    }
  };

  return (
    <Box>
      <Paper variant="outlined" sx={{ p: 2, mb: 3 }}>
        <Grid container spacing={2} alignItems="center">
          <Grid item xs={6} sm={3} md={2}>
            <FormControl fullWidth size="small">
              <InputLabel>Period</InputLabel>
              <Select value={period} label="Period" onChange={(e) => setPeriod(e.target.value)}>
                <MenuItem value="weekly">This Week</MenuItem>
                <MenuItem value="monthly">Monthly</MenuItem>
                <MenuItem value="annual">Annual</MenuItem>
                <MenuItem value="custom">Custom Range</MenuItem>
              </Select>
            </FormControl>
          </Grid>
          {(period === 'annual' || period === 'monthly') && (
            <Grid item xs={6} sm={3} md={2}>
              <FormControl fullWidth size="small">
                <InputLabel>Year</InputLabel>
                <Select value={year} label="Year" onChange={(e) => setYear(e.target.value)}>
                  {years.map(y => <MenuItem key={y} value={y}>{y}</MenuItem>)}
                </Select>
              </FormControl>
            </Grid>
          )}
          {period === 'monthly' && (
            <Grid item xs={6} sm={3} md={2}>
              <FormControl fullWidth size="small">
                <InputLabel>Month</InputLabel>
                <Select value={month} label="Month" onChange={(e) => setMonth(e.target.value)}>
                  {Array.from({ length: 12 }, (_, i) => (
                    <MenuItem key={i + 1} value={String(i + 1)}>
                      {new Date(2026, i, 1).toLocaleString('en-US', { month: 'long' })}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
          )}
          {period === 'custom' && (
            <>
              <Grid item xs={6} sm={3} md={2}>
                <TextField fullWidth size="small" type="date" label="Start" InputLabelProps={{ shrink: true }} value={startDate} onChange={(e) => setStartDate(e.target.value)} />
              </Grid>
              <Grid item xs={6} sm={3} md={2}>
                <TextField fullWidth size="small" type="date" label="End" InputLabelProps={{ shrink: true }} value={endDate} onChange={(e) => setEndDate(e.target.value)} />
              </Grid>
            </>
          )}
          <Grid item xs={12} sm={4} md={3}>
            <BuildingSelector value={buildingId} onChange={(e) => setBuildingId(e.target.value)} size="small" />
          </Grid>
          <Grid item xs={12} sm="auto">
            <Button variant="outlined" startIcon={<DownloadIcon />} onClick={handleExport} disabled={!report}>
              Export CSV
            </Button>
          </Grid>
        </Grid>
      </Paper>

      {isFetching ? (
        <Box sx={{ py: 4, textAlign: 'center' }}><CircularProgress /></Box>
      ) : error ? (
        <Alert severity="error">Failed to load cleaning reports.</Alert>
      ) : report ? (
        <>
          <Tabs value={subTab} onChange={(e, v) => setSubTab(v)} sx={{ mb: 2 }} variant="scrollable" scrollButtons="auto">
            <Tab label="By DSJ (Financial)" />
            <Tab label={`By Worker (${report.byWorker.length})`} />
            <Tab label={`By Apartment (${report.byApartment.length})`} />
            <Tab label={`By Property (${report.byProperty.length})`} />
          </Tabs>

          {subTab === 0 && dsj && (
            <Box>
              <Grid container spacing={2} sx={{ mb: 2 }}>
                <Grid item xs={6} md={3}><Card variant="outlined"><CardContent>
                  <Typography variant="caption" color="text.secondary">Total Billed</Typography>
                  <Typography variant="h4" color="primary.main">{money(dsj.totalBilled)}</Typography>
                </CardContent></Card></Grid>
                <Grid item xs={6} md={3}><Card variant="outlined"><CardContent>
                  <Typography variant="caption" color="text.secondary">Collected / Receivable</Typography>
                  <Typography variant="h5" color="success.main">{money(dsj.totalCollected)}</Typography>
                  <Typography variant="caption" color="warning.main">Pending: {money(dsj.pendingReceivable)}</Typography>
                </CardContent></Card></Grid>
                <Grid item xs={6} md={3}><Card variant="outlined"><CardContent>
                  <Typography variant="caption" color="text.secondary">Total DSJ Costs</Typography>
                  <Typography variant="h4" color="warning.main">{money(dsj.totalCost)}</Typography>
                </CardContent></Card></Grid>
                <Grid item xs={6} md={3}><Card variant="outlined" sx={{ borderColor: dsj.estimatedProfit >= 0 ? 'success.main' : 'error.main' }}><CardContent>
                  <Typography variant="caption" color="text.secondary">Estimated DSJ Profit</Typography>
                  <Typography variant="h4" color={dsj.estimatedProfit >= 0 ? 'success.main' : 'error.main'}>
                    {money(dsj.estimatedProfit)}
                  </Typography>
                </CardContent></Card></Grid>
              </Grid>

              <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
                <Typography variant="subtitle2" gutterBottom>Expense Breakdown</Typography>
                <Grid container spacing={2}>
                  <Grid item xs={6} sm={4} md={2}><Typography variant="caption" color="text.secondary">Labor</Typography><Typography variant="h6">{money(dsj.totalLabor)}</Typography></Grid>
                  <Grid item xs={6} sm={4} md={2}><Typography variant="caption" color="text.secondary">Materials</Typography><Typography variant="h6">{money(dsj.totalMaterials)}</Typography></Grid>
                  <Grid item xs={6} sm={4} md={2}><Typography variant="caption" color="text.secondary">Transport</Typography><Typography variant="h6">{money(dsj.totalTransport)}</Typography></Grid>
                  <Grid item xs={6} sm={4} md={2}><Typography variant="caption" color="text.secondary">Subcontract</Typography><Typography variant="h6">{money(dsj.totalSubcontract)}</Typography></Grid>
                  <Grid item xs={6} sm={4} md={2}><Typography variant="caption" color="text.secondary">Return Visits</Typography><Typography variant="h6">{money(dsj.totalReturnVisitCost)}</Typography></Grid>
                  <Grid item xs={6} sm={4} md={2}><Typography variant="caption" color="text.secondary">Other</Typography><Typography variant="h6">{money(dsj.totalOtherCost)}</Typography></Grid>
                </Grid>
              </Paper>

              <Paper variant="outlined" sx={{ p: 2 }}>
                <Typography variant="subtitle2" gutterBottom>Services by Cleaning Type ({dsj.totalServices} total, {dsj.openPendingServices} open red alerts, {dsj.totalHours}h)</Typography>
                <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                  {CLEANING_TYPE_OPTIONS.map(opt => (
                    <Chip key={opt.value} color={opt.color} label={`${opt.label}: ${dsj.byType?.[opt.value] || 0}`} />
                  ))}
                </Stack>
              </Paper>
            </Box>
          )}

          {subTab === 1 && (
            <TableContainer component={Paper} variant="outlined">
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Worker</TableCell>
                    <TableCell align="right">Jobs</TableCell>
                    <TableCell align="right">Total Hours</TableCell>
                    <TableCell align="right">Return Hrs</TableCell>
                    <TableCell>Buildings / Units</TableCell>
                    <TableCell align="right">Earned</TableCell>
                    <TableCell align="right">Paid</TableCell>
                    <TableCell align="right">Pending Balance</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {report.byWorker.map(w => (
                    <TableRow key={w.workerId} hover>
                      <TableCell><strong>{w.workerName}</strong></TableCell>
                      <TableCell align="right">{w.jobCount}</TableCell>
                      <TableCell align="right">{w.totalHours}h</TableCell>
                      <TableCell align="right">{w.returnHours}h</TableCell>
                      <TableCell>{w.buildings.join(', ')} ({w.unitsCount} unit{w.unitsCount === 1 ? '' : 's'})</TableCell>
                      <TableCell align="right">{money(w.totalEarned)}</TableCell>
                      <TableCell align="right" sx={{ color: 'success.main' }}>{money(w.totalPaid)}</TableCell>
                      <TableCell align="right" sx={{ color: w.pendingBalance > 0 ? 'error.main' : 'text.primary', fontWeight: 600 }}>
                        {money(w.pendingBalance)}
                      </TableCell>
                    </TableRow>
                  ))}
                  {report.byWorker.length === 0 && (
                    <TableRow><TableCell colSpan={8} align="center" sx={{ py: 3 }}>No data for this period.</TableCell></TableRow>
                  )}
                </TableBody>
              </Table>
            </TableContainer>
          )}

          {subTab === 2 && (
            <TableContainer component={Paper} variant="outlined">
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Building</TableCell>
                    <TableCell>Unit</TableCell>
                    <TableCell align="right">Visits</TableCell>
                    <TableCell align="right">Open Pending</TableCell>
                    <TableCell align="right">Hours</TableCell>
                    <TableCell align="right">Billed</TableCell>
                    <TableCell align="right">DSJ Cost</TableCell>
                    <TableCell align="right">Est. Profit</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {report.byApartment.map((a, idx) => (
                    <TableRow key={idx} sx={{ bgcolor: a.pendingVisits > 0 ? 'rgba(211, 47, 47, 0.06)' : undefined }}>
                      <TableCell>{a.buildingName}</TableCell>
                      <TableCell><strong>{a.unit}</strong></TableCell>
                      <TableCell align="right">{a.visits}</TableCell>
                      <TableCell align="right">{a.pendingVisits > 0 ? <Chip size="small" color="error" label={a.pendingVisits} /> : 0}</TableCell>
                      <TableCell align="right">{a.totalHours}h</TableCell>
                      <TableCell align="right">{money(a.totalBilled)}</TableCell>
                      <TableCell align="right">{money(a.totalCost)}</TableCell>
                      <TableCell align="right" sx={{ fontWeight: 600, color: a.estimatedProfit >= 0 ? 'success.main' : 'error.main' }}>
                        {money(a.estimatedProfit)}
                      </TableCell>
                    </TableRow>
                  ))}
                  {report.byApartment.length === 0 && (
                    <TableRow><TableCell colSpan={8} align="center" sx={{ py: 3 }}>No data for this period.</TableCell></TableRow>
                  )}
                </TableBody>
              </Table>
            </TableContainer>
          )}

          {subTab === 3 && (
            <TableContainer component={Paper} variant="outlined">
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Property / Building</TableCell>
                    <TableCell align="right">Units Serviced</TableCell>
                    <TableCell align="right">Services</TableCell>
                    <TableCell align="right">Open Pending</TableCell>
                    <TableCell align="right">Hours</TableCell>
                    <TableCell align="right">Billed</TableCell>
                    <TableCell align="right">Collected</TableCell>
                    <TableCell align="right">DSJ Cost</TableCell>
                    <TableCell align="right">Est. Profit</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {report.byProperty.map(p => (
                    <TableRow key={p.buildingId} hover>
                      <TableCell><strong>{p.buildingName}</strong></TableCell>
                      <TableCell align="right">{p.uniqueUnitsServiced}</TableCell>
                      <TableCell align="right">{p.totalServices}</TableCell>
                      <TableCell align="right">{p.pendingServices > 0 ? <Chip size="small" color="error" label={p.pendingServices} /> : 0}</TableCell>
                      <TableCell align="right">{p.totalHours}h</TableCell>
                      <TableCell align="right">{money(p.totalBilled)}</TableCell>
                      <TableCell align="right" sx={{ color: 'success.main' }}>{money(p.totalCollected)}</TableCell>
                      <TableCell align="right">{money(p.totalCost)}</TableCell>
                      <TableCell align="right" sx={{ fontWeight: 600, color: p.estimatedProfit >= 0 ? 'success.main' : 'error.main' }}>
                        {money(p.estimatedProfit)}
                      </TableCell>
                    </TableRow>
                  ))}
                  {report.byProperty.length === 0 && (
                    <TableRow><TableCell colSpan={9} align="center" sx={{ py: 3 }}>No data for this period.</TableCell></TableRow>
                  )}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </>
      ) : null}
    </Box>
  );
};

export default CleaningReportsTab;
