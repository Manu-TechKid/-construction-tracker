const mongoose = require('mongoose');
const User = require('../models/User');
const WorkOrder = require('../models/WorkOrder');
const AppError = require('../utils/appError');
const catchAsync = require('../utils/catchAsync');
const { sanitizeAllowedModules, sanitizeModuleActions } = require('../utils/modulesConfig');

// Get all users with optional role filtering
exports.getAllUsers = catchAsync(async (req, res, next) => {
    const { role, status, approvalStatus } = req.query;
    
    const filter = { deleted: { $ne: true } };
    if (role) filter.role = role;
    if (status && role === 'worker') filter['workerProfile.status'] = status;
    if (approvalStatus && role === 'worker') filter['workerProfile.approvalStatus'] = approvalStatus;
    
    const users = await User.find(filter)
        .select('-password')
        .populate('assignedBuilding', 'name address')
        .populate('assignedBuildings', 'name address')
        .populate('workerProfile.createdBy', 'name email')
        .populate('workerProfile.approvedBy', 'name email')
        .sort('-createdAt');
    
    res.status(200).json({
        status: 'success',
        results: users.length,
        data: {
            users
        }
    });
});

// Get all workers (users with role='worker')
exports.getAllWorkers = catchAsync(async (req, res, next) => {
    const { status, approvalStatus, skills } = req.query;
    
    const filter = { role: 'worker', deleted: { $ne: true } };
    if (status) filter['workerProfile.status'] = status;
    if (approvalStatus) filter['workerProfile.approvalStatus'] = approvalStatus;
    if (skills) filter['workerProfile.skills'] = { $in: skills.split(',') };
    
    const workers = await User.find(filter)
        .select('-password')
        .populate('workerProfile.createdBy', 'name email')
        .populate('workerProfile.approvedBy', 'name email')
        .sort('-createdAt');
    
    res.status(200).json({
        status: 'success',
        results: workers.length,
        data: {
            workers
        }
    });
});

// Get available workers for assignment
exports.getAvailableWorkers = catchAsync(async (req, res, next) => {
    const workers = await User.getAvailableWorkers();
    
    res.status(200).json({
        status: 'success',
        results: workers.length,
        data: {
            workers
        }
    });
});

// Get single user
exports.getUser = catchAsync(async (req, res, next) => {
    const user = await User.findOne({ _id: req.params.id, deleted: { $ne: true } })
        .select('-password')
        .populate('assignedBuilding', 'name address')
        .populate('assignedBuildings', 'name address')
        .populate('workerProfile.createdBy', 'name email')
        .populate('workerProfile.approvedBy', 'name email');
    
    if (!user) {
        return next(new AppError('No user found with that ID', 404));
    }
    
    res.status(200).json({
        status: 'success',
        data: {
            user
        }
    });
});

