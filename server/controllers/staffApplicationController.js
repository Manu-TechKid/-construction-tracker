const crypto = require('crypto');
const { StaffApplication, DEFAULT_WEEKLY_AVAILABILITY } = require('../models/StaffApplication');
const catchAsync = require('../utils/catchAsync');
const AppError = require('../utils/appError');
const { encryptSensitive, decryptSensitive, getLast4, maskFromLast4 } = require('../utils/cryptoHelper');

const buildSafeBankView = (bankInfo = {}) => ({
  bankName: bankInfo.bankName || '',
  accountHolderName: bankInfo.accountHolderName || '',
  routingMasked: maskFromLast4(bankInfo.routingLast4),
  routingLast4: bankInfo.routingLast4 || '',
  accountMasked: maskFromLast4(bankInfo.accountLast4),
  accountLast4: bankInfo.accountLast4 || '',
  accountType: bankInfo.accountType || '',
  hasBankInfo: Boolean(bankInfo.hasBankInfo || bankInfo.accountLast4 || bankInfo.routingLast4),
  authorized: Boolean(bankInfo.authorized),
});

const serializeApplication = (doc) => {
  const obj = typeof doc.toObject === 'function' ? doc.toObject() : { ...doc };
  obj.bankInfo = buildSafeBankView(obj.bankInfo);
  if (obj.bankInfo) {
    delete obj.bankInfo.routingNumberEncrypted;
    delete obj.bankInfo.accountNumberEncrypted;
  }
  return obj;
};

const applyBankInfo = (doc, incomingBank) => {
  if (!incomingBank || typeof incomingBank !== 'object') return;
  const routingRaw = String(incomingBank.routingNumber || '').trim();
  const accountRaw = String(incomingBank.accountNumber || '').trim();

  doc.bankInfo = doc.bankInfo || {};
  if (incomingBank.bankName !== undefined) doc.bankInfo.bankName = String(incomingBank.bankName || '').trim();
  if (incomingBank.accountHolderName !== undefined) doc.bankInfo.accountHolderName = String(incomingBank.accountHolderName || '').trim();
  if (incomingBank.accountType !== undefined) doc.bankInfo.accountType = ['checking', 'savings', ''].includes(incomingBank.accountType) ? incomingBank.accountType : '';
  if (incomingBank.authorized !== undefined) doc.bankInfo.authorized = Boolean(incomingBank.authorized);

  if (routingRaw) {
    doc.bankInfo.routingNumberEncrypted = encryptSensitive(routingRaw);
    doc.bankInfo.routingLast4 = getLast4(routingRaw);
  }
  if (accountRaw) {
    doc.bankInfo.accountNumberEncrypted = encryptSensitive(accountRaw);
    doc.bankInfo.accountLast4 = getLast4(accountRaw);
  }

  doc.bankInfo.hasBankInfo = Boolean(
    doc.bankInfo.bankName || doc.bankInfo.routingLast4 || doc.bankInfo.accountLast4
  );
};

