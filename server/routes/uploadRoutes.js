const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const WorkOrder = require('../models/WorkOrder');
const authController = require('../controllers/authController');
const catchAsync = require('../utils/catchAsync');
const AppError = require('../utils/appError');
const uploadController = require('../controllers/uploadController');

const router = express.Router();

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadPath = path.join(__dirname, '../public/uploads/photos');
    
    // Create directory if it doesn't exist
    if (!fs.existsSync(uploadPath)) {
      fs.mkdirSync(uploadPath, { recursive: true });
    }
    
    cb(null, uploadPath);
  },
  filename: (req, file, cb) => {
    // Generate unique filename
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const ext = path.extname(file.originalname);
    cb(null, `workorder-${uniqueSuffix}${ext}`);
  }
});

const noteStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadPath = path.join(__dirname, '../public/uploads/photos');

    if (!fs.existsSync(uploadPath)) {
      fs.mkdirSync(uploadPath, { recursive: true });
    }

    cb(null, uploadPath);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const ext = path.extname(file.originalname);
    cb(null, `note-${uniqueSuffix}${ext}`);
  }
});

const fileFilter = (req, file, cb) => {
  // Check file type
  if (file.mimetype.startsWith('image/')) {
    cb(null, true);
  } else {
    cb(new AppError('Only image files are allowed', 400), false);
  }
};

const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024 // 5MB limit
  }
});

const noteUpload = multer({
  storage: noteStorage,
  fileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024 // 5MB limit
  }
});

// Protect all routes
router.use(authController.protect);

// Signed upload payload for Cloudinary direct uploads
router.post('/sign', uploadController.getUploadSignature);

router.post('/note-photo', noteUpload.single('photo'), catchAsync(async (req, res, next) => {
  if (!req.file) {
    return next(new AppError('No photo file provided', 400));
  }

  const attachment = {
    url: `/uploads/photos/${req.file.filename}`,
    filename: req.file.filename,
    uploadedAt: new Date()
  };

  res.status(201).json({
    status: 'success',
    data: {
      attachment
    }
  });
}));

const cleaningStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadPath = path.join(__dirname, '../public/uploads/photos');
    if (!fs.existsSync(uploadPath)) {
      fs.mkdirSync(uploadPath, { recursive: true });
    }
    cb(null, uploadPath);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const ext = path.extname(file.originalname);
    cb(null, `cleaning-${uniqueSuffix}${ext}`);
  }
});

const cleaningUpload = multer({
  storage: cleaningStorage,
  fileFilter,
  limits: {
    fileSize: 8 * 1024 * 1024
  }
});

router.post('/cleaning-photo', cleaningUpload.single('photo'), catchAsync(async (req, res, next) => {
  if (!req.file) {
    return next(new AppError('No photo file provided', 400));
  }

  const photo = {
    url: `/uploads/photos/${req.file.filename}`,
    filename: req.file.filename,
    type: ['before', 'after', 'pending', 'closure'].includes(req.body.type) ? req.body.type : 'before',
    caption: req.body.caption || '',
    uploadedBy: req.user._id,
    uploadedAt: new Date()
  };

  res.status(201).json({
    status: 'success',
    data: {
      photo
    }
  });
}));

// Upload photo to work order
router.post('/photo', upload.single('photo'), catchAsync(async (req, res, next) => {
  if (!req.file) {
    return next(new AppError('No photo file provided', 400));
  }

  const { workOrderId, description, type } = req.body;

  if (!workOrderId) {
    return next(new AppError('Work order ID is required', 400));
  }

  // Find work order
  const workOrder = await WorkOrder.findById(workOrderId);
  if (!workOrder) {
    return next(new AppError('Work order not found', 404));
  }

  // Create photo object with proper URL structure
  // Store just the filename in the database, we'll construct full URLs when needed
  const photo = {
    filename: req.file.filename,
    path: `uploads/photos/${req.file.filename}`, // Relative path for server-side reference
    description: description || '',
    type: type || 'other',
    uploadedBy: req.user.id,
    uploadedAt: new Date()
  };
  
  // Add url field for backward compatibility
  photo.url = photo.path;

  // Add photo to work order
  workOrder.photos.push(photo);
  await workOrder.save();

  res.status(201).json({
    status: 'success',
    data: {
      photo,
      workOrder: workOrder._id
    }
  });
}));