// Create worker (by employer)
exports.createWorker = catchAsync(async (req, res, next) => {
    console.log('Creating worker with data:', req.body);
    console.log('User creating worker:', req.user.role, req.user.id);
    
    // Validate required fields first
    if (!req.body.name || !req.body.email) {
        return next(new AppError('Name and email are required', 400));
    }

    if (!req.body.password) {
        return next(new AppError('Password is required', 400));
    }

    // Validate email format
    const emailRegex = /^\S+@\S+\.\S+$/;
    if (!emailRegex.test(req.body.email)) {
        return next(new AppError('Please provide a valid email address', 400));
    }

    // Check for duplicate email with case-insensitive search
    const existingUser = await User.findOne({ 
        email: { $regex: new RegExp('^' + req.body.email + '$', 'i') } 
    });
    if (existingUser) {
        return next(new AppError('A user with this email already exists', 400));
    }

    // Validate numeric fields
    const hourlyRate = req.body.workerProfile?.hourlyRate || req.body.hourlyRate;
    const contractRate = req.body.workerProfile?.contractRate || req.body.contractRate;
    
    if (hourlyRate && (isNaN(hourlyRate) || hourlyRate < 0)) {
        return next(new AppError('Hourly rate must be a valid positive number', 400));
    }
    
    if (contractRate && (isNaN(contractRate) || contractRate < 0)) {
        return next(new AppError('Contract rate must be a valid positive number', 400));
    }

    const workerData = {
        name: req.body.name.trim(),
        email: req.body.email.toLowerCase().trim(),
        phone: req.body.phone ? req.body.phone.trim() : undefined,
        role: 'worker',
        password: req.body.password,
        workerProfile: {
            skills: req.body.workerProfile?.skills || req.body.skills || [],
            paymentType: req.body.workerProfile?.paymentType || req.body.paymentType || 'hourly',
            hourlyRate: hourlyRate ? parseFloat(hourlyRate) : 0,
            contractRate: contractRate ? parseFloat(contractRate) : 0,
            status: req.body.workerProfile?.status || req.body.status || 'active',
            notes: req.body.workerProfile?.notes || req.body.notes || '',
            createdBy: req.user.id, // Employer who created this worker
            approvalStatus: 'approved' // Auto-approve employer-created workers
        }
    };
    
    try {
        const newWorker = await User.create(workerData);
        
        console.log('Worker created successfully:', newWorker._id);
        
        // Remove password from response
        newWorker.password = undefined;
        
        res.status(201).json({
            status: 'success',
            data: {
                worker: newWorker
            }
        });
    } catch (error) {
        console.error('Database error creating worker:', error);
        
        // Handle specific MongoDB errors
        if (error.code === 11000) {
            return next(new AppError('A user with this email already exists', 400));
        }
        
        if (error.name === 'ValidationError') {
            const messages = Object.values(error.errors).map(err => err.message);
            return next(new AppError(`Validation error: ${messages.join(', ')}`, 400));
        }
        
        return next(new AppError('Failed to create worker. Please try again.', 500));
    }
});

// Update user
exports.updateUser = catchAsync(async (req, res, next) => {
    const user = await User.findOne({ _id: req.params.id, deleted: { $ne: true } });
    
    if (!user) {
        return next(new AppError('No user found with that ID', 404));
    }

    const actorIsSuperuser = req.user && req.user.role === 'superuser';
    if (user.role === 'superuser' && !actorIsSuperuser) {
        return next(new AppError('Only a Super Administrator can modify a Super Administrator account', 403));
    }
    if (req.body.role === 'superuser' && !actorIsSuperuser) {
        return next(new AppError('Only a Super Administrator can assign the Super Administrator role', 403));
    }

    // Check for email uniqueness if email is being updated
    if (req.body.email && req.body.email !== user.email) {
        const existingUser = await User.findOne({ email: req.body.email });
        if (existingUser) {
            return next(new AppError('A user with this email already exists', 400));
        }
    }
    
    // Update basic fields
    const allowedFields = ['name', 'email', 'phone', 'noteColor', 'isActive', 'role', 'approvalStatus', 'assignedBuilding', 'assignedBuildings'];
    allowedFields.forEach(field => {
        if (req.body[field] !== undefined) {
            user[field] = req.body[field];
        }
    });

    // Only a superuser may update custom permission fields inline
    if (actorIsSuperuser) {
        if (typeof req.body.useCustomPermissions === 'boolean') {
            user.useCustomPermissions = req.body.useCustomPermissions;
        }
        if (req.body.allowedModules !== undefined) {
            user.allowedModules = sanitizeAllowedModules(req.body.allowedModules);
        }
        if (req.body.canViewCosts === null || typeof req.body.canViewCosts === 'boolean') {
            user.canViewCosts = req.body.canViewCosts;
        }
        if (req.body.moduleActions !== undefined) {
            user.moduleActions = sanitizeModuleActions(req.body.moduleActions);
            user.markModified('moduleActions');
        }
    }

    // Update password if provided
    if (req.body.password) {
        user.password = req.body.password;
    }
    
    // Initialize or update worker profile if user is being set as worker
    if (req.body.role === 'worker' || user.role === 'worker') {
        // Initialize worker profile if it doesn't exist
        if (!user.workerProfile) {
            user.workerProfile = {
                skills: [],
                paymentType: 'hourly',
                status: 'active',
                approvalStatus: req.body.approvalStatus || 'approved'
            };
        }
        
        // Handle both nested workerProfile and flat structure
        const workerData = req.body.workerProfile || req.body;
        const workerFields = ['skills', 'paymentType', 'hourlyRate', 'contractRate', 'status', 'notes', 'approvalStatus'];
        
        workerFields.forEach(field => {
            if (workerData[field] !== undefined) {
                user.workerProfile[field] = workerData[field];
            }
        });

        // Set worker profile approval status based on main approval status
        if (req.body.approvalStatus) {
            user.workerProfile.approvalStatus = req.body.approvalStatus;
        }
    }
    
    await user.save();
    user.password = undefined;
    
    res.status(200).json({
        status: 'success',
        data: {
            user
        }
    });
});

