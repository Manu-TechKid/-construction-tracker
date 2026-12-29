const CleaningJob = require('../models/CleaningJob');
const mongoose = require('mongoose');
const Building = require('../models/Building');
const User = require('../models/User');
const catchAsync = require('../utils/catchAsync');
const AppError = require('../utils/appError');

const parseDateOnlyToUtcNoon = (value) => {
  if (typeof value !== 'string') return null;
  const m = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  const year = Number(m[1]);
  const monthIndex = Number(m[2]) - 1;
  const day = Number(m[3]);
  const dt = new Date(Date.UTC(year, monthIndex, day, 12, 0, 0, 0));
  return Number.isNaN(dt.getTime()) ? null : dt;
};

const parseQueryDateRange = (value, boundary) => {
  const dateOnly = parseDateOnlyToUtcNoon(value);
  if (dateOnly) {
    const year = dateOnly.getUTCFullYear();
    const monthIndex = dateOnly.getUTCMonth();
    const day = dateOnly.getUTCDate();
    if (boundary === 'start') return new Date(Date.UTC(year, monthIndex, day, 0, 0, 0, 0));
    return new Date(Date.UTC(year, monthIndex, day, 23, 59, 59, 999));
  }

  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
};

const toNonNegativeNumber = (val, fallback = 0) => {
  if (val === '' || val === null || val === undefined) return fallback;
  const num = Number(val);
  return Number.isFinite(num) && num >= 0 ? num : fallback;
};

const normalizeCleaningPayload = async (body, currentUserId, isCreate = false) => {
  const payload = { ...body };
  if (payload.buildingId && !payload.building) payload.building = payload.buildingId;
  delete payload.buildingId;

  if (payload.serviceDate === '' || payload.serviceDate === null) {
    delete payload.serviceDate;
  } else if (payload.serviceDate) {
    const normalized = parseDateOnlyToUtcNoon(payload.serviceDate);
    if (normalized) payload.serviceDate = normalized;
  }

  if (payload.building === 'all' || payload.building === '') payload.building = undefined;

  // Normalize service frequency / recurrence
  if (payload.serviceFrequency && !['one_time', 'recurring'].includes(payload.serviceFrequency)) {
    payload.serviceFrequency = 'one_time';
  }
  if (payload.serviceFrequency === 'one_time') {
    payload.recurrencePattern = '';
    payload.recurrenceNotes = '';
  }

  // Normalize rooms and billing
  if (payload.roomsCleaned !== undefined) {
    payload.roomsCleaned = toNonNegativeNumber(payload.roomsCleaned, 0);
  }
  if (payload.billingType && !['contract', 'hourly'].includes(payload.billingType)) {
    payload.billingType = 'contract';
  }
  if (payload.hoursWorked !== undefined) {
    payload.hoursWorked = toNonNegativeNumber(payload.hoursWorked, 0);
  }
  if (payload.hourlyRate !== undefined) {
    payload.hourlyRate = toNonNegativeNumber(payload.hourlyRate, 0);
  }
  if (payload.cost !== undefined) {
    payload.cost = toNonNegativeNumber(payload.cost, 0);
  }
  if (payload.price !== undefined) {
    payload.price = toNonNegativeNumber(payload.price, 0);
  }

  // Auto-calculate price for hourly jobs if price wasn't explicitly set
  if (
    payload.billingType === 'hourly' &&
    payload.hoursWorked > 0 &&
    payload.hourlyRate > 0 &&
    (!payload.price || payload.price === 0)
  ) {
    payload.price = Number((payload.hoursWorked * payload.hourlyRate).toFixed(2));
  }

  // Normalize scheduledBy
  if (payload.scheduledBy === '' || payload.scheduledBy === null) {
    payload.scheduledBy = undefined;
  }
  if (isCreate && !payload.scheduledBy && currentUserId) {
    payload.scheduledBy = currentUserId;
  }
  if (payload.scheduledBy && mongoose.Types.ObjectId.isValid(payload.scheduledBy)) {
    const scheduler = await User.findById(payload.scheduledBy).select('name').lean();
    if (scheduler?.name) payload.scheduledByName = scheduler.name;
  } else if (payload.scheduledBy && !mongoose.Types.ObjectId.isValid(payload.scheduledBy)) {
    delete payload.scheduledBy;
  }

  // Normalize workers array (User ObjectIds) + legacy worker string
  if (Array.isArray(payload.workers)) {
    const validWorkerIds = payload.workers
      .map(w => (typeof w === 'object' && w?._id ? String(w._id) : String(w || '')))
      .filter(id => mongoose.Types.ObjectId.isValid(id));
    payload.workers = [...new Set(validWorkerIds)];

    if (payload.workers.length > 0 && (!payload.worker || String(payload.worker).trim() === '')) {
      const workerDocs = await User.find({ _id: { $in: payload.workers } }).select('name').lean();
      if (workerDocs.length > 0) {
        payload.worker = workerDocs.map(w => w.name).filter(Boolean).join(', ');
      }
    }
  } else if (payload.workers === null || payload.workers === '') {
    payload.workers = [];
  }

  return payload;
};

