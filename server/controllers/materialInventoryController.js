const MaterialInventory = require('../models/MaterialInventory');
const catchAsync = require('../utils/catchAsync');
const AppError = require('../utils/appError');

const populateMaterial = (query) =>
  query
    .populate('building', 'name address')
    .populate('sourcePurchase', 'purchaseNumber supplierName purchaseDate')
    .populate('transactions.building', 'name')
    .populate('transactions.workOrder', 'title apartmentNumber')
    .populate('transactions.performedBy', 'name email');

exports.getAllMaterials = catchAsync(async (req, res) => {
  const filter = { deleted: { $ne: true } };

  if (req.query.status && req.query.status !== 'all') {
    filter.status = req.query.status;
  }
  if (req.query.category && req.query.category !== 'all') {
    filter.category = req.query.category;
  }
  if (req.query.building) {
    filter.building = req.query.building;
  }
  if (req.query.search && req.query.search.trim()) {
    const regex = new RegExp(req.query.search.trim(), 'i');
    filter.$or = [
      { name: regex },
      { brand: regex },
      { sku: regex },
      { storageLocation: regex },
    ];
  }

  const materials = await populateMaterial(
    MaterialInventory.find(filter).sort({ updatedAt: -1 }).limit(300)
  );

  res.status(200).json({
    status: 'success',
    results: materials.length,
    data: { materials },
  });
});

exports.getMaterial = catchAsync(async (req, res, next) => {
  const material = await populateMaterial(
    MaterialInventory.findOne({ _id: req.params.id, deleted: { $ne: true } })
  );
  if (!material) return next(new AppError('Material inventory item not found', 404));

  res.status(200).json({
    status: 'success',
    data: { material },
  });
});

exports.createMaterial = catchAsync(async (req, res, next) => {
  if (!req.body.name || !String(req.body.name).trim()) {
    return next(new AppError('Material name is required', 400));
  }

  const qty = Math.max(0, Number(req.body.quantityPurchased || 0));
  const unitCost = Math.max(0, Number(req.body.unitCost || 0));

  const created = await MaterialInventory.create({
    name: String(req.body.name).trim(),
    category: req.body.category || 'other',
    brand: req.body.brand || '',
    sku: req.body.sku || '',
    unit: req.body.unit || 'each',
    unitCost,
    quantityPurchased: qty,
    quantityUsed: Math.max(0, Number(req.body.quantityUsed || 0)),
    quantitySurplus: Math.max(0, Number(req.body.quantitySurplus || 0)),
    quantityReturned: Math.max(0, Number(req.body.quantityReturned || 0)),
    minStockThreshold: Math.max(0, Number(req.body.minStockThreshold || 0)),
    storageLocation: req.body.storageLocation || 'DSJ Warehouse',
    building: req.body.building || null,
    notes: req.body.notes || '',
    transactions:
      qty > 0
        ? [
            {
              type: 'purchase_in',
              quantity: qty,
              unitCost,
              building: req.body.building || null,
              notes: 'Initial inventory entry',
              performedBy: req.user?.id,
              date: new Date(),
            },
          ]
        : [],
    createdBy: req.user?.id,
    updatedBy: req.user?.id,
  });

  const populated = await populateMaterial(MaterialInventory.findById(created._id));
  res.status(201).json({
    status: 'success',
    data: { material: populated },
  });
});

exports.updateMaterial = catchAsync(async (req, res, next) => {
  const material = await MaterialInventory.findOne({ _id: req.params.id, deleted: { $ne: true } });
  if (!material) return next(new AppError('Material inventory item not found', 404));

  const allowed = [
    'name',
    'category',
    'brand',
    'sku',
    'unit',
    'unitCost',
    'minStockThreshold',
    'storageLocation',
    'building',
    'notes',
  ];
  allowed.forEach((field) => {
    if (Object.prototype.hasOwnProperty.call(req.body, field)) {
      material[field] = field === 'building' && req.body[field] === '' ? null : req.body[field];
    }
  });

  if (req.user?.id) material.updatedBy = req.user.id;
  await material.save();

  const populated = await populateMaterial(MaterialInventory.findById(material._id));
  res.status(200).json({ status: 'success', data: { material: populated } });
});

// Log usage, surplus return, restock, or return-to-supplier transaction
exports.addMaterialTransaction = catchAsync(async (req, res, next) => {
  const material = await MaterialInventory.findOne({ _id: req.params.id, deleted: { $ne: true } });
  if (!material) return next(new AppError('Material inventory item not found', 404));

  const { type, quantity, building, apartmentNumber, workOrder, notes, unitCost } = req.body;
  const qty = Number(quantity || 0);
  if (!['purchase_in', 'used', 'surplus_in', 'returned', 'adjusted'].includes(type)) {
    return next(new AppError('Invalid transaction type', 400));
  }
  if (qty <= 0 && type !== 'adjusted') {
    return next(new AppError('Quantity must be greater than 0', 400));
  }

  if (type === 'used' && qty > material.quantityAvailable + 0.001) {
    return next(
      new AppError(
        `Cannot use ${qty} ${material.unit}(s) — only ${material.quantityAvailable} available.`,
        400
      )
    );
  }
  if (type === 'returned' && qty > material.quantityAvailable + 0.001) {
    return next(
      new AppError(
        `Cannot return ${qty} ${material.unit}(s) — only ${material.quantityAvailable} available.`,
        400
      )
    );
  }

  if (type === 'purchase_in') {
    material.quantityPurchased += qty;
    if (unitCost !== undefined && Number(unitCost) >= 0) {
      material.unitCost = Number(unitCost);
    }
  } else if (type === 'used') {
    material.quantityUsed += qty;
    material.quantitySurplus = Math.max(0, material.quantitySurplus - qty);
  } else if (type === 'surplus_in') {
    material.quantitySurplus += qty;
  } else if (type === 'returned') {
    material.quantityReturned += qty;
    material.quantitySurplus = Math.max(0, material.quantitySurplus - qty);
  } else if (type === 'adjusted') {
    material.quantityPurchased = Math.max(0, material.quantityPurchased + qty);
  }

  material.transactions.push({
    type,
    quantity: qty,
    unitCost: unitCost !== undefined ? Number(unitCost) : material.unitCost,
    building: building || null,
    apartmentNumber: apartmentNumber || '',
    workOrder: workOrder || null,
    notes: notes || '',
    performedBy: req.user?.id,
    date: new Date(),
  });

  if (req.user?.id) material.updatedBy = req.user.id;
  await material.save();

  const populated = await populateMaterial(MaterialInventory.findById(material._id));
  res.status(200).json({ status: 'success', data: { material: populated } });
});

exports.deleteMaterial = catchAsync(async (req, res, next) => {
  const material = await MaterialInventory.findOne({ _id: req.params.id, deleted: { $ne: true } });
  if (!material) return next(new AppError('Material inventory item not found', 404));

  material.deleted = true;
  material.deletedAt = new Date();
  if (req.user?.id) material.updatedBy = req.user.id;
  await material.save();

  res.status(200).json({ status: 'success', data: null });
});