// Approve/reject worker (for self-registered workers)
exports.updateWorkerApproval = catchAsync(async (req, res, next) => {
    const { approvalStatus } = req.body;
    
    if (!['approved', 'rejected'].includes(approvalStatus)) {
        return next(new AppError('Invalid approval status', 400));
    }
    
    const worker = await User.findOne({ _id: req.params.id, deleted: { $ne: true } });
    
    if (!worker || worker.role !== 'worker') {
        return next(new AppError('No worker found with that ID', 404));
    }
    
    worker.workerProfile.approvalStatus = approvalStatus;
    worker.workerProfile.approvedBy = req.user.id;
    worker.workerProfile.approvedAt = new Date();
    
    await worker.save();
    worker.password = undefined;
    
    res.status(200).json({
        status: 'success',
        data: {
            worker
        }
    });
});

// Delete user
exports.deleteUser = catchAsync(async (req, res, next) => {
    try {
        const user = await User.findById(req.params.id);
        
        if (!user) {
            return next(new AppError('No user found with that ID', 404));
        }

        // Prevent deletion of superuser or admin users
        if (user.role === 'superuser') {
            return next(new AppError('Cannot delete Super Administrator accounts', 403));
        }
        if (user.role === 'admin') {
            return next(new AppError('Cannot delete admin users', 403));
        }

        // Prevent self-deletion
        if (req.user && req.user.id === req.params.id) {
            return next(new AppError('Cannot delete your own account', 403));
        }

        // Check for active work order assignments if user is a worker
        if (user.role === 'worker') {
            const activeAssignments = await WorkOrder.countDocuments({
                'assignedTo.worker': req.params.id,
                status: { $in: ['pending', 'in_progress'] }
            });

            if (activeAssignments > 0) {
                return next(new AppError('Cannot delete worker with active assignments', 400));
            }
        }
        
        // Perform a soft delete
        user.deleted = true;
        user.deletedAt = new Date();
        await user.save();
        
        res.status(204).json({
            status: 'success',
            data: null
        });
    } catch (error) {
        console.error('Delete user error:', error);
        return next(new AppError('Failed to delete user', 500));
    }
});