const populateJobQuery = (query) =>
  query
    .populate({ path: 'building', select: 'name' })
    .populate({ path: 'scheduledBy', select: 'name email' })
    .populate({ path: 'workers', select: 'name email' })
    .populate({ path: 'createdBy', select: 'name email' });

// Get all cleaning jobs with filtering
exports.getAllCleaningJobs = catchAsync(async (req, res, next) => {
  const {
    building,
    buildingId,
    startDate,
    endDate,
    worker,
    paymentStatus,
    status,
    subcategory,
    observations,
    serviceFrequency,
    billingType,
    scheduledBy,
    hasPendingItems,
  } = req.query;

  const filter = {};

  const normalizedBuilding = building || buildingId;
  if (normalizedBuilding && normalizedBuilding !== 'all' && normalizedBuilding !== 'null' && normalizedBuilding !== 'undefined') {
    if (!mongoose.Types.ObjectId.isValid(normalizedBuilding)) {
      return next(new AppError('Invalid building id.', 400));
    }
    filter.building = normalizedBuilding;
  }

  if (worker && worker !== 'null' && worker !== 'undefined') {
    if (mongoose.Types.ObjectId.isValid(worker)) {
      filter.$or = [{ workers: worker }, { worker: { $regex: String(worker), $options: 'i' } }];
    } else {
      filter.worker = { $regex: String(worker), $options: 'i' };
    }
  }

  if (status && status !== 'null' && status !== 'undefined') filter.status = status;

  if (serviceFrequency && serviceFrequency !== 'null' && serviceFrequency !== 'undefined') {
    filter.serviceFrequency = serviceFrequency;
  }

  if (billingType && billingType !== 'null' && billingType !== 'undefined') {
    filter.billingType = billingType;
  }

  if (scheduledBy && scheduledBy !== 'null' && scheduledBy !== 'undefined' && mongoose.Types.ObjectId.isValid(scheduledBy)) {
    filter.scheduledBy = scheduledBy;
  }

  if (subcategory && subcategory !== 'null' && subcategory !== 'undefined') {
    filter.subcategory = { $regex: String(subcategory), $options: 'i' };
  }

  if (observations && observations !== 'null' && observations !== 'undefined') {
    const regex = { $regex: String(observations), $options: 'i' };
    const textOr = [{ observations: regex }, { pendingItems: regex }, { notes: regex }, { roomDetails: regex }];
    if (filter.$or) {
      filter.$and = [{ $or: filter.$or }, { $or: textOr }];
      delete filter.$or;
    } else {
      filter.$or = textOr;
    }
  }

  if (hasPendingItems === 'true') {
    filter.pendingItems = { $exists: true, $nin: ['', null] };
  }

  if (paymentStatus && paymentStatus !== 'null' && paymentStatus !== 'undefined') {
    filter.paymentStatus = paymentStatus;
  }

  const dateRange = {};
  const startDateObj = (startDate && startDate !== 'null' && startDate !== 'undefined') ? parseQueryDateRange(startDate, 'start') : null;
  const endDateObj = (endDate && endDate !== 'null' && endDate !== 'undefined') ? parseQueryDateRange(endDate, 'end') : null;
  if (startDateObj instanceof Date && !Number.isNaN(startDateObj.getTime())) dateRange.$gte = startDateObj;
  if (endDateObj instanceof Date && !Number.isNaN(endDateObj.getTime())) dateRange.$lte = endDateObj;
  if (Object.keys(dateRange).length > 0) filter.serviceDate = dateRange;

  const rawCleaningJobs = await CleaningJob.find(filter)
    .populate({ path: 'scheduledBy', select: 'name email' })
    .populate({ path: 'workers', select: 'name email' })
    .populate({ path: 'createdBy', select: 'name email' })
    .sort({ serviceDate: -1, createdAt: -1 })
    .lean();

  const buildingIds = rawCleaningJobs
    .map(j => j.building)
    .map(v => (v === undefined || v === null ? null : String(v)))
    .filter(v => v && mongoose.Types.ObjectId.isValid(v));

  const buildings = buildingIds.length > 0
    ? await Building.find({ _id: { $in: buildingIds } }).select('name').lean()
    : [];
  const buildingById = new Map(buildings.map(b => [String(b._id), b]));

  const cleaningJobs = rawCleaningJobs.map((job) => {
    const buildingValue = job.building;
    const buildingIdStr = (buildingValue === undefined || buildingValue === null) ? null : String(buildingValue);

    const defaults = {
      serviceFrequency: job.serviceFrequency || 'one_time',
      billingType: job.billingType || 'contract',
      roomsCleaned: job.roomsCleaned ?? 0,
      hoursWorked: job.hoursWorked ?? 0,
      hourlyRate: job.hourlyRate ?? 0,
      workers: Array.isArray(job.workers) ? job.workers : [],
      pendingItems: job.pendingItems || '',
      notes: job.notes || '',
      roomDetails: job.roomDetails || '',
      recurrencePattern: job.recurrencePattern || '',
      recurrenceNotes: job.recurrenceNotes || '',
    };

    if (buildingIdStr && mongoose.Types.ObjectId.isValid(buildingIdStr)) {
      const b = buildingById.get(buildingIdStr);
      return {
        ...job,
        ...defaults,
        building: b ? { _id: b._id, name: b.name } : { _id: buildingIdStr, name: '' },
      };
    }

    if (typeof buildingValue === 'string' && buildingValue.trim() !== '') {
      return {
        ...job,
        ...defaults,
        building: { name: buildingValue },
      };
    }

    return {
      ...job,
      ...defaults,
      building: null,
    };
  });

  res.status(200).json({
    status: 'success',
    results: cleaningJobs.length,
    data: { cleaningJobs },
  });
});

