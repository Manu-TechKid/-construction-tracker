const CleaningJob = require('../models/CleaningJob');
const mongoose = require('mongoose');
const Building = require('../models/Building');
const User = require('../models/User');
const catchAsync = require('../utils/catchAsync');
const AppError = require('../utils/appError');

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const CLEANING_TYPES = ['general_clean', 'touch_up', 'heavy_clean', 'move_in', 'move_out', 'other'];

const parseDateOnlyToUtcNoon = (value) => {
  if (typeof value !== 'string') return null;
  const m = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  const dt = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12, 0, 0, 0));
  return Number.isNaN(dt.getTime()) ? null : dt;
};

const parseQueryDateRange = (value, boundary) => {
  const dateOnly = parseDateOnlyToUtcNoon(value);
  if (dateOnly) {
    const y = dateOnly.getUTCFullYear();
    const m = dateOnly.getUTCMonth();
    const d = dateOnly.getUTCDate();
    if (boundary === 'start') return new Date(Date.UTC(y, m, d, 0, 0, 0, 0));
    return new Date(Date.UTC(y, m, d, 23, 59, 59, 999));
  }
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
};

const toNum = (val, fallback = 0) => {
  if (val === '' || val === null || val === undefined) return fallback;
  const n = Number(val);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
};

const calcEffectiveHoursFromClock = (clockIn, clockOut, breakMinutes = 0) => {
  if (!clockIn || !clockOut) return null;
  const m1 = String(clockIn).match(/^(\d{1,2}):(\d{2})$/);
  const m2 = String(clockOut).match(/^(\d{1,2}):(\d{2})$/);
  if (!m1 || !m2) return null;
  const startMin = Number(m1[1]) * 60 + Number(m1[2]);
  const endMin = Number(m2[1]) * 60 + Number(m2[2]);
  const diff = endMin - startMin - toNum(breakMinutes, 0);
  return diff > 0 ? Number((diff / 60).toFixed(2)) : 0;
};

const generateServiceNumber = async (serviceDate) => {
  const d = serviceDate ? new Date(serviceDate) : new Date();
  const year = Number.isNaN(d.getTime()) ? new Date().getUTCFullYear() : d.getUTCFullYear();
  const prefix = `CLN-${year}-`;
  const last = await CleaningJob.findOne({ serviceNumber: { $regex: `^${prefix}` } })
    .sort({ serviceNumber: -1 })
    .select('serviceNumber')
    .lean();
  let seq = 1;
  if (last?.serviceNumber) {
    const numPart = parseInt(last.serviceNumber.replace(prefix, ''), 10);
    if (Number.isFinite(numPart)) seq = numPart + 1;
  }
  return `${prefix}${String(seq).padStart(4, '0')}`;
};

const computeFinancialsAndAlerts = (doc) => {
  // Normalize workerLogs
  const workerLogs = Array.isArray(doc.workerLogs) ? doc.workerLogs.map((wl) => {
    const clockHrs = calcEffectiveHoursFromClock(wl.clockIn, wl.clockOut, wl.breakMinutes);
    const effectiveHours = toNum(wl.effectiveHours, 0) > 0 ? toNum(wl.effectiveHours, 0) : (clockHrs ?? 0);
    const returnHours = toNum(wl.returnHours, 0);
    const agreedRate = toNum(wl.agreedRate, 0);
    const paymentMode = ['hourly', 'per_unit', 'contract'].includes(wl.paymentMode) ? wl.paymentMode : 'hourly';
    let earnedAmount = toNum(wl.earnedAmount, 0);
    if (earnedAmount === 0 && agreedRate > 0) {
      earnedAmount = paymentMode === 'hourly'
        ? Number(((effectiveHours + returnHours) * agreedRate).toFixed(2))
        : agreedRate;
    }
    const paidAmount = toNum(wl.paidAmount, 0);
    const pendingBalance = Number((earnedAmount - paidAmount).toFixed(2));
    return {
      ...wl,
      effectiveHours,
      returnHours,
      paymentMode,
      agreedRate,
      earnedAmount,
      paidAmount,
      pendingBalance,
    };
  }) : [];

  const totalWorkerHours = workerLogs.reduce((s, w) => s + w.effectiveHours + w.returnHours, 0);
  const totalWorkerEarned = workerLogs.reduce((s, w) => s + w.earnedAmount, 0);

  // Return visits summary
  const returnVisits = Array.isArray(doc.returnVisits) ? doc.returnVisits : [];
  const returnVisitCostSum = returnVisits.reduce((s, rv) => s + toNum(rv.cost, 0), 0);

  // DSJ costs (fall back to legacy cost if breakdown is empty)
  const rawCosts = doc.dsjCosts || {};
  const labor = toNum(rawCosts.labor, totalWorkerEarned > 0 ? totalWorkerEarned : toNum(doc.cost, 0));
  const materials = toNum(rawCosts.materials, 0);
  const transport = toNum(rawCosts.transport, 0);
  const subcontract = toNum(rawCosts.subcontract, 0);
  const returnVisit = toNum(rawCosts.returnVisit, returnVisitCostSum);
  const other = toNum(rawCosts.other, 0);
  const totalCost = Number((labor + materials + transport + subcontract + returnVisit + other).toFixed(2));

  const dsjCosts = { labor, materials, transport, subcontract, returnVisit, other, total: totalCost };

  // Client billing & profit
  const rawBilling = doc.clientBilling || {};
  const billedAmount = toNum(rawBilling.billedAmount, toNum(doc.price, 0));
  const collectedAmount = toNum(rawBilling.collectedAmount, doc.paymentStatus === 'paid' ? billedAmount : 0);
  const pendingReceivable = Number((billedAmount - collectedAmount).toFixed(2));
  const estimatedProfit = Number((billedAmount - totalCost).toFixed(2));

  const clientBilling = { billedAmount, collectedAmount, pendingReceivable, estimatedProfit };

  // Pending / Red alert calculation
  const checklist = Array.isArray(doc.checklist) ? doc.checklist : [];
  const hasPendingChecklist = checklist.some(item => item.isPending === true);
  const hasPendingReturnVisit = returnVisits.some(rv => rv.status !== 'completed');
  const hasPendingText = Boolean(doc.pendingItems && String(doc.pendingItems).trim() !== '');
  const hasPendingAlert = hasPendingChecklist || hasPendingReturnVisit || hasPendingText;

  return {
    workerLogs,
    totalWorkerHours: Number(totalWorkerHours.toFixed(2)),
    dsjCosts,
    clientBilling,
    hasPendingAlert,
    apartmentOpen: hasPendingAlert,
  };
};

