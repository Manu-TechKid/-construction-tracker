const { Purchase } = require('../models/Purchase');
const MaterialInventory = require('../models/MaterialInventory');
const catchAsync = require('../utils/catchAsync');
const AppError = require('../utils/appError');

const populatePurchase = (query) =>
  query
    .populate('purchasedBy', 'name email role')
    .populate('vendor', 'name phone email')
    .populate('building', 'name address city')
    .populate('workOrder', 'title apartmentNumber status')
    .populate('note', 'title content apartmentNumber')
    .populate('allocations.building', 'name address city')
    .populate('allocations.workOrder', 'title apartmentNumber status')
    .populate('allocations.note', 'title')
    .populate('createdBy', 'name email')
    .populate('updatedBy', 'name email');

const validateAllocations = (allocations, totalAmount) => {
  if (!Array.isArray(allocations) || allocations.length === 0) return null;
  let sum = 0;
  for (const alloc of allocations) {
    if (!alloc.building) {
      return 'Each cost allocation must select a building/property.';
    }
    const amt = Number(alloc.amount || 0);
    if (amt < 0) {
      return 'Allocation amounts cannot be negative.';
    }
    sum += amt;
  }
  if (sum > Number(totalAmount || 0) + 0.01) {
    return `Allocated total ($${sum.toFixed(2)}) exceeds purchase total ($${Number(
      totalAmount || 0
    ).toFixed(2)}). Adjust splits to avoid duplicating costs.`;
  }
  return null;
};

const computeSubtotalAndTotal = (items = [], taxAmount = 0) => {
  const subtotal = items.reduce(
    (sum, item) => sum + Number(item.quantity || 0) * Number(item.unitPrice || 0),
    0
  );
  return Number((subtotal + Number(taxAmount || 0)).toFixed(2));
};

exports.getAllPurchases = catchAsync(async (req, res) => {
  const filter = { deleted: { $ne: true } };

  if (req.query.status && req.query.status !== 'all') {
    filter.status = req.query.status;
  }
  if (req.query.purchasedBy) {
    filter.purchasedBy = req.query.purchasedBy;
  }
  if (req.query.supplierName) {
    filter.supplierName = new RegExp(req.query.supplierName.trim(), 'i');
  }
  if (req.query.building) {
    filter.$or = [
      { building: req.query.building },
      { 'allocations.building': req.query.building },
    ];
  }
  if (req.query.apartmentNumber) {
    const aptRegex = new RegExp(`^${req.query.apartmentNumber.trim()}$`, 'i');
    const aptFilter = [
      { apartmentNumber: aptRegex },
      { 'allocations.apartmentNumber': aptRegex },
    ];
    if (filter.$or) {
      filter.$and = [{ $or: filter.$or }, { $or: aptFilter }];
      delete filter.$or;
    } else {
      filter.$or = aptFilter;
    }
  }
  if (req.query.workOrder) {
    const woFilter = [
      { workOrder: req.query.workOrder },
      { 'allocations.workOrder': req.query.workOrder },
    ];
    if (filter.$and) filter.$and.push({ $or: woFilter });
    else if (filter.$or) {
      filter.$and = [{ $or: filter.$or }, { $or: woFilter }];
      delete filter.$or;
    } else filter.$or = woFilter;
  }
  if (req.query.startDate || req.query.endDate) {
    filter.purchaseDate = {};
    if (req.query.startDate) filter.purchaseDate.$gte = new Date(req.query.startDate);
    if (req.query.endDate) {
      const end = new Date(req.query.endDate);
      end.setHours(23, 59, 59, 999);
      filter.purchaseDate.$lte = end;
    }
  }
  if (req.query.search && req.query.search.trim()) {
    const regex = new RegExp(req.query.search.trim(), 'i');
    const searchCond = {
      $or: [
        { purchaseNumber: regex },
        { supplierName: regex },
        { receiptNumber: regex },
        { notes: regex },
        { apartmentNumber: regex },
        { 'items.description': regex },
        { 'items.sku': regex },
      ],
    };
    if (filter.$and) filter.$and.push(searchCond);
    else if (filter.$or) {
      filter.$and = [{ $or: filter.$or }, searchCond];
      delete filter.$or;
    } else {
      Object.assign(filter, searchCond);
    }
  }

  // Workers only see purchases they created/made
  if (req.user?.role === 'worker') {
    filter.purchasedBy = req.user.id;
  }

  const purchases = await populatePurchase(
    Purchase.find(filter).sort({ purchaseDate: -1, createdAt: -1 }).limit(300)
  );

  res.status(200).json({
    status: 'success',
    results: purchases.length,
    data: { purchases },
  });
});