// Get worker assignments
exports.getWorkerAssignments = catchAsync(async (req, res, next) => {
    try {
        const workerId = req.params.id;
        
        // Debug logging for production
        console.log('getWorkerAssignments called:', {
            requestedWorkerId: workerId,
            currentUserId: req.user?.id,
            currentUser_id: req.user?._id,
            currentUserRole: req.user?.role,
            timestamp: new Date().toISOString()
        });
        
        // Validate workerId
        if (!workerId) {
            console.log('No workerId provided');
            return next(new AppError('Worker ID is required', 400));
        }
        
        // Allow workers to access their own assignments, or allow managers/admins to access any worker's assignments
        const currentUserId = req.user._id?.toString() || req.user.id?.toString();
        if (req.user.role === 'worker' && currentUserId !== workerId) {
            console.log('Worker trying to access other worker assignments');
            return next(new AppError('You can only access your own assignments', 403));
        }
        
        const workOrders = await WorkOrder.find({
            deleted: false,
            'assignedTo.worker': workerId
        })
            .populate('building', 'name address')
            .populate('workType', 'name code color')
            .populate('workSubType', 'name code price estimatedDuration estimatedCost')
            .populate('assignedTo.worker', 'name email')
            .sort({ scheduledDate: -1, createdAt: -1 });

        const stats = {
            total: workOrders.length,
            pending: workOrders.filter(wo => wo.status === 'pending').length,
            inProgress: workOrders.filter(wo => wo.status === 'in_progress').length,
            completed: workOrders.filter(wo => wo.status === 'completed').length,
            completedToday: 0
        };

        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const tomorrow = new Date(today);
        tomorrow.setDate(tomorrow.getDate() + 1);

        stats.completedToday = workOrders.filter(wo => {
            if (wo.status !== 'completed') return false;
            const updatedAt = new Date(wo.updatedAt);
            return updatedAt >= today && updatedAt < tomorrow;
        }).length;

        res.status(200).json({
            status: 'success',
            results: workOrders.length,
            data: {
                workOrders,
                stats
            }
        });
    } catch (error) {
        console.error('getWorkerAssignments error:', error);
        return next(new AppError('Failed to fetch worker assignments', 500));
    }
});

// Update worker skills
exports.updateWorkerSkills = catchAsync(async (req, res, next) => {
    const { skills } = req.body;
    
    if (!Array.isArray(skills)) {
        return next(new AppError('Skills must be an array', 400));
    }
    
    const worker = await User.findOne({ _id: req.params.id, deleted: { $ne: true } });
    
    if (!worker || worker.role !== 'worker') {
        return next(new AppError('No worker found with that ID', 404));
    }
    
    worker.workerProfile.skills = skills;
    await worker.save();
    worker.password = undefined;
    
    res.status(200).json({
        status: 'success',
        data: {
            worker
        }
    });
});

// Update worker status
exports.updateWorkerStatus = catchAsync(async (req, res, next) => {
    const { status } = req.body;
    
    if (!['active', 'inactive', 'on_leave'].includes(status)) {
        return next(new AppError('Invalid status value', 400));
    }
    
    const worker = await User.findOne({ _id: req.params.id, deleted: { $ne: true } });
    
    if (!worker || worker.role !== 'worker') {
        return next(new AppError('No worker found with that ID', 404));
    }
    
    worker.workerProfile.status = status;
    await worker.save();
    worker.password = undefined;
    
    res.status(200).json({
        status: 'success',
        data: {
            worker
        }
    });
});

// Get current user
exports.getMe = (req, res, next) => {
  req.params.id = req.user.id;
  next();
};

// Update current user
exports.updateMe = catchAsync(async (req, res, next) => {
  // 1) Create error if user POSTs password data
  if (req.body.password || req.body.passwordConfirm) {
    return next(
      new AppError(
        'This route is not for password updates. Please use /updateMyPassword.',
        400
      )
    );
  }

  // 2) Filtered out unwanted fields names that are not allowed to be updated
  const filteredBody = filterObj(req.body, 'name', 'email', 'phone', 'noteColor');
  if (req.user.role === 'worker' && req.body.workerProfile) {
    filteredBody.workerProfile = filterObj(
      req.body.workerProfile,
      'skills',
      'paymentType',
      'hourlyRate',
      'contractRate',
      'notes'
    );
  }

  // 3) Update user document
  const updatedUser = await User.findOneAndUpdate({ _id: req.user.id, deleted: { $ne: true } }, filteredBody, {
    new: true,
    runValidators: true,
  });

  res.status(200).json({
    status: 'success',
    data: {
      user: updatedUser,
    },
  });
});

// Delete current user
exports.deleteMe = catchAsync(async (req, res, next) => {
  await User.findByIdAndUpdate(req.user.id, { deleted: true, deletedAt: new Date() });

  res.status(204).json({
    status: 'success',
    data: null,
  });
});