// Get single cleaning job
exports.getCleaningJob = catchAsync(async (req, res, next) => {
  const cleaningJob = await populateJobQuery(CleaningJob.findById(req.params.id));
  if (!cleaningJob) {
    return next(new AppError('No cleaning job found with that ID', 404));
  }
  res.status(200).json({
    status: 'success',
    data: { cleaningJob },
  });
});

// Get distinct cleaning job subcategories
exports.getCleaningJobSubcategories = catchAsync(async (req, res) => {
  const subcategories = await CleaningJob.distinct('subcategory', {
    subcategory: { $exists: true, $nin: [null, ''] },
  });

  const normalized = subcategories
    .map(s => (typeof s === 'string' ? s.trim() : ''))
    .filter(Boolean)
    .sort((a, b) => a.localeCompare(b));

  res.status(200).json({
    status: 'success',
    results: normalized.length,
    data: { subcategories: normalized },
  });
});

// Create a new cleaning job
exports.createCleaningJob = catchAsync(async (req, res, next) => {
  const payload = await normalizeCleaningPayload(req.body, req.user.id, true);

  if (!payload.building) {
    return next(new AppError('Building is required.', 400));
  }

  if (!mongoose.Types.ObjectId.isValid(payload.building)) {
    return next(new AppError('Invalid building id.', 400));
  }

  const created = await CleaningJob.create({ ...payload, createdBy: req.user.id });
  const newCleaningJob = await populateJobQuery(CleaningJob.findById(created._id));

  res.status(201).json({
    status: 'success',
    data: { cleaningJob: newCleaningJob },
  });
});

// Update a cleaning job
exports.updateCleaningJob = catchAsync(async (req, res, next) => {
  const payload = await normalizeCleaningPayload(req.body, req.user.id, false);

  if (payload.building && !mongoose.Types.ObjectId.isValid(payload.building)) {
    return next(new AppError('Invalid building id.', 400));
  }

  const cleaningJob = await CleaningJob.findByIdAndUpdate(req.params.id, payload, {
    new: true,
    runValidators: true,
  });

  if (!cleaningJob) {
    return next(new AppError('No cleaning job found with that ID', 404));
  }

  const populated = await populateJobQuery(CleaningJob.findById(cleaningJob._id));

  res.status(200).json({
    status: 'success',
    data: { cleaningJob: populated },
  });
});

// Delete a cleaning job
exports.deleteCleaningJob = catchAsync(async (req, res, next) => {
  const cleaningJob = await CleaningJob.findByIdAndDelete(req.params.id);

  if (!cleaningJob) {
    return next(new AppError('No cleaning job found with that ID', 404));
  }

  res.status(204).json({ status: 'success', data: null });
});