const applyApplicationSections = (doc, body) => {
  if (body.applicationType && ['cleaning', 'construction', 'general'].includes(body.applicationType)) {
    doc.applicationType = body.applicationType;
  }

  if (body.applicantInfo && typeof body.applicantInfo === 'object') {
    doc.applicantInfo = {
      ...(doc.applicantInfo?.toObject?.() || doc.applicantInfo || {}),
      fullLegalName: String(body.applicantInfo.fullLegalName ?? doc.applicantInfo?.fullLegalName ?? '').trim(),
      preferredName: String(body.applicantInfo.preferredName ?? doc.applicantInfo?.preferredName ?? '').trim(),
      phone: String(body.applicantInfo.phone ?? doc.applicantInfo?.phone ?? '').trim(),
      email: String(body.applicantInfo.email ?? doc.applicantInfo?.email ?? '').trim().toLowerCase(),
      streetAddress: String(body.applicantInfo.streetAddress ?? doc.applicantInfo?.streetAddress ?? '').trim(),
      city: String(body.applicantInfo.city ?? doc.applicantInfo?.city ?? '').trim(),
      state: String(body.applicantInfo.state ?? doc.applicantInfo?.state ?? '').trim(),
      zipCode: String(body.applicantInfo.zipCode ?? doc.applicantInfo?.zipCode ?? '').trim(),
    };
  }

  if (body.positionDetails && typeof body.positionDetails === 'object') {
    const pd = body.positionDetails;
    doc.positionDetails = {
      positionsOfInterest: Array.isArray(pd.positionsOfInterest) ? pd.positionsOfInterest : doc.positionDetails?.positionsOfInterest || [],
      otherPosition: String(pd.otherPosition ?? doc.positionDetails?.otherPosition ?? '').trim(),
      employmentPreference: ['full_time', 'part_time', 'on_call_flexible', ''].includes(pd.employmentPreference)
        ? pd.employmentPreference
        : doc.positionDetails?.employmentPreference || '',
      legallyAuthorizedUS: typeof pd.legallyAuthorizedUS === 'boolean' ? pd.legallyAuthorizedUS : doc.positionDetails?.legallyAuthorizedUS ?? null,
      ableToTravel: typeof pd.ableToTravel === 'boolean' ? pd.ableToTravel : doc.positionDetails?.ableToTravel ?? null,
      earliestStartDate: pd.earliestStartDate ? new Date(pd.earliestStartDate) : (pd.earliestStartDate === '' ? null : doc.positionDetails?.earliestStartDate || null),
    };
  }

  if (Array.isArray(body.weeklyAvailability) && body.weeklyAvailability.length > 0) {
    doc.weeklyAvailability = body.weeklyAvailability.map((row) => ({
      day: row.day,
      available: Boolean(row.available),
      preferredStart: String(row.preferredStart || '').trim(),
      preferredEnd: String(row.preferredEnd || '').trim(),
    }));
  }

  if (body.experienceAndSkills && typeof body.experienceAndSkills === 'object') {
    const ex = body.experienceAndSkills;
    doc.experienceAndSkills = {
      yearsOfExperience: String(ex.yearsOfExperience ?? doc.experienceAndSkills?.yearsOfExperience ?? '').trim(),
      languagesSpoken: String(ex.languagesSpoken ?? doc.experienceAndSkills?.languagesSpoken ?? '').trim(),
      cleaningSkills: Array.isArray(ex.cleaningSkills) ? ex.cleaningSkills : doc.experienceAndSkills?.cleaningSkills || [],
      additionalSkills: String(ex.additionalSkills ?? doc.experienceAndSkills?.additionalSkills ?? '').trim(),
    };
  }

  if (body.previousEmployment && typeof body.previousEmployment === 'object') {
    const pe = body.previousEmployment;
    doc.previousEmployment = {
      mostRecentEmployer: String(pe.mostRecentEmployer ?? doc.previousEmployment?.mostRecentEmployer ?? '').trim(),
      jobTitleDuties: String(pe.jobTitleDuties ?? doc.previousEmployment?.jobTitleDuties ?? '').trim(),
      datesEmployed: String(pe.datesEmployed ?? doc.previousEmployment?.datesEmployed ?? '').trim(),
      employerPhone: String(pe.employerPhone ?? doc.previousEmployment?.employerPhone ?? '').trim(),
    };
  }

  if (Array.isArray(body.references)) {
    doc.references = body.references.map((r) => ({
      nameAndRelationship: String(r?.nameAndRelationship || '').trim(),
      phone: String(r?.phone || '').trim(),
    }));
  }

  if (body.bankInfo) {
    applyBankInfo(doc, body.bankInfo);
  }

  if (body.signature && typeof body.signature === 'object') {
    doc.signature = {
      typedName: String(body.signature.typedName ?? doc.signature?.typedName ?? '').trim(),
      signatureDataUrl: String(body.signature.signatureDataUrl ?? doc.signature?.signatureDataUrl ?? ''),
      signedDate: body.signature.signedDate ? new Date(body.signature.signedDate) : new Date(),
    };
  }

  if (body.resumeFile && typeof body.resumeFile === 'object' && body.resumeFile.url) {
    doc.resumeFile = {
      url: String(body.resumeFile.url).trim(),
      filename: String(body.resumeFile.filename || '').trim(),
      mimeType: String(body.resumeFile.mimeType || '').trim(),
      uploadedAt: body.resumeFile.uploadedAt ? new Date(body.resumeFile.uploadedAt) : new Date(),
    };
  }
};

