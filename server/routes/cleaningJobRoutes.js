const express = require('express');
const cleaningJobController = require('../controllers/cleaningJobController');
const authController = require('../controllers/authController');

const router = express.Router();

// Protect all routes — strictly enforce authenticated req.user (prevents unauthenticated access)
router.use(authController.protect);
router.use((req, res, next) => {
  if (!req.user) {
    return res.status(401).json({
      status: 'fail',
      message: 'You are not logged in',
    });
  }
  next();
});

router
  .route('/')
  .get(cleaningJobController.getAllCleaningJobs)
  .post(cleaningJobController.createCleaningJob);

router.get('/subcategories', cleaningJobController.getCleaningJobSubcategories);
router.get('/pending-alerts', cleaningJobController.getPendingCleaningAlerts);
router.get('/apartment-history', cleaningJobController.getApartmentHistory);
router.get('/reports', cleaningJobController.getCleaningReports);

router.patch('/:id/approve', cleaningJobController.approveCleaningJob);
router.patch('/:id/return-visit', cleaningJobController.manageReturnVisit);

router
  .route('/:id')
  .get(cleaningJobController.getCleaningJob)
  .patch(cleaningJobController.updateCleaningJob)
  .delete(cleaningJobController.deleteCleaningJob);

module.exports = router;
