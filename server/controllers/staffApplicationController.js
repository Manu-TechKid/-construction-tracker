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

const toOptionalBool = (val, fallback = null) => {
  if (typeof val === 'boolean') return val;
  if (val === 'yes' || val === 'Yes' || val === 'true') return true;
  if (val === 'no' || val === 'No' || val === 'false') return false;
  return fallback;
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

const applyApplicationSections = (doc, body, { allowBank = false } = {}) => {
  if (body.applicationType && ['unified', 'cleaning', 'construction', 'general'].includes(body.applicationType)) {
    doc.applicationType = body.applicationType;
  }

  if (body.applicantInfo && typeof body.applicantInfo === 'object') {
    const ai = body.applicantInfo;
    const prev = doc.applicantInfo?.toObject?.() || doc.applicantInfo || {};
    doc.applicantInfo = {
      ...prev,
      fullLegalName: String(ai.fullLegalName ?? prev.fullLegalName ?? '').trim(),
      preferredName: String(ai.preferredName ?? prev.preferredName ?? '').trim(),
      phone: String(ai.phone ?? prev.phone ?? '').trim(),
      altPhone: String(ai.altPhone ?? prev.altPhone ?? '').trim(),
      email: String(ai.email ?? prev.email ?? '').trim().toLowerCase(),
      streetAddress: String(ai.streetAddress ?? prev.streetAddress ?? '').trim(),
      city: String(ai.city ?? prev.city ?? '').trim(),
      state: String(ai.state ?? prev.state ?? '').trim(),
      zipCode: String(ai.zipCode ?? prev.zipCode ?? '').trim(),
      preferredContactMethod: ['Phone call', 'Text message', 'Email', ''].includes(ai.preferredContactMethod)
        ? ai.preferredContactMethod
        : prev.preferredContactMethod || '',
      over18: ai.over18 !== undefined ? toOptionalBool(ai.over18, prev.over18 ?? null) : prev.over18 ?? null,
      legallyAuthorizedUS:
        ai.legallyAuthorizedUS !== undefined
          ? toOptionalBool(ai.legallyAuthorizedUS, prev.legallyAuthorizedUS ?? null)
          : prev.legallyAuthorizedUS ?? null,
      needsSponsorship:
        ai.needsSponsorship !== undefined
          ? toOptionalBool(ai.needsSponsorship, prev.needsSponsorship ?? null)
          : prev.needsSponsorship ?? null,
    };
  }

  if (body.positionDetails && typeof body.positionDetails === 'object') {
    const pd = body.positionDetails;
    const prev = doc.positionDetails?.toObject?.() || doc.positionDetails || {};
    doc.positionDetails = {
      ...prev,
      positionsOfInterest: Array.isArray(pd.positionsOfInterest)
        ? pd.positionsOfInterest
        : prev.positionsOfInterest || [],
      otherPosition: String(pd.otherPosition ?? prev.otherPosition ?? '').trim(),
      employmentTypes: Array.isArray(pd.employmentTypes) ? pd.employmentTypes : prev.employmentTypes || [],
      employmentPreference: ['full_time', 'part_time', 'on_call_flexible', 'contract', ''].includes(pd.employmentPreference)
        ? pd.employmentPreference
        : prev.employmentPreference || '',
      paySchedule: ['Daily', 'Weekly', 'Every two weeks', ''].includes(pd.paySchedule)
        ? pd.paySchedule
        : prev.paySchedule || '',
      desiredPayRate: String(pd.desiredPayRate ?? prev.desiredPayRate ?? '').trim(),
      earliestStartDate: pd.earliestStartDate
        ? new Date(pd.earliestStartDate)
        : pd.earliestStartDate === ''
        ? null
        : prev.earliestStartDate || null,
      legallyAuthorizedUS:
        pd.legallyAuthorizedUS !== undefined
          ? toOptionalBool(pd.legallyAuthorizedUS, prev.legallyAuthorizedUS ?? null)
          : doc.applicantInfo?.legallyAuthorizedUS ?? prev.legallyAuthorizedUS ?? null,
      ableToTravel:
        pd.ableToTravel !== undefined
          ? toOptionalBool(pd.ableToTravel, prev.ableToTravel ?? null)
          : prev.ableToTravel ?? null,
      willingToWorkOvertime:
        pd.willingToWorkOvertime !== undefined
          ? toOptionalBool(pd.willingToWorkOvertime, prev.willingToWorkOvertime ?? null)
          : prev.willingToWorkOvertime ?? null,
      reliableTransportation:
        pd.reliableTransportation !== undefined
          ? toOptionalBool(pd.reliableTransportation, prev.reliableTransportation ?? null)
          : prev.reliableTransportation ?? null,
      validDriversLicense:
        pd.validDriversLicense !== undefined
          ? toOptionalBool(pd.validDriversLicense, prev.validDriversLicense ?? null)
          : prev.validDriversLicense ?? null,
      canPerformEssentialDuties:
        pd.canPerformEssentialDuties !== undefined
          ? toOptionalBool(pd.canPerformEssentialDuties, prev.canPerformEssentialDuties ?? null)
          : prev.canPerformEssentialDuties ?? null,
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
    const prev = doc.experienceAndSkills?.toObject?.() || doc.experienceAndSkills || {};
    doc.experienceAndSkills = {
      ...prev,
      hasConstructionExperience:
        ex.hasConstructionExperience !== undefined
          ? toOptionalBool(ex.hasConstructionExperience, prev.hasConstructionExperience ?? null)
          : prev.hasConstructionExperience ?? null,
      yearsConstruction: String(ex.yearsConstruction ?? prev.yearsConstruction ?? '').trim(),
      yearsCleaning: String(ex.yearsCleaning ?? prev.yearsCleaning ?? '').trim(),
      yearsOfExperience: String(ex.yearsOfExperience ?? prev.yearsOfExperience ?? '').trim(),
      cleaningSkills: Array.isArray(ex.cleaningSkills) ? ex.cleaningSkills : prev.cleaningSkills || [],
      tradeSkills: Array.isArray(ex.tradeSkills) ? ex.tradeSkills : prev.tradeSkills || [],
      certifications: Array.isArray(ex.certifications) ? ex.certifications : prev.certifications || [],
      languagesSpoken: String(ex.languagesSpoken ?? prev.languagesSpoken ?? '').trim(),
      additionalSkills: String(ex.additionalSkills ?? prev.additionalSkills ?? '').trim(),
    };
  }

  if (Array.isArray(body.employmentHistory)) {
    doc.employmentHistory = body.employmentHistory.map((emp) => ({
      company: String(emp?.company || '').trim(),
      jobTitle: String(emp?.jobTitle || '').trim(),
      fromMonth: String(emp?.fromMonth || '').trim(),
      toMonth: String(emp?.toMonth || '').trim(),
      employerPhone: String(emp?.employerPhone || '').trim(),
      reasonForLeaving: String(emp?.reasonForLeaving || '').trim(),
      mainDuties: String(emp?.mainDuties || '').trim(),
    }));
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
      name: String(r?.name || '').trim(),
      relationship: String(r?.relationship || '').trim(),
      nameAndRelationship: String(
        r?.nameAndRelationship ||
          [r?.name, r?.relationship].filter(Boolean).join(' — ') ||
          ''
      ).trim(),
      phone: String(r?.phone || '').trim(),
    }));
  }

  if (body.emergencyContact && typeof body.emergencyContact === 'object') {
    doc.emergencyContact = {
      name: String(body.emergencyContact.name || '').trim(),
      phone: String(body.emergencyContact.phone || '').trim(),
    };
  }

  if (body.referralSource !== undefined) {
    doc.referralSource = String(body.referralSource || '').trim();
  }

  // Only allow bank updates on protected admin calls (never collected on pre-hire public form)
  if (allowBank && body.bankInfo) {
    applyBankInfo(doc, body.bankInfo);
  }

  if (body.signature && typeof body.signature === 'object') {
    const sig = body.signature;
    const prev = doc.signature?.toObject?.() || doc.signature || {};
    doc.signature = {
      ...prev,
      lieDetectorSignatureName: String(sig.lieDetectorSignatureName ?? prev.lieDetectorSignatureName ?? '').trim(),
      lieDetectorSignatureDate: sig.lieDetectorSignatureDate
        ? new Date(sig.lieDetectorSignatureDate)
        : prev.lieDetectorSignatureDate || null,
      typedName: String(sig.typedName ?? prev.typedName ?? '').trim(),
      signatureDataUrl: String(sig.signatureDataUrl ?? prev.signatureDataUrl ?? ''),
      signedDate: sig.signedDate ? new Date(sig.signedDate) : new Date(),
      consentAccepted:
        sig.consentAccepted !== undefined ? Boolean(sig.consentAccepted) : Boolean(prev.consentAccepted),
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
  const origin =
    req.headers.origin && /^https?:\/\//i.test(req.headers.origin)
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

  res.status(200).json({
    status: 'success',
    data: {
      application: {
        applicationNumber: appDoc.applicationNumber,
        applicationType: appDoc.applicationType,
        status: appDoc.status,
        alreadySubmitted: Boolean(
          appDoc.submittedAt && ['submitted', 'under_review', 'approved', 'hired'].includes(appDoc.status)
        ),
        submittedAt: appDoc.submittedAt,
        applicantInfo: appDoc.applicantInfo,
        positionDetails: appDoc.positionDetails,
        weeklyAvailability: appDoc.weeklyAvailability?.length
          ? appDoc.weeklyAvailability
          : DEFAULT_WEEKLY_AVAILABILITY,
        experienceAndSkills: appDoc.experienceAndSkills,
        employmentHistory: appDoc.employmentHistory,
        references: appDoc.references,
        emergencyContact: appDoc.emergencyContact,
        referralSource: appDoc.referralSource,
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
  if (!appDoc) return next(new AppError('Invalid application link.', 404));
  if (appDoc.tokenExpiresAt && new Date() > new Date(appDoc.tokenExpiresAt) && !appDoc.submittedAt) {
    return next(new AppError('This application link has expired.', 410));
  }
  if (!req.file) return next(new AppError('No CV / Resume file uploaded.', 400));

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
  });

  if (!appDoc) {
    return next(new AppError('This application link is invalid or has been removed.', 404));
  }
  if (appDoc.tokenExpiresAt && new Date() > new Date(appDoc.tokenExpiresAt) && !appDoc.submittedAt) {
    return next(new AppError('This application link has expired. Please contact DSJ for a new link.', 410));
  }

  const ai = req.body.applicantInfo || {};
  if (!ai.fullLegalName || !String(ai.fullLegalName).trim()) {
    return next(new AppError('Full legal name is required.', 400));
  }
  if (!ai.phone || !String(ai.phone).trim()) {
    return next(new AppError('Mobile phone number is required.', 400));
  }
  if (!ai.email || !String(ai.email).trim()) {
    return next(new AppError('Email address is required.', 400));
  }

  const pd = req.body.positionDetails || {};
  if (
    (!Array.isArray(pd.positionsOfInterest) || pd.positionsOfInterest.length === 0) &&
    !String(pd.otherPosition || '').trim()
  ) {
    return next(new AppError('Please select at least one position or enter one under Other.', 400));
  }

  // Never store bank/SSN numbers from public pre-hire submissions
  applyApplicationSections(appDoc, req.body, { allowBank: false });

  if (!appDoc.signature?.lieDetectorSignatureName) {
    return next(new AppError('Please sign the Maryland lie detector notice.', 400));
  }
  if (!appDoc.signature?.typedName && !appDoc.signature?.signatureDataUrl) {
    return next(new AppError('Please sign the application declaration.', 400));
  }
  if (!appDoc.signature?.consentAccepted) {
    return next(new AppError('Please agree to the electronic signature consent checkbox.', 400));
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
      { 'positionDetails.positionsOfInterest': regex },
      { 'employmentHistory.company': regex },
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
    applicationType: req.body.applicationType || 'unified',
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
    applicationType: req.body.applicationType || 'unified',
    status: req.body.status || 'submitted',
    submittedAt: new Date(),
    internalNotes: String(req.body.internalNotes || '').trim(),
    createdBy: req.user?.id,
    updatedBy: req.user?.id,
  });
  applyApplicationSections(doc, req.body, { allowBank: true });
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

  applyApplicationSections(doc, req.body, { allowBank: true });
  if (req.body.officeUse && typeof req.body.officeUse === 'object') {
    doc.officeUse = {
      receivedBy: String(req.body.officeUse.receivedBy ?? doc.officeUse?.receivedBy ?? '').trim(),
      remarks: String(req.body.officeUse.remarks ?? doc.officeUse?.remarks ?? '').trim(),
    };
  }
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
  const { status, reviewNotes, officeUse } = req.body;
  if (!['invited', 'submitted', 'under_review', 'approved', 'hired', 'rejected'].includes(status)) {
    return next(new AppError('Invalid status.', 400));
  }

  const doc = await StaffApplication.findOne({ _id: req.params.id, deleted: { $ne: true } });
  if (!doc) return next(new AppError('Application not found.', 404));

  doc.status = status;
  if (reviewNotes !== undefined) doc.reviewNotes = String(reviewNotes || '').trim();
  if (officeUse && typeof officeUse === 'object') {
    doc.officeUse = {
      receivedBy: String(officeUse.receivedBy ?? doc.officeUse?.receivedBy ?? req.user?.name ?? '').trim(),
      remarks: String(officeUse.remarks ?? doc.officeUse?.remarks ?? '').trim(),
    };
  } else if (!doc.officeUse?.receivedBy && req.user?.name) {
    doc.officeUse = { ...(doc.officeUse?.toObject?.() || {}), receivedBy: req.user.name };
  }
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