const getInviteUrl = (token, req) => {
  const configured = (process.env.FRONTEND_URL || 'https://admin.servicesdsj.com').replace(/\/+$/, '');
  const origin = req.headers.origin && /^https?:\/\//i.test(req.headers.origin)
    ? req.headers.origin.replace(/\/+$/, '')
    : configured;
  return `${origin}/apply/${token}`;
};

// ============================================================================
// PUBLIC TOKEN ROUTES (Candidate opens invite link without logging in)
// ============================================================================

exports.getPublicApplicationByToken = catchAsync(async (req, res, next) => {
  const appDoc = await StaffApplication.findOne({
    inviteToken: req.params.token,
    deleted: { $ne: true },
  });

  if (!appDoc) {
    return next(new AppError('This application link is invalid or has been removed.', 404));
  }
  if (appDoc.tokenExpiresAt && new Date() > new Date(appDoc.tokenExpiresAt) && !appDoc.submittedAt) {
    return next(new AppError('This application link has expired. Please request a new link from DSJ.', 410));
  }

  // Return safe pre-filled data (never expose bank details or internal notes)
  res.status(200).json({
    status: 'success',
    data: {
      application: {
        applicationNumber: appDoc.applicationNumber,
        applicationType: appDoc.applicationType,
        status: appDoc.status,
        alreadySubmitted: Boolean(appDoc.submittedAt && ['submitted', 'under_review', 'approved', 'hired'].includes(appDoc.status)),
        submittedAt: appDoc.submittedAt,
        applicantInfo: appDoc.applicantInfo,
        positionDetails: appDoc.positionDetails,
        weeklyAvailability: appDoc.weeklyAvailability?.length
          ? appDoc.weeklyAvailability
          : DEFAULT_WEEKLY_AVAILABILITY,
        experienceAndSkills: appDoc.experienceAndSkills,
        previousEmployment: appDoc.previousEmployment,
        references: appDoc.references?.length ? appDoc.references : [{ nameAndRelationship: '', phone: '' }, { nameAndRelationship: '', phone: '' }],
        resumeFile: appDoc.resumeFile?.url ? appDoc.resumeFile : null,
      },
    },
  });
});

exports.uploadPublicResume = catchAsync(async (req, res, next) => {
  const appDoc = await StaffApplication.findOne({
    inviteToken: req.params.token,
    deleted: { $ne: true },
  });
  if (!appDoc) {
    return next(new AppError('Invalid application link.', 404));
  }
  if (appDoc.tokenExpiresAt && new Date() > new Date(appDoc.tokenExpiresAt) && !appDoc.submittedAt) {
    return next(new AppError('This application link has expired.', 410));
  }
  if (!req.file) {
    return next(new AppError('No CV / Resume file uploaded.', 400));
  }

  const resumeFile = {
    url: `/uploads/resumes/${req.file.filename}`,
    filename: req.file.originalname || req.file.filename,
    mimeType: req.file.mimetype,
    uploadedAt: new Date(),
  };

  appDoc.resumeFile = resumeFile;
  await appDoc.save();

  res.status(201).json({
    status: 'success',
    data: { resumeFile },
  });
});

exports.submitPublicApplication = catchAsync(async (req, res, next) => {
  const appDoc = await StaffApplication.findOne({
    inviteToken: req.params.token,
    deleted: { $ne: true },
  }).select('+bankInfo.routingNumberEncrypted +bankInfo.accountNumberEncrypted');

  if (!appDoc) {
    return next(new AppError('This application link is invalid or has been removed.', 404));
  }
  if (appDoc.tokenExpiresAt && new Date() > new Date(appDoc.tokenExpiresAt) && !appDoc.submittedAt) {
    return next(new AppError('This application link has expired. Please contact DSJ for a new link.', 410));
  }

  if (!req.body.applicantInfo?.fullLegalName || !String(req.body.applicantInfo.fullLegalName).trim()) {
    return next(new AppError('Full legal name is required.', 400));
  }
  if (!req.body.applicantInfo?.phone || !String(req.body.applicantInfo.phone).trim()) {
    return next(new AppError('Phone number is required.', 400));
  }

  applyApplicationSections(appDoc, req.body);

  if (!appDoc.signature?.typedName && !appDoc.signature?.signatureDataUrl) {
    return next(new AppError('Please sign or type your full name in the signature section to submit.', 400));
  }

  appDoc.status = 'submitted';
  appDoc.submittedAt = new Date();
  await appDoc.save();

  res.status(200).json({
    status: 'success',
    message: 'Application submitted successfully. Thank you!',
    data: {
      applicationNumber: appDoc.applicationNumber,
      submittedAt: appDoc.submittedAt,
    },
  });
});

