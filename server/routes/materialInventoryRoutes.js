const express = require('express');
const materialInventoryController = require('../controllers/materialInventoryController');
const authController = require('../controllers/authController');

const router = express.Router();

router.use(authController.protect);

router
  .route('/')
  .get(materialInventoryController.getAllMaterials)
  .post(authController.restrictTo('admin', 'manager', 'supervisor'), materialInventoryController.createMaterial);

router.post(
  '/:id/transaction',
  materialInventoryController.addMaterialTransaction
);

router
  .route('/:id')
  .get(materialInventoryController.getMaterial)
  .patch(authController.restrictTo('admin', 'manager', 'supervisor'), materialInventoryController.updateMaterial)
  .delete(authController.restrictTo('admin'), materialInventoryController.deleteMaterial);

module.exports = router;