exports.getPurchaseSummary = catchAsync(async (req, res) => {
  const filter = { deleted: { $ne: true } };
  if (req.query.startDate || req.query.endDate) {
    filter.purchaseDate = {};
    if (req.query.startDate) filter.purchaseDate.$gte = new Date(req.query.startDate);
    if (req.query.endDate) {
      const end = new Date(req.query.endDate);
      end.setHours(23, 59, 59, 999);
      filter.purchaseDate.$lte = end;
    }
  }
  if (req.query.building) {
    filter.$or = [
      { building: req.query.building },
      { 'allocations.building': req.query.building },
    ];
  }

  const purchases = await Purchase.find(filter)
    .populate('purchasedBy', 'name email')
    .populate('building', 'name')
    .populate('allocations.building', 'name');

  let totalSpent = 0;
  let totalAllocated = 0;
  let totalUnallocated = 0;
  let withReceipts = 0;
  let surplusItemCount = 0;
  let returnedItemCount = 0;

  const bySupplierMap = new Map();
  const byEmployeeMap = new Map();
  const byBuildingMap = new Map();

  purchases.forEach((p) => {
    const total = Number(p.totalAmount || 0);
    totalSpent += total;
    totalAllocated += Number(p.allocatedAmount || 0);
    totalUnallocated += Number(p.unallocatedAmount || 0);
    if (p.receiptFiles?.length > 0) withReceipts += 1;

    (p.items || []).forEach((item) => {
      if (Number(item.surplusQty || 0) > 0) surplusItemCount += 1;
      if (Number(item.returnedQty || 0) > 0 || item.inventoryStatus === 'returned') {
        returnedItemCount += 1;
      }
    });

    // Supplier breakdown (each purchase counted ONCE)
    const supplier = (p.supplierName || 'Unspecified').trim();
    const sEntry = bySupplierMap.get(supplier) || { supplier, count: 0, total: 0 };
    sEntry.count += 1;
    sEntry.total += total;
    bySupplierMap.set(supplier, sEntry);

    // Employee breakdown (each purchase counted ONCE)
    const empId = String(p.purchasedBy?._id || 'unknown');
    const empName = p.purchasedBy?.name || 'Unknown';
    const eEntry = byEmployeeMap.get(empId) || { employeeId: empId, employeeName: empName, count: 0, total: 0 };
    eEntry.count += 1;
    eEntry.total += total;
    byEmployeeMap.set(empId, eEntry);

    // Property breakdown — strictly uses allocations[] when present so costs are NEVER double-counted!
    if (p.allocations && p.allocations.length > 0) {
      p.allocations.forEach((alloc) => {
        const bId = String(alloc.building?._id || alloc.building || 'unassigned');
        const bName = alloc.building?.name || 'Unknown Property';
        const bEntry = byBuildingMap.get(bId) || { buildingId: bId, buildingName: bName, count: 0, total: 0 };
        bEntry.count += 1;
        bEntry.total += Number(alloc.amount || 0);
        byBuildingMap.set(bId, bEntry);
      });
      if (Number(p.unallocatedAmount || 0) > 0.01) {
        const unEntry = byBuildingMap.get('unallocated') || {
          buildingId: 'unallocated',
          buildingName: 'Unallocated / General Stock',
          count: 0,
          total: 0,
        };
        unEntry.total += Number(p.unallocatedAmount || 0);
        byBuildingMap.set('unallocated', unEntry);
      }
    } else if (p.building) {
      const bId = String(p.building._id || p.building);
      const bName = p.building.name || 'Unknown Property';
      const bEntry = byBuildingMap.get(bId) || { buildingId: bId, buildingName: bName, count: 0, total: 0 };
      bEntry.count += 1;
      bEntry.total += total;
      byBuildingMap.set(bId, bEntry);
    } else {
      const unEntry = byBuildingMap.get('unallocated') || {
        buildingId: 'unallocated',
        buildingName: 'Unallocated / General Stock',
        count: 0,
        total: 0,
      };
      unEntry.count += 1;
      unEntry.total += total;
      byBuildingMap.set('unallocated', unEntry);
    }
  });

  res.status(200).json({
    status: 'success',
    data: {
      summary: {
        purchaseCount: purchases.length,
        totalSpent: Number(totalSpent.toFixed(2)),
        totalAllocated: Number(totalAllocated.toFixed(2)),
        totalUnallocated: Number(totalUnallocated.toFixed(2)),
        withReceipts,
        surplusItemCount,
        returnedItemCount,
        bySupplier: Array.from(bySupplierMap.values()).sort((a, b) => b.total - a.total),
        byEmployee: Array.from(byEmployeeMap.values()).sort((a, b) => b.total - a.total),
        byBuilding: Array.from(byBuildingMap.values()).sort((a, b) => b.total - a.total),
      },
    },
  });
});