// ============================================================================
// PROTECTED ADMIN / MANAGER ROUTES
// ============================================================================

exports.getAllApplications = catchAsync(async (req, res) => {
  const filter = { deleted: { $ne: true } };

  if (req.query.status && req.query.status !== 'all') {
    filter.status = req.query.status;
  }
  if (req.query.applicationType && req.query.applicationType !== 'all') {
    filter.applicationType = req.query.applicationType;
  }
  if (req.query.search && req.query.search.trim()) {
    const regex = new RegExp(req.query.search.trim(), 'i');
    filter.$or = [
      { applicationNumber: regex },
      { 'applicantInfo.fullLegalName': regex },
      { 'applicantInfo.preferredName': regex },
      { 'applicantInfo.email': regex },
      { 'applicantInfo.phone': regex },
      { 'previousEmployment.mostRecentEmployer': regex },
    ];
  }

  const docs = await StaffApplication.find(filter)
    .populate('reviewedBy', 'name email')
    .populate('createdBy', 'name email')
    .sort({ submittedAt: -1, createdAt: -1 })
    .limit(300);

  const applications = docs.map((doc) => {
    const serialized = serializeApplication(doc);
    serialized.inviteUrl = doc.inviteToken ? getInviteUrl(doc.inviteToken, req) : '';
    return serialized;
  });

  const stats = {
    total: applications.length,
    invited: applications.filter((a) => a.status === 'invited').length,
    submitted: applications.filter((a) => a.status === 'submitted' || a.status === 'under_review').length,
    hired: applications.filter((a) => a.status === 'hired' || a.status === 'approved').length,
  };

  res.status(200).json({
    status: 'success',
    results: applications.length,
    stats,
    data: { applications },
  });
});

exports.createInviteLink = catchAsync(async (req, res) => {
  const expiryDays = Math.max(1, Math.min(365, Number(req.body.expiryDays || 30)));
  const token = crypto.randomBytes(24).toString('hex');

  const doc = await StaffApplication.create({
    applicationType: req.body.applicationType || 'cleaning',
    inviteToken: token,
    tokenExpiresAt: new Date(Date.now() + expiryDays * 24 * 60 * 60 * 1000),
    status: 'invited',
    applicantInfo: {
      fullLegalName: String(req.body.fullLegalName || '').trim(),
      phone: String(req.body.phone || '').trim(),
      email: String(req.body.email || '').trim().toLowerCase(),
    },
    internalNotes: String(req.body.internalNotes || '').trim(),
    createdBy: req.user?.id,
    updatedBy: req.user?.id,
  });

  const serialized = serializeApplication(doc);
  serialized.inviteUrl = getInviteUrl(doc.inviteToken, req);

  res.status(201).json({
    status: 'success',
    data: { application: serialized },
  });
});

exports.createApplicationDirect = catchAsync(async (req, res, next) => {
  if (!req.body.applicantInfo?.fullLegalName || !String(req.body.applicantInfo.fullLegalName).trim()) {
    return next(new AppError('Full legal name is required.', 400));
  }

  const doc = new StaffApplication({
    applicationType: req.body.applicationType || 'cleaning',
    status: req.body.status || 'submitted',
    submittedAt: new Date(),
    internalNotes: String(req.body.internalNotes || '').trim(),
    createdBy: req.user?.id,
    updatedBy: req.user?.id,
  });
  applyApplicationSections(doc, req.body);
  await doc.save();

  const serialized = serializeApplication(doc);
  serialized.inviteUrl = doc.inviteToken ? getInviteUrl(doc.inviteToken, req) : '';

  res.status(201).json({
    status: 'success',
    data: { application: serialized },
  });
});

exports.getApplication = catchAsync(async (req, res, next) => {
  const doc = await StaffApplication.findOne({ _id: req.params.id, deleted: { $ne: true } })
    .populate('reviewedBy', 'name email')
    .populate('createdBy', 'name email');

  if (!doc) return next(new AppError('Application not found.', 404));

  const serialized = serializeApplication(doc);
  serialized.inviteUrl = doc.inviteToken ? getInviteUrl(doc.inviteToken, req) : '';

  res.status(200).json({
    status: 'success',
    data: { application: serialized },
  });
});

