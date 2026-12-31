const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const staffApplicationController = require('../controllers/staffApplicationController');
const authController = require('../controllers/authController');
const AppError = require('../utils/appError');

const router = express.Router();

// Resume / CV file upload (PDF, Word, or image up to 10MB)
const resumeStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = path.join(__dirname, '../public/uploads/resumes');
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    const safeExt = path.extname(file.originalname).replace(/[^a-zA-Z0-9.]/g, '');
    cb(null, `resume-${uniqueSuffix}${safeExt}`);
  },
});

const allowedResumeMimeTypes = new Set([
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'image/jpeg',
  'image/png',
  'image/webp',
]);

const resumeUpload = multer({
  storage: resumeStorage,
  fileFilter: (req, file, cb) => {
    if (allowedResumeMimeTypes.has(file.mimetype) || file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new AppError('Allowed CV formats: PDF, Word (.doc/.docx), or image', 400), false);
    }
  },
  limits: { fileSize: 10 * 1024 * 1024 },
});

// Public tokenized candidate routes (NO login required — verified by unique inviteToken)
router.get('/public/:token', staffApplicationController.getPublicApplicationByToken);
router.post('/public/:token/resume', resumeUpload.single('resume'), staffApplicationController.uploadPublicResume);
router.post('/public/:token/submit', staffApplicationController.submitPublicApplication);

// Protected admin / manager routes
router.use(authController.protect);

router.get('/', authController.restrictTo('admin', 'manager', 'supervisor'), staffApplicationController.getAllApplications);
router.post('/invite', authController.restrictTo('admin', 'manager'), staffApplicationController.createInviteLink);
router.post('/', authController.restrictTo('admin', 'manager'), staffApplicationController.createApplicationDirect);

router.get('/:id/bank-details', authController.restrictTo('admin', 'superuser'), staffApplicationController.revealBankDetails);
router.patch('/:id/status', authController.restrictTo('admin', 'manager'), staffApplicationController.updateApplicationStatus);
router.patch('/:id/regenerate-link', authController.restrictTo('admin', 'manager'), staffApplicationController.regenerateInviteLink);

router
  .route('/:id')
  .get(authController.restrictTo('admin', 'manager', 'supervisor'), staffApplicationController.getApplication)
  .patch(authController.restrictTo('admin', 'manager'), staffApplicationController.updateApplication)
  .delete(authController.restrictTo('admin'), staffApplicationController.deleteApplication);

module.exports = router;
