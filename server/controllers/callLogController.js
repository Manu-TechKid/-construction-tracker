const CallLog = require('../models/CallLog');
const Reminder = require('../models/Reminder');
const Building = require('../models/Building');
const AppError = require('../utils/appError');
const catchAsync = require('../utils/catchAsync');

const MS_PER_DAY = 24 * 60 * 60 * 1000;

const normalizeReminderDays = (value) => {
  if (value === undefined || value === null || value === '') return 2;
  const num = Number(value);
  if (!Number.isFinite(num)) return 2;
  return Math.min(30, Math.max(0, Math.round(num)));
};

const toUtcNoonDate = (value) => {
  if (!value) return null;
  if (typeof value === 'string') {
    const m = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (m) {
      return new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12, 0, 0, 0));
    }
  }
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 12, 0, 0, 0));
};

const computeReminderDate = (followUpDate, daysBefore) => {
  const base = toUtcNoonDate(followUpDate);
  if (!base) return null;
  return new Date(base.getTime() - normalizeReminderDays(daysBefore) * MS_PER_DAY);
};

const startOfUtcDay = (d = new Date()) =>
  new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 0, 0, 0, 0));

const endOfUtcDay = (d = new Date()) =>
  new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 23, 59, 59, 999));

const formatDateLabel = (dateVal) => {
  if (!dateVal) return '';
  const d = new Date(dateVal);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
};

const computeFollowUpMeta = (call) => {
  const next = call?.nextAction;
  if (!next?.date) return null;

  const status = next.status || 'pending';
  const daysBefore = normalizeReminderDays(next.reminderDaysBefore);
  const callbackDate = toUtcNoonDate(next.date);
  if (!callbackDate) return null;

  const reminderDate = next.reminderDate
    ? toUtcNoonDate(next.reminderDate)
    : computeReminderDate(callbackDate, daysBefore);

  const todayStart = startOfUtcDay(new Date());
  const callbackStart = startOfUtcDay(callbackDate);
  const reminderStart = reminderDate ? startOfUtcDay(reminderDate) : callbackStart;

  const daysUntilCallback = Math.round((callbackStart.getTime() - todayStart.getTime()) / MS_PER_DAY);
  const isReminderDue = status === 'pending' && todayStart.getTime() >= reminderStart.getTime();

  let urgency = 'scheduled';
  if (status === 'completed') urgency = 'completed';
  else if (status === 'cancelled') urgency = 'cancelled';
  else if (daysUntilCallback < 0) urgency = 'overdue';
  else if (daysUntilCallback === 0) urgency = 'due_today';
  else if (isReminderDue) urgency = 'upcoming';

  return {
    status,
    callbackDate,
    reminderDate,
    reminderDaysBefore: daysBefore,
    daysUntilCallback,
    isReminderDue,
    urgency,
  };
};

const populateCall = (query) =>
  query
    .populate({ path: 'building', select: 'name address', options: { strictPopulate: false } })
    .populate({ path: 'createdBy', select: 'name email', options: { strictPopulate: false } })
    .populate({ path: 'nextAction.assignedTo', select: 'name email', options: { strictPopulate: false } })
    .populate({ path: 'nextAction.completedBy', select: 'name email', options: { strictPopulate: false } });