exports.getPurchase = catchAsync(async (req, res, next) => {
  const purchase = await populatePurchase(
    Purchase.findOne({ _id: req.params.id, deleted: { $ne: true } })
  );

  if (!purchase) {
    return next(new AppError('Purchase record not found', 404));
  }

  res.status(200).json({
    status: 'success',
    data: { purchase },
  });
});

exports.createPurchase = catchAsync(async (req, res, next) => {
  const items = Array.isArray(req.body.items) ? req.body.items : [];
  if (!req.body.supplierName || !String(req.body.supplierName).trim()) {
    return next(new AppError('Supplier name is required', 400));
  }
  if (items.length === 0) {
    return next(new AppError('At least one material/line item is required', 400));
  }

  const taxAmount = Number(req.body.taxAmount || 0);
  const projectedTotal = computeSubtotalAndTotal(items, taxAmount);

  // Build allocations: if none passed and a primary building is provided, auto-allocate 100%
  let allocations = Array.isArray(req.body.allocations) ? req.body.allocations : [];
  if (allocations.length === 0 && req.body.building) {
    allocations = [
      {
        building: req.body.building,
        apartmentNumber: req.body.apartmentNumber || '',
        workOrder: req.body.workOrder || null,
        note: req.body.note || null,
        amount: projectedTotal,
        description: 'Full purchase allocated to primary property',
        allocatedBy: req.user?.id,
      },
    ];
  } else {
    allocations = allocations.map((a) => ({
      ...a,
      workOrder: a.workOrder || null,
      note: a.note || null,
      allocatedBy: req.user?.id,
      allocatedAt: new Date(),
    }));
  }

  const allocErr = validateAllocations(allocations, projectedTotal);
  if (allocErr) {
    return next(new AppError(allocErr, 400));
  }

  const receiptFiles = (req.body.receiptFiles || []).map((r) => ({
    ...r,
    uploadedBy: req.user?.id,
    uploadedAt: r.uploadedAt || new Date(),
  }));

  const created = await Purchase.create({
    purchasedBy: req.body.purchasedBy || req.user.id,
    purchaseDate: req.body.purchaseDate || new Date(),
    supplierName: String(req.body.supplierName).trim(),
    vendor: req.body.vendor || null,
    receiptNumber: req.body.receiptNumber,
    paymentMethod: req.body.paymentMethod || 'company_card',
    building: req.body.building || null,
    apartmentNumber: req.body.apartmentNumber || '',
    workOrder: req.body.workOrder || null,
    note: req.body.note || null,
    items,
    taxAmount,
    allocations,
    receiptFiles,
    status: req.body.status || 'recorded',
    notes: req.body.notes || '',
    createdBy: req.user?.id,
    updatedBy: req.user?.id,
  });

  const populated = await populatePurchase(Purchase.findById(created._id));

  res.status(201).json({
    status: 'success',
    data: { purchase: populated },
  });
});

exports.updatePurchase = catchAsync(async (req, res, next) => {
  const purchase = await Purchase.findOne({ _id: req.params.id, deleted: { $ne: true } });
  if (!purchase) {
    return next(new AppError('Purchase record not found', 404));
  }

  const allowedFields = [
    'purchasedBy',
    'purchaseDate',
    'supplierName',
    'vendor',
    'receiptNumber',
    'paymentMethod',
    'building',
    'apartmentNumber',
    'workOrder',
    'note',
    'items',
    'taxAmount',
    'receiptFiles',
    'status',
    'notes',
  ];

  allowedFields.forEach((field) => {
    if (Object.prototype.hasOwnProperty.call(req.body, field)) {
      const value = req.body[field];
      if (['vendor', 'building', 'workOrder', 'note'].includes(field) && value === '') {
        purchase[field] = null;
      } else {
        purchase[field] = value;
      }
    }
  });

  const projectedTotal = computeSubtotalAndTotal(purchase.items, purchase.taxAmount);
  if (Object.prototype.hasOwnProperty.call(req.body, 'allocations')) {
    const incomingAllocations = Array.isArray(req.body.allocations) ? req.body.allocations : [];
    const allocErr = validateAllocations(incomingAllocations, projectedTotal);
    if (allocErr) return next(new AppError(allocErr, 400));
    purchase.allocations = incomingAllocations.map((a) => ({
      ...a,
      workOrder: a.workOrder || null,
      note: a.note || null,
      allocatedBy: a.allocatedBy || req.user?.id,
      allocatedAt: a.allocatedAt || new Date(),
    }));
  }

  if (req.user?.id) purchase.updatedBy = req.user.id;
  await purchase.save();

  const populated = await populatePurchase(Purchase.findById(purchase._id));
  res.status(200).json({
    status: 'success',
    data: { purchase: populated },
  });
});