// Create user (admin/superuser only)
exports.createUser = catchAsync(async (req, res, next) => {
  const actorIsSuperuser = req.user && req.user.role === 'superuser';
  if (req.body.role === 'superuser' && !actorIsSuperuser) {
    return next(new AppError('Only a Super Administrator can create a Super Administrator account', 403));
  }

  const allowedBody = filterObj(
    req.body,
    'name',
    'email',
    'password',
    'phone',
    'noteColor',
    'role',
    'isActive',
    'approvalStatus',
    'assignedBuilding',
    'assignedBuildings',
    'workerProfile'
  );

  if (actorIsSuperuser) {
    if (typeof req.body.useCustomPermissions === 'boolean') {
      allowedBody.useCustomPermissions = req.body.useCustomPermissions;
    }
    if (req.body.allowedModules !== undefined) {
      allowedBody.allowedModules = sanitizeAllowedModules(req.body.allowedModules);
    }
    if (req.body.canViewCosts === null || typeof req.body.canViewCosts === 'boolean') {
      allowedBody.canViewCosts = req.body.canViewCosts;
    }
    if (req.body.moduleActions !== undefined) {
      allowedBody.moduleActions = sanitizeModuleActions(req.body.moduleActions);
    }
  }

  const newUser = await User.create(allowedBody);
  newUser.password = undefined;

  res.status(201).json({
    status: 'success',
    data: {
      user: newUser,
    },
  });
});

// Super Admin: update per-user module & action permissions
exports.updateUserPermissions = catchAsync(async (req, res, next) => {
  if (!req.user || req.user.role !== 'superuser') {
    return next(new AppError('Only a Super Administrator can modify user permissions', 403));
  }

  const target = await User.findOne({ _id: req.params.id, deleted: { $ne: true } });
  if (!target) {
    return next(new AppError('No user found with that ID', 404));
  }

  if (target.role === 'superuser') {
    return next(new AppError('Super Administrator accounts always have full access', 400));
  }

  const { useCustomPermissions, allowedModules, canViewCosts, moduleActions } = req.body;

  if (typeof useCustomPermissions === 'boolean') {
    target.useCustomPermissions = useCustomPermissions;
  }
  if (!target.useCustomPermissions) {
    // Reset to role defaults cleanly when turning off custom permissions
    target.allowedModules = [];
    target.canViewCosts = null;
    target.moduleActions = {};
    target.markModified('moduleActions');
  } else {
    if (allowedModules !== undefined) {
      target.allowedModules = sanitizeAllowedModules(allowedModules);
    }
    if (canViewCosts === null || typeof canViewCosts === 'boolean') {
      target.canViewCosts = canViewCosts;
    }
    if (moduleActions !== undefined) {
      target.moduleActions = sanitizeModuleActions(moduleActions);
      target.markModified('moduleActions');
    }
  }

  await target.save();
  target.password = undefined;

  res.status(200).json({
    status: 'success',
    data: {
      user: target,
    },
  });
});

// Admin password reset (without email)
exports.adminResetPassword = catchAsync(async (req, res, next) => {
  const { userId, newPassword } = req.body;

  if (!userId || !newPassword) {
    return next(new AppError('User ID and new password are required', 400));
  }

  if (newPassword.length < 8) {
    return next(new AppError('Password must be at least 8 characters long', 400));
  }

  const user = await User.findOne({ _id: userId, deleted: { $ne: true } });
  if (!user) {
    return next(new AppError('User not found', 404));
  }

  if (user.role === 'superuser' && req.user.role !== 'superuser') {
    return next(new AppError('Only a Super Administrator can reset a Super Administrator password', 403));
  }

  // Update password
  user.password = newPassword;
  user.passwordConfirm = newPassword;
  user.passwordChangedAt = Date.now();
  await user.save();

  res.status(200).json({
    status: 'success',
    message: 'Password reset successfully'
  });
});

// Helper function to filter object
const filterObj = (obj, ...allowedFields) => {
  const newObj = {};
  Object.keys(obj).forEach(el => {
    if (allowedFields.includes(el)) newObj[el] = obj[el];
  });
  return newObj;
};