const syncLinkedReminder = async (callDoc, userId) => {
  try {
    const next = callDoc.nextAction;
    const existingRef = next?.reminderRef;

    // Prospect calls or calls without a follow-up date cannot link to a Building Reminder
    if (!next?.date || callDoc.isProspect || !callDoc.building) {
      if (existingRef) {
        await Reminder.findByIdAndDelete(existingRef);
        callDoc.nextAction.reminderRef = undefined;
        await callDoc.save();
      }
      return;
    }

    const buildingId = callDoc.building._id || callDoc.building;
    const building = await Building.findById(buildingId).select('name').lean();
    const targetName = callDoc.contactName
      ? `${building?.name || 'Client'} (${callDoc.contactName})`
      : (building?.name || 'Client');

    const title = `Call Follow-Up: ${targetName}`;
    const callbackLabel = formatDateLabel(next.date);
    const descriptionParts = [`Follow-up call scheduled for ${callbackLabel}.`];
    if (callDoc.contactPhone) descriptionParts.push(`Phone: ${callDoc.contactPhone}`);
    if (next.note) descriptionParts.push(`Note: ${next.note}`);
    else if (callDoc.notes) descriptionParts.push(`Call notes: ${callDoc.notes}`);

    const reminderDue = next.reminderDate || computeReminderDate(next.date, next.reminderDaysBefore) || next.date;
    const reminderStatus = next.status === 'completed'
      ? 'completed'
      : (reminderDue < startOfUtcDay(new Date()) ? 'overdue' : 'pending');

    if (existingRef) {
      const updatedReminder = await Reminder.findByIdAndUpdate(
        existingRef,
        {
          building: buildingId,
          title,
          description: descriptionParts.join(' '),
          dueDate: reminderDue,
          status: reminderStatus,
          completedAt: next.status === 'completed' ? (next.completedAt || new Date()) : undefined,
        },
        { new: true }
      );
      if (updatedReminder) return;
    }

    // Create new Reminder only when follow-up is still active (pending)
    if (next.status !== 'completed' && next.status !== 'cancelled') {
      const reminder = await Reminder.create({
        building: buildingId,
        type: 'building',
        title,
        description: descriptionParts.join(' '),
        dueDate: reminderDue,
        status: reminderStatus,
        priority: 'high',
        category: 'other',
        createdBy: next.assignedTo || userId,
      });
      callDoc.nextAction.reminderRef = reminder._id;
      await callDoc.save();
    }
  } catch (err) {
    // Do not fail call log save if Reminder sync has an issue
    console.error('Failed to sync CallLog follow-up reminder:', err.message);
  }
};

const prepareNextAction = (nextActionInput, existingNextAction, userId) => {
  if (!nextActionInput || !nextActionInput.date) {
    return undefined;
  }

  const callbackDate = toUtcNoonDate(nextActionInput.date);
  if (!callbackDate) return undefined;

  const reminderDaysBefore = normalizeReminderDays(
    nextActionInput.reminderDaysBefore ?? existingNextAction?.reminderDaysBefore ?? 2
  );
  const reminderDate = computeReminderDate(callbackDate, reminderDaysBefore);
  const status = nextActionInput.status || existingNextAction?.status || 'pending';
  const assignedTo = nextActionInput.assignedTo || existingNextAction?.assignedTo || userId;

  return {
    date: callbackDate,
    type: nextActionInput.type || 'phone',
    note: nextActionInput.note || '',
    reminderDaysBefore,
    reminderDate,
    status,
    assignedTo,
    reminderRef: existingNextAction?.reminderRef,
    completedAt: status === 'completed' ? (nextActionInput.completedAt || existingNextAction?.completedAt || new Date()) : undefined,
    completedBy: status === 'completed' ? (nextActionInput.completedBy || existingNextAction?.completedBy || userId) : undefined,
  };
};