exports.updatePurchaseAllocations = catchAsync(async (req, res, next) => {
  const purchase = await Purchase.findOne({ _id: req.params.id, deleted: { $ne: true } });
  if (!purchase) {
    return next(new AppError('Purchase record not found', 404));
  }

  const allocations = Array.isArray(req.body.allocations) ? req.body.allocations : [];
  const allocErr = validateAllocations(allocations, purchase.totalAmount);
  if (allocErr) {
    return next(new AppError(allocErr, 400));
  }

  purchase.allocations = allocations.map((a) => ({
    building: a.building,
    apartmentNumber: a.apartmentNumber || '',
    workOrder: a.workOrder || null,
    note: a.note || null,
    amount: Number(a.amount || 0),
    description: a.description || '',
    allocatedBy: req.user?.id,
    allocatedAt: new Date(),
  }));

  if (req.user?.id) purchase.updatedBy = req.user.id;
  await purchase.save();

  const populated = await populatePurchase(Purchase.findById(purchase._id));
  res.status(200).json({
    status: 'success',
    data: { purchase: populated },
  });
});

// Send un-synced surplus / available items from a purchase into MaterialInventory
exports.syncPurchaseToInventory = catchAsync(async (req, res, next) => {
  const purchase = await Purchase.findOne({ _id: req.params.id, deleted: { $ne: true } });
  if (!purchase) {
    return next(new AppError('Purchase record not found', 404));
  }

  const storageLocation = req.body.storageLocation || 'DSJ Warehouse';
  const createdItems = [];

  for (const item of purchase.items || []) {
    if (item.syncedToInventory) continue;
    const stockQty = Number(item.surplusQty || 0) > 0
      ? Number(item.surplusQty)
      : Number(item.availableQty || 0);
    if (stockQty <= 0) continue;

    const inv = await MaterialInventory.create({
      name: item.description,
      category: item.category || 'other',
      brand: purchase.supplierName || '',
      sku: item.sku || '',
      unit: item.unit || 'each',
      unitCost: Number(item.unitPrice || 0),
      quantityPurchased: stockQty,
      quantitySurplus: Number(item.surplusQty || 0),
      storageLocation,
      building: purchase.building || null,
      sourcePurchase: purchase._id,
      notes: `Synced from ${purchase.purchaseNumber} (${purchase.supplierName})`,
      transactions: [
        {
          type: Number(item.surplusQty || 0) > 0 ? 'surplus_in' : 'purchase_in',
          quantity: stockQty,
          unitCost: Number(item.unitPrice || 0),
          building: purchase.building || null,
          apartmentNumber: purchase.apartmentNumber || '',
          notes: `Initial sync from purchase ${purchase.purchaseNumber}`,
          performedBy: req.user?.id,
          date: new Date(),
        },
      ],
      createdBy: req.user?.id,
      updatedBy: req.user?.id,
    });

    item.syncedToInventory = true;
    item.inventoryItem = inv._id;
    createdItems.push(inv);
  }

  if (createdItems.length === 0) {
    return next(
      new AppError('No unsynced available or surplus items found on this purchase.', 400)
    );
  }

  if (req.user?.id) purchase.updatedBy = req.user.id;
  await purchase.save();

  res.status(201).json({
    status: 'success',
    data: {
      syncedCount: createdItems.length,
      materials: createdItems,
    },
  });
});

exports.deletePurchase = catchAsync(async (req, res, next) => {
  const purchase = await Purchase.findOne({ _id: req.params.id, deleted: { $ne: true } });
  if (!purchase) {
    return next(new AppError('Purchase record not found', 404));
  }

  purchase.deleted = true;
  purchase.deletedAt = new Date();
  if (req.user?.id) purchase.updatedBy = req.user.id;
  await purchase.save();

  res.status(200).json({ status: 'success', data: null });
});