const normalizeCleaningPayload = async (body, currentUserId, existingDoc = null) => {
  const isCreate = !existingDoc;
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

  if (payload.cleaningType && !CLEANING_TYPES.includes(payload.cleaningType)) {
    payload.cleaningType = 'general_clean';
  }

  if (payload.serviceFrequency && !['one_time', 'recurring'].includes(payload.serviceFrequency)) {
    payload.serviceFrequency = 'one_time';
  }
  if (payload.serviceFrequency === 'one_time') {
    payload.recurrencePattern = '';
    payload.recurrenceNotes = '';
  }

  if (payload.roomsCleaned !== undefined) payload.roomsCleaned = toNum(payload.roomsCleaned, 0);
  if (payload.billingType && !['contract', 'hourly'].includes(payload.billingType)) {
    payload.billingType = 'contract';
  }
  if (payload.hoursWorked !== undefined) payload.hoursWorked = toNum(payload.hoursWorked, 0);
  if (payload.hourlyRate !== undefined) payload.hourlyRate = toNum(payload.hourlyRate, 0);
  if (payload.cost !== undefined) payload.cost = toNum(payload.cost, 0);
  if (payload.price !== undefined) payload.price = toNum(payload.price, 0);

  if (
    payload.billingType === 'hourly' &&
    payload.hoursWorked > 0 &&
    payload.hourlyRate > 0 &&
    (!payload.price || payload.price === 0)
  ) {
    payload.price = Number((payload.hoursWorked * payload.hourlyRate).toFixed(2));
  }

  // Resolve user name snapshots (use null so findByIdAndUpdate actually clears the field)
  const resolveUserName = async (idField, nameField) => {
    if (payload[idField] === '' || payload[idField] === null) {
      payload[idField] = null;
      payload[nameField] = '';
      return;
    }
    if (payload[idField] && mongoose.Types.ObjectId.isValid(payload[idField])) {
      const u = await User.findById(payload[idField]).select('name').lean();
      if (u?.name) payload[nameField] = u.name;
    } else if (payload[idField]) {
      delete payload[idField];
    }
  };

  if (isCreate && !payload.scheduledBy && currentUserId) {
    payload.scheduledBy = currentUserId;
  }
  if ('scheduledBy' in payload) await resolveUserName('scheduledBy', 'scheduledByName');
  if ('supervisor' in payload) await resolveUserName('supervisor', 'supervisorName');
  if ('returnAssignedTo' in payload) await resolveUserName('returnAssignedTo', 'returnAssignedToName');

  // Normalize workers array + keep explicit external worker string intact (allow clearing to '')
  if (Array.isArray(payload.workers)) {
    const validWorkerIds = payload.workers
      .map(w => (typeof w === 'object' && w?._id ? String(w._id) : String(w || '')))
      .filter(id => mongoose.Types.ObjectId.isValid(id));
    payload.workers = [...new Set(validWorkerIds)];
  } else if (payload.workers === null || payload.workers === '') {
    payload.workers = [];
  }

  if (typeof payload.worker === 'string') {
    payload.worker = payload.worker.trim();
  }

  // Normalize workerLogs user names
  if (Array.isArray(payload.workerLogs)) {
    const ids = payload.workerLogs
      .map(wl => (typeof wl.worker === 'object' ? wl.worker?._id : wl.worker))
      .filter(id => id && mongoose.Types.ObjectId.isValid(id));
    const userDocs = ids.length ? await User.find({ _id: { $in: ids } }).select('name').lean() : [];
    const nameMap = new Map(userDocs.map(u => [String(u._id), u.name]));
    payload.workerLogs = payload.workerLogs.map(wl => {
      const wId = typeof wl.worker === 'object' ? wl.worker?._id : wl.worker;
      const validId = wId && mongoose.Types.ObjectId.isValid(wId) ? wId : undefined;
      return {
        ...wl,
        worker: validId,
        workerName: wl.workerName || (validId ? nameMap.get(String(validId)) || '' : ''),
      };
    });
  }

  // Normalize returnVisits dates & assigned names
  if (Array.isArray(payload.returnVisits)) {
    const ids = payload.returnVisits
      .map(rv => (typeof rv.assignedTo === 'object' ? rv.assignedTo?._id : rv.assignedTo))
      .filter(id => id && mongoose.Types.ObjectId.isValid(id));
    const userDocs = ids.length ? await User.find({ _id: { $in: ids } }).select('name').lean() : [];
    const nameMap = new Map(userDocs.map(u => [String(u._id), u.name]));
    payload.returnVisits = payload.returnVisits.map(rv => {
      const aId = typeof rv.assignedTo === 'object' ? rv.assignedTo?._id : rv.assignedTo;
      const validId = aId && mongoose.Types.ObjectId.isValid(aId) ? aId : undefined;
      return {
        ...rv,
        assignedTo: validId,
        assignedToName: rv.assignedToName || (validId ? nameMap.get(String(validId)) || '' : ''),
        scheduledDate: rv.scheduledDate ? (parseDateOnlyToUtcNoon(String(rv.scheduledDate).slice(0, 10)) || new Date(rv.scheduledDate)) : undefined,
        actualDate: rv.actualDate ? (parseDateOnlyToUtcNoon(String(rv.actualDate).slice(0, 10)) || new Date(rv.actualDate)) : undefined,
        hours: toNum(rv.hours, 0),
        cost: toNum(rv.cost, 0),
      };
    });
  }

  // Default checklist on create if none provided
  if (isCreate && !Array.isArray(payload.checklist)) {
    payload.checklist = CleaningJob.DEFAULT_CHECKLIST.map(item => ({ ...item }));
  }

  // Merge with existing doc to compute derived financials & pending alerts accurately
  const merged = existingDoc ? { ...existingDoc.toObject(), ...payload } : payload;
  const computed = computeFinancialsAndAlerts(merged);

  payload.workerLogs = computed.workerLogs;
  payload.dsjCosts = computed.dsjCosts;
  payload.clientBilling = computed.clientBilling;
  payload.hasPendingAlert = computed.hasPendingAlert;
  payload.apartmentOpen = computed.apartmentOpen;

  // Keep legacy top-level cost/price/hours/paymentStatus synced
  payload.cost = computed.dsjCosts.total;
  payload.price = computed.clientBilling.billedAmount;
  if (computed.totalWorkerHours > 0 && (!payload.hoursWorked || payload.hoursWorked === 0)) {
    payload.hoursWorked = computed.totalWorkerHours;
  }
  if (computed.clientBilling.billedAmount > 0 && computed.clientBilling.collectedAmount >= computed.clientBilling.billedAmount) {
    payload.paymentStatus = 'paid';
  }

  if (isCreate && !payload.serviceNumber) {
    payload.serviceNumber = await generateServiceNumber(payload.serviceDate);
  }

  return payload;
};

