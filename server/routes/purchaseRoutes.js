const express = require('express');
const purchaseController = require('../controllers/purchaseController');
const authController = require('../controllers/authController');

const router = express.Router();

router.use(authController.protect);

router.get('/summary', authController.restrictTo('admin', 'manager', 'supervisor'), purchaseController.getPurchaseSummary);

router
  .route('/')
  .get(purchaseController.getAllPurchases)
  .post(purchaseController.createPurchase);

router.patch(
  '/:id/allocations',
  authController.restrictTo('admin', 'manager', 'supervisor'),
  purchaseController.updatePurchaseAllocations
);

router.post(
  '/:id/sync-inventory',
  authController.restrictTo('admin', 'manager', 'supervisor'),
  purchaseController.syncPurchaseToInventory
);

router
  .route('/:id')
  .get(purchaseController.getPurchase)
  .patch(authController.restrictTo('admin', 'manager', 'supervisor'), purchaseController.updatePurchase)
  .delete(authController.restrictTo('admin'), purchaseController.deletePurchase);

module.exports = router;