// Delete photo from work order
router.delete('/photo/:workOrderId/:photoId', catchAsync(async (req, res, next) => {
  const { workOrderId, photoId } = req.params;

  const workOrder = await WorkOrder.findById(workOrderId);
  if (!workOrder) {
    return next(new AppError('Work order not found', 404));
  }

  // Find and remove photo
  const photoIndex = workOrder.photos.findIndex(photo => photo._id.toString() === photoId);
  if (photoIndex === -1) {
    return next(new AppError('Photo not found', 404));
  }

  const photo = workOrder.photos[photoIndex];
  
  // Delete file from filesystem
  const filePath = path.join(__dirname, '../public', photo.url);
  if (fs.existsSync(filePath)) {
    fs.unlinkSync(filePath);
  }

  // Remove from database
  workOrder.photos.splice(photoIndex, 1);
  await workOrder.save();

  res.status(200).json({
    status: 'success',
    message: 'Photo deleted successfully'
  });
}));

// Update photo metadata
router.patch('/photo/:workOrderId/:photoId', catchAsync(async (req, res, next) => {
  const { workOrderId, photoId } = req.params;
  const { description, type } = req.body;

  const workOrder = await WorkOrder.findById(workOrderId);
  if (!workOrder) {
    return next(new AppError('Work order not found', 404));
  }

  // Find and update photo
  const photo = workOrder.photos.id(photoId);
  if (!photo) {
    return next(new AppError('Photo not found', 404));
  }

  if (description !== undefined) photo.description = description;
  if (type !== undefined) photo.type = type;

  await workOrder.save();

  res.status(200).json({
    status: 'success',
    data: {
      photo
    }
  });
}));

// Building document vault upload (PDF, images, Word, Excel)
const documentStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadPath = path.join(__dirname, '../public/uploads/documents');
    if (!fs.existsSync(uploadPath)) {
      fs.mkdirSync(uploadPath, { recursive: true });
    }
    cb(null, uploadPath);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const safeExt = path.extname(file.originalname).replace(/[^a-zA-Z0-9.]/g, '');
    cb(null, `building-doc-${uniqueSuffix}${safeExt}`);
  }
});

const documentMimeTypes = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'text/plain'
]);

const buildingDocumentUpload = multer({
  storage: documentStorage,
  fileFilter: (req, file, cb) => {
    if (documentMimeTypes.has(file.mimetype) || file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new AppError('Allowed file types: PDF, images, Word, Excel, or TXT', 400), false);
    }
  },
  limits: {
    fileSize: 15 * 1024 * 1024
  }
});

router.post('/building-document', buildingDocumentUpload.single('document'), catchAsync(async (req, res, next) => {
  if (!req.file) {
    return next(new AppError('No document file provided', 400));
  }

  res.status(201).json({
    status: 'success',
    data: {
      document: {
        url: `/uploads/documents/${req.file.filename}`,
        filename: req.file.originalname || req.file.filename,
        uploadedAt: new Date()
      }
    }
  });
}));

// Purchase receipt upload (images or PDF up to 10MB)
const receiptStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadPath = path.join(__dirname, '../public/uploads/receipts');
    if (!fs.existsSync(uploadPath)) {
      fs.mkdirSync(uploadPath, { recursive: true });
    }
    cb(null, uploadPath);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const safeExt = path.extname(file.originalname).replace(/[^a-zA-Z0-9.]/g, '');
    cb(null, `receipt-${uniqueSuffix}${safeExt}`);
  }
});

const receiptUpload = multer({
  storage: receiptStorage,
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/') || file.mimetype === 'application/pdf') {
      cb(null, true);
    } else {
      cb(new AppError('Only image files or PDF receipts are allowed', 400), false);
    }
  },
  limits: {
    fileSize: 10 * 1024 * 1024
  }
});

router.post('/receipt', receiptUpload.single('receipt'), catchAsync(async (req, res, next) => {
  if (!req.file) {
    return next(new AppError('No receipt file provided', 400));
  }

  res.status(201).json({
    status: 'success',
    data: {
      receipt: {
        url: `/uploads/receipts/${req.file.filename}`,
        filename: req.file.originalname || req.file.filename,
        mimeType: req.file.mimetype,
        uploadedAt: new Date()
      }
    }
  });
}));

module.exports = router;