const populateJobQuery = (query) =>
  query
    .populate({ path: 'building', select: 'name address' })
    .populate({ path: 'scheduledBy', select: 'name email' })
    .populate({ path: 'supervisor', select: 'name email' })
    .populate({ path: 'returnAssignedTo', select: 'name email' })
    .populate({ path: 'workers', select: 'name email' })
    .populate({ path: 'workerLogs.worker', select: 'name email' })
    .populate({ path: 'returnVisits.assignedTo', select: 'name email' })
    .populate({ path: 'finalApproval.approvedBy', select: 'name email' })
    .populate({ path: 'createdBy', select: 'name email' });

const hydrateLegacyJob = (job, buildingById) => {
  const buildingValue = job.building;
  const buildingIdStr = (buildingValue === undefined || buildingValue === null) ? null : String(buildingValue);
  const computed = computeFinancialsAndAlerts(job);

  const hydrated = {
    ...job,
    cleaningType: job.cleaningType || 'general_clean',
    serviceFrequency: job.serviceFrequency || 'one_time',
    billingType: job.billingType || 'contract',
    roomsCleaned: job.roomsCleaned ?? 0,
    hoursWorked: job.hoursWorked ?? computed.totalWorkerHours ?? 0,
    hourlyRate: job.hourlyRate ?? 0,
    workers: Array.isArray(job.workers) ? job.workers : [],
    checklist: Array.isArray(job.checklist) ? job.checklist : [],
    photos: Array.isArray(job.photos) ? job.photos : [],
    workerLogs: computed.workerLogs,
    dsjCosts: computed.dsjCosts,
    clientBilling: computed.clientBilling,
    returnVisits: Array.isArray(job.returnVisits) ? job.returnVisits : [],
    hasPendingAlert: computed.hasPendingAlert,
    apartmentOpen: computed.apartmentOpen,
    pendingItems: job.pendingItems || '',
    incidents: job.incidents || '',
    supervisorObservations: job.supervisorObservations || '',
    notes: job.notes || '',
    roomDetails: job.roomDetails || '',
    recurrencePattern: job.recurrencePattern || '',
    recurrenceNotes: job.recurrenceNotes || '',
  };

  if (buildingIdStr && mongoose.Types.ObjectId.isValid(buildingIdStr)) {
    const b = buildingById.get(buildingIdStr);
    hydrated.building = b ? { _id: b._id, name: b.name } : { _id: buildingIdStr, name: '' };
  } else if (typeof buildingValue === 'string' && buildingValue.trim() !== '') {
    hydrated.building = { name: buildingValue };
  } else {
    hydrated.building = null;
  }

  return hydrated;
};

