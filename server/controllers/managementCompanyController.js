const ManagementCompany = require('../models/ManagementCompany');
const Building = require('../models/Building');
const catchAsync = require('../utils/catchAsync');
const AppError = require('../utils/appError');

const sanitizeOptionalEmail = (payload) => {
  const sanitized = { ...payload };
  ['email', 'primaryContactEmail'].forEach((field) => {
    if (Object.prototype.hasOwnProperty.call(sanitized, field) && sanitized[field] === '') {
      sanitized[field] = undefined;
    }
  });
  return sanitized;
};

exports.getAllManagementCompanies = catchAsync(async (req, res) => {
  const filter = { deleted: { $ne: true } };

  if (req.query.isActive !== undefined && req.query.isActive !== 'all') {
    filter.isActive = req.query.isActive === 'true';
  }

  if (req.query.search && req.query.search.trim()) {
    const regex = new RegExp(req.query.search.trim(), 'i');
    filter.$or = [
      { name: regex },
      { legalName: regex },
      { city: regex },
      { primaryContactName: regex },
      { email: regex },
    ];
  }

  const companies = await ManagementCompany.find(filter)
    .populate('createdBy', 'name email')
    .populate('updatedBy', 'name email')
    .sort({ name: 1 });

  // Count active buildings linked to each management company
  const buildingCounts = await Building.aggregate([
    { $match: { deleted: { $ne: true }, managementCompany: { $ne: null } } },
    {
      $group: {
        _id: '$managementCompany',
        buildingCount: { $sum: 1 },
        apartmentCount: { $sum: { $size: { $ifNull: ['$apartments', []] } } },
        commonAreaCount: { $sum: { $size: { $ifNull: ['$commonAreas', []] } } },
      },
    },
  ]);

  const countMap = new Map(buildingCounts.map((row) => [String(row._id), row]));

  const data = companies.map((company) => {
    const obj = company.toObject();
    const counts = countMap.get(String(company._id)) || {
      buildingCount: 0,
      apartmentCount: 0,
      commonAreaCount: 0,
    };
    return {
      ...obj,
      buildingCount: counts.buildingCount,
      apartmentCount: counts.apartmentCount,
      commonAreaCount: counts.commonAreaCount,
    };
  });

  res.status(200).json({
    status: 'success',
    results: data.length,
    data: { managementCompanies: data },
  });
});

exports.getManagementCompany = catchAsync(async (req, res, next) => {
  const company = await ManagementCompany.findOne({
    _id: req.params.id,
    deleted: { $ne: true },
  })
    .populate('createdBy', 'name email')
    .populate('updatedBy', 'name email');

  if (!company) {
    return next(new AppError('Management company not found', 404));
  }

  const buildings = await Building.find({
    managementCompany: company._id,
    deleted: { $ne: true },
  })
    .select('name address city paymentTerms apartments commonAreas status serviceManagerName generalManagerName')
    .sort({ name: 1 });

  res.status(200).json({
    status: 'success',
    data: {
      managementCompany: {
        ...company.toObject(),
        buildings: buildings.map((b) => ({
          _id: b._id,
          name: b.name,
          address: b.address,
          city: b.city,
          paymentTerms: b.paymentTerms,
          apartmentCount: b.apartments?.length || 0,
          commonAreaCount: b.commonAreas?.length || 0,
          serviceManagerName: b.serviceManagerName,
          generalManagerName: b.generalManagerName,
        })),
      },
    },
  });
});

exports.createManagementCompany = catchAsync(async (req, res, next) => {
  if (!req.body.name || !String(req.body.name).trim()) {
    return next(new AppError('Management company name is required', 400));
  }

  const sanitized = sanitizeOptionalEmail(req.body);
  const existing = await ManagementCompany.findOne({
    name: new RegExp(`^${String(sanitized.name).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'),
    deleted: { $ne: true },
  });

  if (existing) {
    return next(new AppError('A management company with this name already exists', 400));
  }

  const company = await ManagementCompany.create({
    ...sanitized,
    name: String(sanitized.name).trim(),
    createdBy: req.user?.id,
    updatedBy: req.user?.id,
  });

  res.status(201).json({
    status: 'success',
    data: { managementCompany: company },
  });
});

exports.updateManagementCompany = catchAsync(async (req, res, next) => {
  const company = await ManagementCompany.findOne({
    _id: req.params.id,
    deleted: { $ne: true },
  });

  if (!company) {
    return next(new AppError('Management company not found', 404));
  }

  const sanitized = sanitizeOptionalEmail(req.body);
  const allowedFields = [
    'name',
    'legalName',
    'address',
    'city',
    'state',
    'zipCode',
    'phone',
    'email',
    'website',
    'primaryContactName',
    'primaryContactTitle',
    'primaryContactPhone',
    'primaryContactEmail',
    'paymentTerms',
    'notes',
    'isActive',
  ];

  allowedFields.forEach((field) => {
    if (Object.prototype.hasOwnProperty.call(sanitized, field)) {
      company[field] = sanitized[field];
    }
  });

  if (req.user?.id) {
    company.updatedBy = req.user.id;
  }

  await company.save();

  res.status(200).json({
    status: 'success',
    data: { managementCompany: company },
  });
});

exports.deleteManagementCompany = catchAsync(async (req, res, next) => {
  const company = await ManagementCompany.findOne({
    _id: req.params.id,
    deleted: { $ne: true },
  });

  if (!company) {
    return next(new AppError('Management company not found', 404));
  }

  const linkedBuildingsCount = await Building.countDocuments({
    managementCompany: company._id,
    deleted: { $ne: true },
  });

  if (linkedBuildingsCount > 0 && req.query.force !== 'true') {
    return next(
      new AppError(
        `Cannot delete "${company.name}" while ${linkedBuildingsCount} active property/building record(s) are linked to it. Reassign them first or confirm unlinking.`,
        400
      )
    );
  }

  if (linkedBuildingsCount > 0 && req.query.force === 'true') {
    await Building.updateMany(
      { managementCompany: company._id },
      { $set: { managementCompany: null } }
    );
  }

  company.deleted = true;
  company.deletedAt = new Date();
  company.isActive = false;
  if (req.user?.id) company.updatedBy = req.user.id;
  await company.save();

  res.status(200).json({
    status: 'success',
    data: null,
  });
});