const buildFilter = (query) => {
  const {
    startDate,
    endDate,
    buildingId,
    isProspect,
    outcome,
    type,
    direction,
    createdBy,
    search,
    followUpStatus,
  } = query;

  const filter = {};

  if (buildingId) filter.building = buildingId;
  if (typeof isProspect !== 'undefined' && isProspect !== '') {
    filter.isProspect = isProspect === 'true' || isProspect === true;
  }
  if (outcome) filter.outcome = outcome;
  if (type) filter.type = type;
  if (direction) filter.direction = direction;
  if (createdBy) filter.createdBy = createdBy;

  if (startDate || endDate) {
    filter.createdAt = {};
    if (startDate) {
      const s = new Date(startDate);
      if (!Number.isNaN(s.getTime())) filter.createdAt.$gte = s;
    }
    if (endDate) {
      const e = new Date(endDate);
      if (!Number.isNaN(e.getTime())) {
        e.setHours(23, 59, 59, 999);
        filter.createdAt.$lte = e;
      }
    }
  }

  const todayStart = startOfUtcDay(new Date());
  const todayEnd = endOfUtcDay(new Date());
  const twoDaysFromNowEnd = new Date(todayEnd.getTime() + 2 * MS_PER_DAY);

  if (followUpStatus === 'pending') {
    filter['nextAction.date'] = { $exists: true, $ne: null };
    filter['nextAction.status'] = { $nin: ['completed', 'cancelled'] };
  } else if (followUpStatus === 'completed') {
    filter['nextAction.status'] = 'completed';
  } else if (followUpStatus === 'overdue') {
    filter['nextAction.date'] = { $lt: todayStart };
    filter['nextAction.status'] = { $nin: ['completed', 'cancelled'] };
  } else if (followUpStatus === 'due') {
    filter['nextAction.status'] = { $nin: ['completed', 'cancelled'] };
    filter.$or = [
      { 'nextAction.reminderDate': { $lte: todayEnd } },
      { 'nextAction.reminderDate': { $exists: false }, 'nextAction.date': { $lte: twoDaysFromNowEnd } },
    ];
  } else if (followUpStatus === 'upcoming') {
    filter['nextAction.date'] = { $gte: todayStart };
    filter['nextAction.status'] = { $nin: ['completed', 'cancelled'] };
  }

  if (search && String(search).trim()) {
    const escaped = String(search).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = { $regex: escaped, $options: 'i' };
    const searchOr = [
      { contactName: regex },
      { contactPhone: regex },
      { contactEmail: regex },
      { notes: regex },
      { purpose: regex },
      { 'prospect.companyName': regex },
      { 'nextAction.note': regex },
    ];
    if (filter.$or) {
      filter.$and = [{ $or: filter.$or }, { $or: searchOr }];
      delete filter.$or;
    } else {
      filter.$or = searchOr;
    }
  }

  return filter;
};

exports.getCallLogs = catchAsync(async (req, res) => {
  const filter = buildFilter(req.query);
  const page = Math.max(parseInt(req.query.page || '1', 10), 1);
  const limit = Math.min(parseInt(req.query.limit || '50', 10), 200);
  const skip = (page - 1) * limit;

  const cursor = populateCall(
    CallLog.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
  );

  const [rawItems, total] = await Promise.all([
    cursor.lean(),
    CallLog.countDocuments(filter),
  ]);

  const items = rawItems.map((call) => ({
    ...call,
    followUpMeta: computeFollowUpMeta(call),
  }));

  res.status(200).json({
    status: 'success',
    results: items.length,
    data: { callLogs: items, pagination: { page, limit, total } },
  });
});

exports.getCallLog = catchAsync(async (req, res, next) => {
  const call = await populateCall(CallLog.findById(req.params.id)).lean();
  if (!call) return next(new AppError('Call log not found', 404));
  res.status(200).json({
    status: 'success',
    data: { callLog: { ...call, followUpMeta: computeFollowUpMeta(call) } },
  });
});

// Returns all active call follow-ups whose reminder window has arrived (e.g., Feb 2/3 for Feb 4 callback)
exports.getDueFollowUps = catchAsync(async (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({
      status: 'fail',
      message: 'You are not logged in',
    });
  }

  const todayEnd = endOfUtcDay(new Date());
  const twoDaysFromNowEnd = new Date(todayEnd.getTime() + 2 * MS_PER_DAY);

  const filter = {
    'nextAction.date': { $exists: true, $ne: null },
    'nextAction.status': { $nin: ['completed', 'cancelled'] },
    $or: [
      { 'nextAction.reminderDate': { $lte: todayEnd } },
      { 'nextAction.reminderDate': { $exists: false }, 'nextAction.date': { $lte: twoDaysFromNowEnd } },
    ],
  };

  // Admins/superusers/managers can see all follow-ups; other roles see their own assigned/created follow-ups
  const privilegedRoles = ['admin', 'superuser', 'manager'];
  if (!privilegedRoles.includes(req.user.role) || req.query.mine === 'true') {
    filter.$and = [
      {
        $or: [
          { 'nextAction.assignedTo': req.user._id },
          { createdBy: req.user._id },
        ],
      },
    ];
  }

  const rawCalls = await populateCall(
    CallLog.find(filter)
      .sort({ 'nextAction.date': 1 })
      .limit(100)
  ).lean();

  const followUps = rawCalls.map((call) => ({
    ...call,
    followUpMeta: computeFollowUpMeta(call),
  }));

  const overdueCount = followUps.filter(f => f.followUpMeta?.urgency === 'overdue').length;
  const dueTodayCount = followUps.filter(f => f.followUpMeta?.urgency === 'due_today').length;
  const upcomingCount = followUps.filter(f => f.followUpMeta?.urgency === 'upcoming').length;

  res.status(200).json({
    status: 'success',
    results: followUps.length,
    data: {
      followUps,
      counts: {
        total: followUps.length,
        overdue: overdueCount,
        dueToday: dueTodayCount,
        upcoming: upcomingCount,
      },
    },
  });
});