// Get all cleaning jobs with filtering
exports.getAllCleaningJobs = catchAsync(async (req, res, next) => {
  const {
    building,
    buildingId,
    unit,
    startDate,
    endDate,
    worker,
    paymentStatus,
    status,
    cleaningType,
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

  if (unit && unit !== 'null' && unit !== 'undefined') {
    filter.unit = { $regex: String(unit).trim(), $options: 'i' };
  }

  if (worker && worker !== 'null' && worker !== 'undefined') {
    if (mongoose.Types.ObjectId.isValid(worker)) {
      filter.$or = [{ workers: worker }, { 'workerLogs.worker': worker }];
    } else {
      filter.worker = { $regex: String(worker), $options: 'i' };
    }
  }

  if (status && status !== 'null' && status !== 'undefined') filter.status = status;
  if (cleaningType && cleaningType !== 'null' && cleaningType !== 'undefined') filter.cleaningType = cleaningType;
  if (serviceFrequency && serviceFrequency !== 'null' && serviceFrequency !== 'undefined') filter.serviceFrequency = serviceFrequency;
  if (billingType && billingType !== 'null' && billingType !== 'undefined') filter.billingType = billingType;

  if (scheduledBy && scheduledBy !== 'null' && scheduledBy !== 'undefined' && mongoose.Types.ObjectId.isValid(scheduledBy)) {
    filter.scheduledBy = scheduledBy;
  }

  if (subcategory && subcategory !== 'null' && subcategory !== 'undefined') {
    filter.subcategory = { $regex: String(subcategory), $options: 'i' };
  }

  if (observations && observations !== 'null' && observations !== 'undefined') {
    const regex = { $regex: String(observations), $options: 'i' };
    const textOr = [
      { observations: regex },
      { pendingItems: regex },
      { notes: regex },
      { incidents: regex },
      { supervisorObservations: regex },
      { roomDetails: regex },
      { serviceNumber: regex },
      { unit: regex },
    ];
    if (filter.$or) {
      filter.$and = [{ $or: filter.$or }, { $or: textOr }];
      delete filter.$or;
    } else {
      filter.$or = textOr;
    }
  }

  if (hasPendingItems === 'true') {
    const pendingOr = [
      { hasPendingAlert: true },
      { 'checklist.isPending': true },
      { 'returnVisits.status': 'pending' },
      { pendingItems: { $exists: true, $nin: ['', null] } },
    ];
    if (filter.$or) {
      filter.$and = [...(filter.$and || []), { $or: filter.$or }, { $or: pendingOr }];
      delete filter.$or;
    } else {
      filter.$or = pendingOr;
    }
  }

  if (paymentStatus && paymentStatus !== 'null' && paymentStatus !== 'undefined') {
    filter.paymentStatus = paymentStatus;
  }

  const dateRange = {};
  const startDateObj = (startDate && startDate !== 'null' && startDate !== 'undefined') ? parseQueryDateRange(startDate, 'start') : null;
  const endDateObj = (endDate && endDate !== 'null' && endDate !== 'undefined') ? parseQueryDateRange(endDate, 'end') : null;
  if (startDateObj) dateRange.$gte = startDateObj;
  if (endDateObj) dateRange.$lte = endDateObj;
  if (Object.keys(dateRange).length > 0) filter.serviceDate = dateRange;

  const rawCleaningJobs = await CleaningJob.find(filter)
    .populate({ path: 'scheduledBy', select: 'name email' })
    .populate({ path: 'supervisor', select: 'name email' })
    .populate({ path: 'returnAssignedTo', select: 'name email' })
    .populate({ path: 'workers', select: 'name email' })
    .populate({ path: 'workerLogs.worker', select: 'name email' })
    .populate({ path: 'returnVisits.assignedTo', select: 'name email' })
    .populate({ path: 'finalApproval.approvedBy', select: 'name email' })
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

  const cleaningJobs = rawCleaningJobs.map(job => hydrateLegacyJob(job, buildingById));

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

// Get pending red-alert cleaning jobs (for Notification Bell & Pending Queue)
exports.getPendingCleaningAlerts = catchAsync(async (req, res) => {
  const filter = {
    $or: [
      { hasPendingAlert: true },
      { 'checklist.isPending': true },
      { 'returnVisits.status': 'pending' },
      { pendingItems: { $exists: true, $nin: ['', null] } },
    ],
  };

  const raw = await populateJobQuery(
    CleaningJob.find(filter).sort({ serviceDate: -1, updatedAt: -1 }).limit(100)
  ).lean();

  const alerts = raw.map(job => ({
    ...job,
    ...computeFinancialsAndAlerts(job),
  }));

  res.status(200).json({
    status: 'success',
    results: alerts.length,
    data: { alerts },
  });
});

// Permanent Apartment History with explicit 'Sin servicios registrados / No services recorded' empty months
exports.getApartmentHistory = catchAsync(async (req, res, next) => {
  const { buildingId, unit, year, month, startDate, endDate, allHistory } = req.query;

  if (!buildingId || !mongoose.Types.ObjectId.isValid(buildingId)) {
    return next(new AppError('Please select a valid building to view apartment history.', 400));
  }

  const filter = { building: buildingId };
  if (unit && String(unit).trim() !== '') {
    const escaped = String(unit).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter.unit = { $regex: `^${escaped}$`, $options: 'i' };
  }

  const targetYear = year ? parseInt(year, 10) : new Date().getUTCFullYear();
  if (allHistory !== 'true') {
    if (startDate || endDate) {
      filter.serviceDate = {};
      if (startDate) filter.serviceDate.$gte = parseQueryDateRange(startDate, 'start');
      if (endDate) filter.serviceDate.$lte = parseQueryDateRange(endDate, 'end');
    } else if (year && month) {
      const mIdx = parseInt(month, 10) - 1;
      const start = new Date(Date.UTC(targetYear, mIdx, 1, 0, 0, 0, 0));
      const end = new Date(Date.UTC(targetYear, mIdx + 1, 0, 23, 59, 59, 999));
      filter.serviceDate = { $gte: start, $lte: end };
    } else if (year) {
      const start = new Date(Date.UTC(targetYear, 0, 1, 0, 0, 0, 0));
      const end = new Date(Date.UTC(targetYear, 11, 31, 23, 59, 59, 999));
      filter.serviceDate = { $gte: start, $lte: end };
    }
  }

  const rawJobs = await populateJobQuery(
    CleaningJob.find(filter).sort({ serviceDate: -1, createdAt: -1 })
  ).lean();

  const building = await Building.findById(buildingId).select('name address').lean();
  const buildingMap = new Map(building ? [[String(building._id), building]] : []);
  const jobs = rawJobs.map(j => hydrateLegacyJob(j, buildingMap));

  // Type counts
  const countsByType = CLEANING_TYPES.reduce((acc, t) => ({ ...acc, [t]: 0 }), {});
  let totalBilled = 0;
  let totalCollected = 0;
  let totalCost = 0;
  let totalHours = 0;
  let totalReturnHours = 0;
  let openPendingCount = 0;

  jobs.forEach(j => {
    const t = CLEANING_TYPES.includes(j.cleaningType) ? j.cleaningType : 'general_clean';
    countsByType[t] = (countsByType[t] || 0) + 1;
    totalBilled += j.clientBilling?.billedAmount || 0;
    totalCollected += j.clientBilling?.collectedAmount || 0;
    totalCost += j.dsjCosts?.total || 0;
    totalHours += j.hoursWorked || 0;
    totalReturnHours += (j.workerLogs || []).reduce((s, w) => s + (w.returnHours || 0), 0);
    if (j.hasPendingAlert) openPendingCount += 1;
  });

  // Monthly breakdown (explicitly marking months with 0 services!)
  const monthlyBreakdown = [];
  for (let m = 0; m < 12; m++) {
    const monthJobs = jobs.filter(j => {
      const d = j.serviceDate ? new Date(j.serviceDate) : null;
      return d && d.getUTCFullYear() === targetYear && d.getUTCMonth() === m;
    });
    monthlyBreakdown.push({
      year: targetYear,
      month: m + 1,
      monthName: MONTH_NAMES[m],
      count: monthJobs.length,
      hasServices: monthJobs.length > 0,
      label: monthJobs.length > 0 ? `${monthJobs.length} service(s)` : 'Sin servicios registrados / No services recorded',
      totalBilled: Number(monthJobs.reduce((s, j) => s + (j.clientBilling?.billedAmount || 0), 0).toFixed(2)),
      totalCost: Number(monthJobs.reduce((s, j) => s + (j.dsjCosts?.total || 0), 0).toFixed(2)),
      pendingCount: monthJobs.filter(j => j.hasPendingAlert).length,
    });
  }

  res.status(200).json({
    status: 'success',
    data: {
      building: building || null,
      unit: unit || 'All Units',
      year: targetYear,
      totalVisits: jobs.length,
      countsByType,
      openPendingCount,
      financialTotals: {
        totalBilled: Number(totalBilled.toFixed(2)),
        totalCollected: Number(totalCollected.toFixed(2)),
        pendingReceivable: Number((totalBilled - totalCollected).toFixed(2)),
        totalCost: Number(totalCost.toFixed(2)),
        estimatedProfit: Number((totalBilled - totalCost).toFixed(2)),
        totalHours: Number(totalHours.toFixed(2)),
        totalReturnHours: Number(totalReturnHours.toFixed(2)),
      },
      monthlyBreakdown,
      jobs,
    },
  });
});

// Weekly / Monthly / Annual Cleaning Reports (By Worker, By DSJ, By Apartment, By Property)
exports.getCleaningReports = catchAsync(async (req, res) => {
  const { period = 'annual', year, month, startDate, endDate, buildingId } = req.query;
  const filter = {};

  if (buildingId && buildingId !== 'all' && mongoose.Types.ObjectId.isValid(buildingId)) {
    filter.building = buildingId;
  }

  const now = new Date();
  const targetYear = year ? parseInt(year, 10) : now.getUTCFullYear();
  let rangeStart = null;
  let rangeEnd = null;

  if (period === 'custom' && (startDate || endDate)) {
    if (startDate) rangeStart = parseQueryDateRange(startDate, 'start');
    if (endDate) rangeEnd = parseQueryDateRange(endDate, 'end');
  } else if (period === 'weekly') {
    const day = now.getUTCDay();
    const diff = (day === 0 ? -6 : 1) - day;
    rangeStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + diff, 0, 0, 0, 0));
    rangeEnd = new Date(rangeStart.getTime() + 6 * 24 * 60 * 60 * 1000 + (23 * 3600 + 59 * 60 + 59) * 1000);
  } else if (period === 'monthly') {
    const mIdx = month ? parseInt(month, 10) - 1 : now.getUTCMonth();
    rangeStart = new Date(Date.UTC(targetYear, mIdx, 1, 0, 0, 0, 0));
    rangeEnd = new Date(Date.UTC(targetYear, mIdx + 1, 0, 23, 59, 59, 999));
  } else if (period === 'annual') {
    rangeStart = new Date(Date.UTC(targetYear, 0, 1, 0, 0, 0, 0));
    rangeEnd = new Date(Date.UTC(targetYear, 11, 31, 23, 59, 59, 999));
  }

  if (rangeStart || rangeEnd) {
    filter.serviceDate = {};
    if (rangeStart) filter.serviceDate.$gte = rangeStart;
    if (rangeEnd) filter.serviceDate.$lte = rangeEnd;
  }

  const rawJobs = await populateJobQuery(CleaningJob.find(filter).sort({ serviceDate: -1 })).lean();
  const buildingIds = rawJobs.map(j => String(j.building?._id || j.building || '')).filter(id => mongoose.Types.ObjectId.isValid(id));
  const buildings = buildingIds.length ? await Building.find({ _id: { $in: buildingIds } }).select('name').lean() : [];
  const buildingMap = new Map(buildings.map(b => [String(b._id), b]));
  const jobs = rawJobs.map(j => hydrateLegacyJob(j, buildingMap));

  // 1. By DSJ (Company Financial Summary)
  const byDSJ = {
    totalServices: jobs.length,
    openPendingServices: 0,
    totalHours: 0,
    totalBilled: 0,
    totalCollected: 0,
    pendingReceivable: 0,
    totalLabor: 0,
    totalMaterials: 0,
    totalTransport: 0,
    totalSubcontract: 0,
    totalReturnVisitCost: 0,
    totalOtherCost: 0,
    totalCost: 0,
    estimatedProfit: 0,
    byType: CLEANING_TYPES.reduce((acc, t) => ({ ...acc, [t]: 0 }), {}),
  };

  const workerMap = new Map();
  const aptMap = new Map();
  const propMap = new Map();

  jobs.forEach(j => {
    const bName = j.building?.name || 'Unknown Property';
    const bId = String(j.building?._id || bName);
    const unitLabel = j.unit || 'General';
    const aptKey = `${bId}::${unitLabel.toLowerCase()}`;
    const type = CLEANING_TYPES.includes(j.cleaningType) ? j.cleaningType : 'general_clean';

    byDSJ.byType[type] = (byDSJ.byType[type] || 0) + 1;
    if (j.hasPendingAlert) byDSJ.openPendingServices += 1;
    byDSJ.totalHours += j.hoursWorked || 0;
    byDSJ.totalBilled += j.clientBilling.billedAmount || 0;
    byDSJ.totalCollected += j.clientBilling.collectedAmount || 0;
    byDSJ.totalLabor += j.dsjCosts.labor || 0;
    byDSJ.totalMaterials += j.dsjCosts.materials || 0;
    byDSJ.totalTransport += j.dsjCosts.transport || 0;
    byDSJ.totalSubcontract += j.dsjCosts.subcontract || 0;
    byDSJ.totalReturnVisitCost += j.dsjCosts.returnVisit || 0;
    byDSJ.totalOtherCost += j.dsjCosts.other || 0;
    byDSJ.totalCost += j.dsjCosts.total || 0;

    // 2. By Worker
    if (Array.isArray(j.workerLogs) && j.workerLogs.length > 0) {
      j.workerLogs.forEach(wl => {
        const wKey = String(wl.worker?._id || wl.worker || wl.workerName || 'Unassigned');
        const wName = wl.worker?.name || wl.workerName || 'Unassigned';
        if (!workerMap.has(wKey)) {
          workerMap.set(wKey, {
            workerId: wKey,
            workerName: wName,
            totalHours: 0,
            returnHours: 0,
            jobCount: 0,
            byType: {},
            buildings: new Set(),
            units: new Set(),
            totalEarned: 0,
            totalPaid: 0,
            pendingBalance: 0,
          });
        }
        const row = workerMap.get(wKey);
        row.totalHours += (wl.effectiveHours || 0) + (wl.returnHours || 0);
        row.returnHours += wl.returnHours || 0;
        row.jobCount += 1;
        row.byType[type] = (row.byType[type] || 0) + 1;
        row.buildings.add(bName);
        row.units.add(`${bName} / ${unitLabel}`);
        row.totalEarned += wl.earnedAmount || 0;
        row.totalPaid += wl.paidAmount || 0;
        row.pendingBalance += wl.pendingBalance || 0;
      });
    } else {
      const sysNames = Array.isArray(j.workers) ? j.workers.map(w => w?.name).map(s => String(s || '').trim()).filter(Boolean) : [];
      const extNames = String(j.worker || '').split(',').map(s => s.trim()).filter(Boolean);
      const seen = new Set();
      const mergedNames = [];
      [...sysNames, ...extNames].forEach(n => {
        const key = n.toLowerCase();
        if (!seen.has(key)) {
          seen.add(key);
          mergedNames.push(n);
        }
      });
      const wName = mergedNames.join(', ') || 'Unassigned';
      if (!workerMap.has(wName)) {
        workerMap.set(wName, {
          workerId: wName,
          workerName: wName,
          totalHours: 0,
          returnHours: 0,
          jobCount: 0,
          byType: {},
          buildings: new Set(),
          units: new Set(),
          totalEarned: 0,
          totalPaid: 0,
          pendingBalance: 0,
        });
      }
      const row = workerMap.get(wName);
      row.totalHours += j.hoursWorked || 0;
      row.jobCount += 1;
      row.byType[type] = (row.byType[type] || 0) + 1;
      row.buildings.add(bName);
      row.units.add(`${bName} / ${unitLabel}`);
      row.totalEarned += j.dsjCosts.labor || 0;
    }

    // 3. By Apartment
    if (!aptMap.has(aptKey)) {
      aptMap.set(aptKey, {
        buildingId: bId,
        buildingName: bName,
        unit: unitLabel,
        visits: 0,
        pendingVisits: 0,
        dates: [],
        types: {},
        totalHours: 0,
        totalCost: 0,
        totalBilled: 0,
        estimatedProfit: 0,
      });
    }
    const apt = aptMap.get(aptKey);
    apt.visits += 1;
    if (j.hasPendingAlert) apt.pendingVisits += 1;
    if (j.serviceDate) apt.dates.push(String(j.serviceDate).slice(0, 10));
    apt.types[type] = (apt.types[type] || 0) + 1;
    apt.totalHours += j.hoursWorked || 0;
    apt.totalCost += j.dsjCosts.total || 0;
    apt.totalBilled += j.clientBilling.billedAmount || 0;
    apt.estimatedProfit += j.clientBilling.estimatedProfit || 0;

    // 4. By Property/Building
    if (!propMap.has(bId)) {
      propMap.set(bId, {
        buildingId: bId,
        buildingName: bName,
        unitsSet: new Set(),
        totalServices: 0,
        pendingServices: 0,
        byType: {},
        totalHours: 0,
        totalCost: 0,
        totalBilled: 0,
        totalCollected: 0,
        estimatedProfit: 0,
      });
    }
    const prop = propMap.get(bId);
    prop.unitsSet.add(unitLabel.toLowerCase());
    prop.totalServices += 1;
    if (j.hasPendingAlert) prop.pendingServices += 1;
    prop.byType[type] = (prop.byType[type] || 0) + 1;
    prop.totalHours += j.hoursWorked || 0;
    prop.totalCost += j.dsjCosts.total || 0;
    prop.totalBilled += j.clientBilling.billedAmount || 0;
    prop.totalCollected += j.clientBilling.collectedAmount || 0;
    prop.estimatedProfit += j.clientBilling.estimatedProfit || 0;
  });

  byDSJ.pendingReceivable = Number((byDSJ.totalBilled - byDSJ.totalCollected).toFixed(2));
  byDSJ.estimatedProfit = Number((byDSJ.totalBilled - byDSJ.totalCost).toFixed(2));
  byDSJ.totalHours = Number(byDSJ.totalHours.toFixed(2));
  byDSJ.totalBilled = Number(byDSJ.totalBilled.toFixed(2));
  byDSJ.totalCollected = Number(byDSJ.totalCollected.toFixed(2));
  byDSJ.totalCost = Number(byDSJ.totalCost.toFixed(2));

  const byWorker = Array.from(workerMap.values()).map(w => ({
    ...w,
    totalHours: Number(w.totalHours.toFixed(2)),
    returnHours: Number(w.returnHours.toFixed(2)),
    totalEarned: Number(w.totalEarned.toFixed(2)),
    totalPaid: Number(w.totalPaid.toFixed(2)),
    pendingBalance: Number(w.pendingBalance.toFixed(2)),
    buildings: Array.from(w.buildings),
    unitsCount: w.units.size,
  })).sort((a, b) => b.totalHours - a.totalHours);

  const byApartment = Array.from(aptMap.values()).map(a => ({
    ...a,
    totalHours: Number(a.totalHours.toFixed(2)),
    totalCost: Number(a.totalCost.toFixed(2)),
    totalBilled: Number(a.totalBilled.toFixed(2)),
    estimatedProfit: Number(a.estimatedProfit.toFixed(2)),
  })).sort((a, b) => b.visits - a.visits);

  const byProperty = Array.from(propMap.values()).map(p => ({
    buildingId: p.buildingId,
    buildingName: p.buildingName,
    uniqueUnitsServiced: p.unitsSet.size,
    totalServices: p.totalServices,
    pendingServices: p.pendingServices,
    byType: p.byType,
    totalHours: Number(p.totalHours.toFixed(2)),
    totalCost: Number(p.totalCost.toFixed(2)),
    totalBilled: Number(p.totalBilled.toFixed(2)),
    totalCollected: Number(p.totalCollected.toFixed(2)),
    estimatedProfit: Number(p.estimatedProfit.toFixed(2)),
  })).sort((a, b) => b.totalBilled - a.totalBilled);

  res.status(200).json({
    status: 'success',
    data: {
      period,
      rangeStart,
      rangeEnd,
      byDSJ,
      byWorker,
      byApartment,
      byProperty,
    },
  });
});

// Get distinct cleaning job subcategories
exports.getCleaningJobSubcategories = catchAsync(async (req, res) => {
  const subcategories = await CleaningJob.distinct('subcategory', {
    subcategory: { $exists: true, $nin: [null, ''] },
  });
  const normalized = subcategories.map(s => (typeof s === 'string' ? s.trim() : '')).filter(Boolean).sort((a, b) => a.localeCompare(b));
  res.status(200).json({
    status: 'success',
    results: normalized.length,
    data: { subcategories: normalized },
  });
});

// Create a new cleaning job
exports.createCleaningJob = catchAsync(async (req, res, next) => {
  const payload = await normalizeCleaningPayload(req.body, req.user._id, null);

  if (!payload.building) {
    return next(new AppError('Building is required.', 400));
  }
  if (!mongoose.Types.ObjectId.isValid(payload.building)) {
    return next(new AppError('Invalid building id.', 400));
  }

  // Enforce red-alert completion gate on create
  if (payload.status === 'completed' && payload.hasPendingAlert) {
    return next(new AppError('Cannot mark cleaning service as Completed while pending tasks or return visits are still open.', 400));
  }

  const created = await CleaningJob.create({ ...payload, createdBy: req.user._id });
  const newCleaningJob = await populateJobQuery(CleaningJob.findById(created._id));

  res.status(201).json({
    status: 'success',
    data: { cleaningJob: newCleaningJob },
  });
});

// Update a cleaning job
exports.updateCleaningJob = catchAsync(async (req, res, next) => {
  const existing = await CleaningJob.findById(req.params.id);
  if (!existing) {
    return next(new AppError('No cleaning job found with that ID', 404));
  }

  const payload = await normalizeCleaningPayload(req.body, req.user._id, existing);

  if (payload.building && !mongoose.Types.ObjectId.isValid(payload.building)) {
    return next(new AppError('Invalid building id.', 400));
  }

  // Enforce red-alert completion gate: cannot close until pending tasks are resolved!
  const targetStatus = payload.status || existing.status;
  if (targetStatus === 'completed' && payload.hasPendingAlert) {
    return next(new AppError('Cannot mark Completed while there are unresolved pending tasks or return visits. Resolve all pending items first.', 400));
  }

  const updated = await CleaningJob.findByIdAndUpdate(req.params.id, payload, {
    new: true,
    runValidators: true,
  });

  const populated = await populateJobQuery(CleaningJob.findById(updated._id));

  res.status(200).json({
    status: 'success',
    data: { cleaningJob: populated },
  });
});

// Supervisor final validation & approval
exports.approveCleaningJob = catchAsync(async (req, res, next) => {
  const job = await CleaningJob.findById(req.params.id);
  if (!job) return next(new AppError('No cleaning job found with that ID', 404));

  const computed = computeFinancialsAndAlerts(job.toObject());
  if (computed.hasPendingAlert) {
    return next(new AppError('Cannot approve & close this apartment while pending tasks or return visits remain open.', 400));
  }

  job.finalApproval = {
    approved: true,
    approvedBy: req.user._id,
    approvedByName: req.user.name || '',
    approvedAt: new Date(),
    notes: req.body?.notes || '',
  };
  job.status = 'completed';
  job.hasPendingAlert = false;
  job.apartmentOpen = false;
  await job.save();

  const populated = await populateJobQuery(CleaningJob.findById(job._id));
  res.status(200).json({
    status: 'success',
    data: { cleaningJob: populated },
  });
});

// Add or resolve a return visit / touch-up request
exports.manageReturnVisit = catchAsync(async (req, res, next) => {
  const job = await CleaningJob.findById(req.params.id);
  if (!job) return next(new AppError('No cleaning job found with that ID', 404));

  const { action, returnVisitId, reason, description, assignedTo, scheduledDate, actualDate, hours, cost, closureNotes, closurePhotoUrl } = req.body;

  if (!Array.isArray(job.returnVisits)) job.returnVisits = [];

  if (action === 'add') {
    let assignedToName = '';
    const validAssigned = assignedTo && mongoose.Types.ObjectId.isValid(assignedTo) ? assignedTo : undefined;
    if (validAssigned) {
      const u = await User.findById(validAssigned).select('name').lean();
      assignedToName = u?.name || '';
    }
    job.returnVisits.push({
      reason: reason || 'touch_up',
      description: description || '',
      assignedTo: validAssigned,
      assignedToName,
      scheduledDate: scheduledDate ? (parseDateOnlyToUtcNoon(String(scheduledDate).slice(0, 10)) || new Date(scheduledDate)) : undefined,
      hours: toNum(hours, 0),
      cost: toNum(cost, 0),
      status: 'pending',
    });
    if (job.status === 'completed') job.status = 'in_progress';
    job.finalApproval = { ...(job.finalApproval || {}), approved: false };
  } else if (action === 'resolve' && returnVisitId) {
    const rv = job.returnVisits.id(returnVisitId);
    if (!rv) return next(new AppError('Return visit not found', 404));
    rv.status = 'completed';
    rv.actualDate = actualDate ? (parseDateOnlyToUtcNoon(String(actualDate).slice(0, 10)) || new Date(actualDate)) : new Date();
    if (hours !== undefined) rv.hours = toNum(hours, 0);
    if (cost !== undefined) rv.cost = toNum(cost, 0);
    if (closureNotes !== undefined) rv.closureNotes = closureNotes;
    if (closurePhotoUrl !== undefined) rv.closurePhotoUrl = closurePhotoUrl;
    rv.completedAt = new Date();
    rv.completedBy = req.user._id;
  } else {
    return next(new AppError('Invalid return visit action', 400));
  }

  const computed = computeFinancialsAndAlerts(job.toObject());
  job.dsjCosts = computed.dsjCosts;
  job.clientBilling = computed.clientBilling;
  job.cost = computed.dsjCosts.total;
  job.hasPendingAlert = computed.hasPendingAlert;
  job.apartmentOpen = computed.apartmentOpen;

  await job.save();
  const populated = await populateJobQuery(CleaningJob.findById(job._id));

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
