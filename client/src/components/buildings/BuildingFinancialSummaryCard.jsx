import React from 'react';
import {
  Box,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Grid,
  Typography,
} from '@mui/material';
import {
  AccountBalanceWallet as BilledIcon,
  CheckCircle as PaidIcon,
  HourglassEmpty as PendingIcon,
  WarningAmber as OverdueIcon,
} from '@mui/icons-material';
import { useGetBuildingFinancialSummaryQuery } from '../../features/buildings/buildingsApiSlice';

const formatCurrency = (val) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(Number(val || 0));

const MetricCard = ({ label, value, subtitle, icon, color }) => (
  <Card variant="outlined" sx={{ height: '100%', borderLeft: `4px solid`, borderLeftColor: `${color}.main` }}>
    <CardContent sx={{ py: 1.5, '&:last-child': { pb: 1.5 } }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 0.5 }}>
        <Typography variant="caption" color="text.secondary" fontWeight={600}>
          {label}
        </Typography>
        {icon}
      </Box>
      <Typography variant="h6" fontWeight={700} color={`${color}.main`}>
        {value}
      </Typography>
      {subtitle && (
        <Typography variant="caption" color="text.secondary">
          {subtitle}
        </Typography>
      )}
    </CardContent>
  </Card>
);

const BuildingFinancialSummaryCard = ({ buildingId }) => {
  const { data, isLoading, isError } = useGetBuildingFinancialSummaryQuery(buildingId, {
    skip: !buildingId,
  });

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}>
        <CircularProgress size={16} />
        <Typography variant="caption" color="text.secondary">
          Loading property financial summary...
        </Typography>
      </Box>
    );
  }

  if (isError || !data?.data?.summary) {
    return null;
  }

  const { invoices, workOrders, cleaning, purchases } = data.data.summary;

  return (
    <Box sx={{ mb: 2.5 }}>
      <Grid container spacing={2}>
        <Grid item xs={6} md={3}>
          <MetricCard
            label="TOTAL BILLED"
            value={formatCurrency(invoices.totalBilled)}
            subtitle={`${invoices.totalCount} invoice(s)`}
            color="primary"
            icon={<BilledIcon fontSize="small" color="primary" />}
          />
        </Grid>
        <Grid item xs={6} md={3}>
          <MetricCard
            label="PAID TO DATE"
            value={formatCurrency(invoices.totalPaid)}
            subtitle={`${invoices.paidCount} paid`}
            color="success"
            icon={<PaidIcon fontSize="small" color="success" />}
          />
        </Grid>
        <Grid item xs={6} md={3}>
          <MetricCard
            label="OUTSTANDING"
            value={formatCurrency(invoices.totalPending)}
            subtitle={`${invoices.openCount} open / sent`}
            color="warning"
            icon={<PendingIcon fontSize="small" color="warning" />}
          />
        </Grid>
        <Grid item xs={6} md={3}>
          <MetricCard
            label="OVERDUE"
            value={formatCurrency(invoices.totalOverdue)}
            subtitle={`${invoices.overdueCount} overdue`}
            color="error"
            icon={<OverdueIcon fontSize="small" color="error" />}
          />
        </Grid>
      </Grid>

      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mt: 1.5 }}>
        <Chip
          size="small"
          variant="outlined"
          label={`Work Orders: ${workOrders.totalCount} (${workOrders.openCount} open, ${workOrders.completedCount} completed)`}
        />
        <Chip
          size="small"
          variant="outlined"
          color="info"
          label={`Cleaning Jobs: ${cleaning.totalCount} • Profit Est. ${formatCurrency(cleaning.estimatedProfit)}`}
        />
        {purchases && (
          <Chip
            size="small"
            variant="outlined"
            color="secondary"
            label={`Material Purchases (Allocated): ${formatCurrency(purchases.totalAllocated)} (${purchases.purchaseCount})`}
          />
        )}
        {cleaning.pendingAlerts > 0 && (
          <Chip
            size="small"
            color="error"
            label={`${cleaning.pendingAlerts} Pending Cleaning Alert(s)`}
          />
        )}
      </Box>
    </Box>
  );
};

export default BuildingFinancialSummaryCard;