exports.createCallLog = catchAsync(async (req, res, next) => {
  const payload = { ...req.body, createdBy: req.user.id };

  if (!payload.isProspect && !payload.building) {
    return next(new AppError('Building is required for non-prospect calls', 400));
  }

  if (payload.isProspect && (!payload.prospect || !payload.prospect.companyName)) {
    return next(new AppError('Prospect companyName is required', 400));
  }

  if (payload.nextAction?.date) {
    payload.nextAction = prepareNextAction(payload.nextAction, null, req.user.id);
  } else {
    delete payload.nextAction;
  }

  const created = await CallLog.create(payload);
  await syncLinkedReminder(created, req.user.id);

  const populated = await populateCall(CallLog.findById(created._id)).lean();

  res.status(201).json({
    status: 'success',
    data: { callLog: { ...populated, followUpMeta: computeFollowUpMeta(populated) } },
  });
});

exports.updateCallLog = catchAsync(async (req, res, next) => {
  const existing = await CallLog.findById(req.params.id);
  if (!existing) return next(new AppError('Call log not found', 404));

  const payload = { ...req.body };

  if ('nextAction' in payload) {
    if (payload.nextAction?.date) {
      payload.nextAction = prepareNextAction(payload.nextAction, existing.nextAction, req.user.id);
    } else {
      payload.nextAction = undefined;
      existing.nextAction = existing.nextAction?.reminderRef
        ? { reminderRef: existing.nextAction.reminderRef }
        : undefined;
    }
  }

  // Apply changes to document so we can cleanly sync linked Reminder
  const allowedFields = [
    'building', 'isProspect', 'prospect', 'contactName', 'contactRole',
    'contactPhone', 'contactEmail', 'type', 'direction', 'purpose',
    'outcome', 'notes', 'nextAction',
  ];

  const oldReminderRef = existing.nextAction?.reminderRef;

  allowedFields.forEach((field) => {
    if (field in payload) {
      existing[field] = payload[field];
    }
  });

  if (payload.isProspect) {
    existing.building = undefined;
  } else if (payload.isProspect === false) {
    existing.prospect = undefined;
  }

  await existing.save();

  if (!existing.nextAction?.date && oldReminderRef) {
    await Reminder.findByIdAndDelete(oldReminderRef).catch(() => {});
  } else {
    await syncLinkedReminder(existing, req.user.id);
  }

  const populated = await populateCall(CallLog.findById(existing._id)).lean();

  res.status(200).json({
    status: 'success',
    data: { callLog: { ...populated, followUpMeta: computeFollowUpMeta(populated) } },
  });
});

exports.completeFollowUp = catchAsync(async (req, res, next) => {
  const call = await CallLog.findById(req.params.id);
  if (!call) return next(new AppError('Call log not found', 404));
  if (!call.nextAction?.date) {
    return next(new AppError('This call log does not have a scheduled follow-up', 400));
  }

  call.nextAction.status = 'completed';
  call.nextAction.completedAt = new Date();
  call.nextAction.completedBy = req.user._id;
  if (req.body?.note) {
    call.nextAction.note = call.nextAction.note
      ? `${call.nextAction.note}\n[Completed]: ${req.body.note}`
      : `[Completed]: ${req.body.note}`;
  }

  await call.save();
  await syncLinkedReminder(call, req.user.id);

  const populated = await populateCall(CallLog.findById(call._id)).lean();
  res.status(200).json({
    status: 'success',
    data: { callLog: { ...populated, followUpMeta: computeFollowUpMeta(populated) } },
  });
});