// Admin / superuser ONLY: decrypt and reveal direct deposit details
exports.revealBankDetails = catchAsync(async (req, res, next) => {
  const doc = await StaffApplication.findOne({ _id: req.params.id, deleted: { $ne: true } }).select(
    '+bankInfo.routingNumberEncrypted +bankInfo.accountNumberEncrypted'
  );

  if (!doc) return next(new AppError('Application not found.', 404));

  res.status(200).json({
    status: 'success',
    data: {
      bankInfo: {
        bankName: doc.bankInfo?.bankName || '',
        accountHolderName: doc.bankInfo?.accountHolderName || '',
        routingNumber: decryptSensitive(doc.bankInfo?.routingNumberEncrypted || ''),
        accountNumber: decryptSensitive(doc.bankInfo?.accountNumberEncrypted || ''),
        accountType: doc.bankInfo?.accountType || '',
        authorized: Boolean(doc.bankInfo?.authorized),
      },
    },
  });
});

exports.updateApplication = catchAsync(async (req, res, next) => {
  const doc = await StaffApplication.findOne({ _id: req.params.id, deleted: { $ne: true } }).select(
    '+bankInfo.routingNumberEncrypted +bankInfo.accountNumberEncrypted'
  );
  if (!doc) return next(new AppError('Application not found.', 404));

  applyApplicationSections(doc, req.body);
  if (req.body.internalNotes !== undefined) {
    doc.internalNotes = String(req.body.internalNotes || '').trim();
  }
  if (req.user?.id) doc.updatedBy = req.user.id;
  await doc.save();

  const serialized = serializeApplication(doc);
  serialized.inviteUrl = doc.inviteToken ? getInviteUrl(doc.inviteToken, req) : '';

  res.status(200).json({ status: 'success', data: { application: serialized } });
});

exports.updateApplicationStatus = catchAsync(async (req, res, next) => {
  const { status, reviewNotes } = req.body;
  if (!['invited', 'submitted', 'under_review', 'approved', 'hired', 'rejected'].includes(status)) {
    return next(new AppError('Invalid status.', 400));
  }

  const doc = await StaffApplication.findOne({ _id: req.params.id, deleted: { $ne: true } });
  if (!doc) return next(new AppError('Application not found.', 404));

  doc.status = status;
  if (reviewNotes !== undefined) doc.reviewNotes = String(reviewNotes || '').trim();
  doc.reviewedBy = req.user?.id;
  doc.reviewedAt = new Date();
  if (req.user?.id) doc.updatedBy = req.user.id;
  await doc.save();

  const populated = await StaffApplication.findById(doc._id)
    .populate('reviewedBy', 'name email')
    .populate('createdBy', 'name email');

  const serialized = serializeApplication(populated);
  serialized.inviteUrl = populated.inviteToken ? getInviteUrl(populated.inviteToken, req) : '';

  res.status(200).json({ status: 'success', data: { application: serialized } });
});

exports.regenerateInviteLink = catchAsync(async (req, res, next) => {
  const doc = await StaffApplication.findOne({ _id: req.params.id, deleted: { $ne: true } });
  if (!doc) return next(new AppError('Application not found.', 404));

  const expiryDays = Math.max(1, Math.min(365, Number(req.body.expiryDays || 30)));
  doc.inviteToken = crypto.randomBytes(24).toString('hex');
  doc.tokenExpiresAt = new Date(Date.now() + expiryDays * 24 * 60 * 60 * 1000);
  if (req.user?.id) doc.updatedBy = req.user.id;
  await doc.save();

  const serialized = serializeApplication(doc);
  serialized.inviteUrl = getInviteUrl(doc.inviteToken, req);

  res.status(200).json({ status: 'success', data: { application: serialized } });
});

exports.deleteApplication = catchAsync(async (req, res, next) => {
  const doc = await StaffApplication.findOne({ _id: req.params.id, deleted: { $ne: true } });
  if (!doc) return next(new AppError('Application not found.', 404));

  doc.deleted = true;
  doc.deletedAt = new Date();
  if (req.user?.id) doc.updatedBy = req.user.id;
  await doc.save();

  res.status(200).json({ status: 'success', data: null });
});
