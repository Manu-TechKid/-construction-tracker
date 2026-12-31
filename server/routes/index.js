const express = require('express');
const router = express.Router();

// Import route modules
const authRoutes = require('./authRoutes');
const buildingRoutes = require('./buildingRoutes');
const workOrderRoutes = require('./workOrderRoutes');
const userRoutes = require('./userRoutes');
const reminderRoutes = require('./reminderRoutes');
const invoiceRoutes = require('./invoiceRoutes');
const scheduleRoutes = require('./scheduleRoutes');
const noteRoutes = require('./noteRoutes');
const setupRoutes = require('./setupRoutes');
const workerScheduleRoutes = require('./workerScheduleRoutes');
const uploadRoutes = require('./uploadRoutes');
const photoRoutes = require('./photoRoutes');
const timeTrackingRoutes = require('./timeTrackingRoutes');
const workLogRoutes = require('./workLogRoutes');
const employmentRoutes = require('./employmentRoutes');
const projectEstimateRoutes = require('./projectEstimateRoutes');
const searchRoutes = require('./searchRoutes');
const analyticsRoutes = require('./analyticsRoutes');
const clientPricingRoutes = require('./clientPricing');
const callLogRoutes = require('./callLogRoutes');
const timeLogRoutes = require('./timeLogRoutes');
const reportRoutes = require('./reportRoutes');
const activityLogRoutes = require('./activityLogRoutes');
const workContactRoutes = require('./workContactRoutes');
const skillRoutes = require('./skillRoutes');
const cleaningJobRoutes = require('./cleaningJobRoutes');
const vendorRoutes = require('./vendorRoutes');
const checkRoutes = require('./checkRoutes');
const employeeProfileRoutes = require('./employeeProfileRoutes');
const payStubRoutes = require('./payStubRoutes');
const buildingActivityLogRoutes = require('./buildingActivityLogRoutes');
const managementCompanyRoutes = require('./managementCompanyRoutes');
const purchaseRoutes = require('./purchaseRoutes');
const materialInventoryRoutes = require('./materialInventoryRoutes');
const staffApplicationRoutes = require('./staffApplicationRoutes');

// API routes
router.use('/auth', authRoutes);
router.use('/buildings', buildingRoutes);
router.use('/work-orders', workOrderRoutes);
router.use('/users', userRoutes);
router.use('/reminders', reminderRoutes);
router.use('/invoices', invoiceRoutes);
router.use('/schedules', scheduleRoutes);
router.use('/notes', noteRoutes);
router.use('/setup', setupRoutes);
router.use('/worker-schedules', workerScheduleRoutes);
router.use('/uploads', uploadRoutes);
router.use('/photos', photoRoutes);
router.use('/time-tracking', timeTrackingRoutes);
router.use('/work-logs', workLogRoutes);
router.use('/employment', employmentRoutes);
router.use('/project-estimates', projectEstimateRoutes);
router.use('/search', searchRoutes);
router.use('/analytics', analyticsRoutes);
router.use('/client-pricing', clientPricingRoutes);
router.use('/calls', callLogRoutes);
router.use('/time-logs', timeLogRoutes);
router.use('/reports', reportRoutes);
router.use('/activity-log', activityLogRoutes);
router.use('/work-contacts', workContactRoutes);
router.use('/skills', skillRoutes);
router.use('/cleaning-jobs', cleaningJobRoutes);
router.use('/vendors', vendorRoutes);
router.use('/checks', checkRoutes);
router.use('/employee-profiles', employeeProfileRoutes);
router.use('/pay-stubs', payStubRoutes);
router.use('/building-activities', buildingActivityLogRoutes);
router.use('/management-companies', managementCompanyRoutes);
router.use('/purchases', purchaseRoutes);
router.use('/materials', materialInventoryRoutes);
router.use('/staff-applications', staffApplicationRoutes);

// All routes are now properly organized above
// Frontend should use /setup/work-types, /users for workers, etc.

module.exports = router;