exports.snoozeFollowUp = catchAsync(async (req, res, next) => {
  const call = await CallLog.findById(req.params.id);
  if (!call) return next(new AppError('Call log not found', 404));
  if (!call.nextAction?.date) {
    return next(new AppError('This call log does not have a scheduled follow-up', 400));
  }

  let newDate = null;
  if (req.body?.newDate) {
    newDate = toUtcNoonDate(req.body.newDate);
  } else if (req.body?.days) {
    const days = Number(req.body.days);
    if (!Number.isFinite(days) || days < 1) {
      return next(new AppError('Invalid snooze days value', 400));
    }
    const base = startOfUtcDay(new Date());
    newDate = new Date(base.getTime() + days * MS_PER_DAY + 12 * 60 * 60 * 1000);
  }

  if (!newDate) {
    return next(new AppError('Please provide newDate or days to reschedule', 400));
  }

  const reminderDaysBefore = normalizeReminderDays(
    req.body?.reminderDaysBefore ?? call.nextAction.reminderDaysBefore ?? 2
  );

  call.nextAction.date = newDate;
  call.nextAction.reminderDaysBefore = reminderDaysBefore;
  call.nextAction.reminderDate = computeReminderDate(newDate, reminderDaysBefore);
  call.nextAction.status = 'pending';
  call.nextAction.completedAt = undefined;
  call.nextAction.completedBy = undefined;

  await call.save();
  await syncLinkedReminder(call, req.user.id);

  const populated = await populateCall(CallLog.findById(call._id)).lean();
  res.status(200).json({
    status: 'success',
    data: { callLog: { ...populated, followUpMeta: computeFollowUpMeta(populated) } },
  });
});

exports.deleteCallLog = catchAsync(async (req, res, next) => {
  const doc = await CallLog.findByIdAndDelete(req.params.id);
  if (!doc) return next(new AppError('Call log not found', 404));

  if (doc.nextAction?.reminderRef) {
    await Reminder.findByIdAndDelete(doc.nextAction.reminderRef).catch(() => {});
  }

  res.status(204).json({ status: 'success', data: null });
});

exports.getCallStats = catchAsync(async (req, res) => {
  const filter = buildFilter(req.query);
  const todayStart = startOfUtcDay(new Date());
  const todayEnd = endOfUtcDay(new Date());
  const twoDaysFromNowEnd = new Date(todayEnd.getTime() + 2 * MS_PER_DAY);

  const [byOutcome, totals, pendingFollowUps, dueFollowUps, overdueFollowUps] = await Promise.all([
    CallLog.aggregate([
      { $match: filter },
      { $group: { _id: '$outcome', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]),
    CallLog.aggregate([
      { $match: filter },
      {
        $group: {
          _id: null,
          total: { $sum: 1 },
          meetings: { $sum: { $cond: [{ $eq: ['$outcome', 'meeting_scheduled'] }, 1, 0] } },
        },
      },
    ]),
    CallLog.countDocuments({
      'nextAction.date': { $exists: true, $ne: null },
      'nextAction.status': { $nin: ['completed', 'cancelled'] },
    }),
    CallLog.countDocuments({
      'nextAction.date': { $exists: true, $ne: null },
      'nextAction.status': { $nin: ['completed', 'cancelled'] },
      $or: [
        { 'nextAction.reminderDate': { $lte: todayEnd } },
        { 'nextAction.reminderDate': { $exists: false }, 'nextAction.date': { $lte: twoDaysFromNowEnd } },
      ],
    }),
    CallLog.countDocuments({
      'nextAction.date': { $lt: todayStart },
      'nextAction.status': { $nin: ['completed', 'cancelled'] },
    }),
  ]);

  res.status(200).json({
    status: 'success',
    data: {
      byOutcome,
      totals: {
        ...(totals[0] || { total: 0, meetings: 0 }),
        pendingFollowUps,
        dueFollowUps,
        overdueFollowUps,
      },
    },
  });
});
