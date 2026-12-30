const express = require('express');
const managementCompanyController = require('../controllers/managementCompanyController');
const authController = require('../controllers/authController');

const router = express.Router();

router.use(authController.protect);

router
  .route('/')
  .get(managementCompanyController.getAllManagementCompanies)
  .post(
    authController.restrictTo('admin', 'manager'),
    managementCompanyController.createManagementCompany
  );

router
  .route('/:id')
  .get(managementCompanyController.getManagementCompany)
  .patch(
    authController.restrictTo('admin', 'manager'),
    managementCompanyController.updateManagementCompany
  )
  .delete(
    authController.restrictTo('admin'),
    managementCompanyController.deleteManagementCompany
  );

module.exports = router;
