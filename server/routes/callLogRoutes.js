const express = require('express');
const authController = require('../controllers/authController');
const callLogController = require('../controllers/callLogController');

const router = express.Router();

// All routes protected — strictly enforce authenticated req.user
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
  .get(callLogController.getCallLogs)
  .post(callLogController.createCallLog);

router.get('/stats', callLogController.getCallStats);
router.get('/due-followups', callLogController.getDueFollowUps);

router.patch('/:id/complete-followup', callLogController.completeFollowUp);
router.patch('/:id/snooze-followup', callLogController.snoozeFollowUp);

router
  .route('/:id')
  .get(callLogController.getCallLog)
  .patch(callLogController.updateCallLog)
  .delete(callLogController.deleteCallLog);

module.exports = router;
