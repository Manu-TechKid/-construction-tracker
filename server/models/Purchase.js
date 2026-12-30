const mongoose = require('mongoose');

// Consecutive purchase number counter (matches InvoiceCounter pattern)
const purchaseCounterSchema = new mongoose.Schema({
  year: { type: Number, required: true, unique: true },
  count: { type: Number, default: 0 },
});

const PurchaseCounter = mongoose.model('PurchaseCounter', purchaseCounterSchema);

const purchaseItemSchema = new mongoose.Schema({
  description: {
    type: String,
    required: [true, 'Item description is required'],
    trim: true,
  },
  category: {
    type: String,
    enum: [
      'paint',
      'drywall',
      'lumber_trim',
      'flooring',
      'plumbing',
      'electrical',
      'hardware',
      'cleaning',
      'tools',
      'other',
    ],
    default: 'other',
  },
  sku: { type: String, trim: true },
  unit: { type: String, trim: true, default: 'each' },
  quantity: {
    type: Number,
    required: [true, 'Quantity is required'],
    min: [0.01, 'Quantity must be greater than 0'],
  },
  unitPrice: {
    type: Number,
    required: [true, 'Unit price is required'],
    min: [0, 'Unit price cannot be negative'],
  },
  totalPrice: {
    type: Number,
    default: 0,
    min: [0, 'Total price cannot be negative'],
  },
  usedQty: { type: Number, default: 0, min: 0 },
  surplusQty: { type: Number, default: 0, min: 0 },
  returnedQty: { type: Number, default: 0, min: 0 },
  availableQty: { type: Number, default: 0, min: 0 },
  inventoryStatus: {
    type: String,
    enum: ['in_stock', 'partially_used', 'fully_used', 'surplus', 'returned'],
    default: 'in_stock',
  },
  syncedToInventory: {
    type: Boolean,
    default: false,
  },
  inventoryItem: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'MaterialInventory',
    default: null,
  },
});

const purchaseAllocationSchema = new mongoose.Schema({
  building: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Building',
    required: [true, 'Building is required for cost allocation'],
  },
  apartmentNumber: { type: String, trim: true, default: '' },
  workOrder: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'WorkOrder',
    default: null,
  },
  note: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Note',
    default: null,
  },
  amount: {
    type: Number,
    required: [true, 'Allocation amount is required'],
    min: [0, 'Allocation amount cannot be negative'],
  },
  percentage: {
    type: Number,
    default: 0,
    min: 0,
    max: 100,
  },
  description: { type: String, trim: true, default: '' },
  allocatedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
  },
  allocatedAt: {
    type: Date,
    default: Date.now,
  },
});

const receiptFileSchema = new mongoose.Schema({
  url: { type: String, required: true, trim: true },
  filename: { type: String, trim: true },
  mimeType: { type: String, trim: true },
  uploadedAt: { type: Date, default: Date.now },
  uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
});

const purchaseSchema = new mongoose.Schema(
  {
    purchaseNumber: {
      type: String,
      trim: true,
      uppercase: true,
    },
    purchasedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Employee who made the purchase is required'],
    },
    purchaseDate: {
      type: Date,
      default: Date.now,
      required: true,
    },
    supplierName: {
      type: String,
      required: [true, 'Supplier name is required'],
      trim: true,
    },
    vendor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Vendor',
      default: null,
    },
    receiptNumber: {
      type: String,
      trim: true,
    },
    paymentMethod: {
      type: String,
      enum: ['company_card', 'cash', 'check', 'reimbursement', 'account_credit', 'other'],
      default: 'company_card',
    },
    // Primary link (optional when split across multiple units via allocations[])
    building: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Building',
      default: null,
    },
    apartmentNumber: {
      type: String,
      trim: true,
      default: '',
    },
    workOrder: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'WorkOrder',
      default: null,
    },
    note: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Note',
      default: null,
    },
    items: {
      type: [purchaseItemSchema],
      default: [],
    },
    subtotal: { type: Number, default: 0, min: 0 },
    taxAmount: { type: Number, default: 0, min: 0 },
    totalAmount: { type: Number, default: 0, min: 0 },
    allocatedAmount: { type: Number, default: 0, min: 0 },
    unallocatedAmount: { type: Number, default: 0, min: 0 },
    allocations: {
      type: [purchaseAllocationSchema],
      default: [],
    },
    receiptFiles: {
      type: [receiptFileSchema],
      default: [],
    },
    status: {
      type: String,
      enum: ['recorded', 'verified', 'reimbursed', 'partial_return', 'returned'],
      default: 'recorded',
    },
    notes: { type: String, trim: true, default: '' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    deleted: { type: Boolean, default: false },
    deletedAt: { type: Date },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Auto-generate purchase number on create
purchaseSchema.pre('save', async function (next) {
  if (this.isNew && !this.purchaseNumber) {
    try {
      const year = new Date(this.purchaseDate || Date.now()).getFullYear();
      const counter = await PurchaseCounter.findOneAndUpdate(
        { year },
        { $inc: { count: 1 } },
        { new: true, upsert: true }
      );
      this.purchaseNumber = `PUR-${year}-${String(counter.count).padStart(4, '0')}`;
    } catch (err) {
      this.purchaseNumber = `PUR-${Date.now()}`;
    }
  }
  next();
});

// Recalculate line totals, available quantities, overall totals, and allocation balance
purchaseSchema.pre('save', function (next) {
  let subtotal = 0;
  (this.items || []).forEach((item) => {
    const qty = Number(item.quantity || 0);
    const price = Number(item.unitPrice || 0);
    item.totalPrice = Number((qty * price).toFixed(2));
    subtotal += item.totalPrice;

    const used = Math.max(0, Number(item.usedQty || 0));
    const returned = Math.max(0, Number(item.returnedQty || 0));
    const surplus = Math.max(0, Number(item.surplusQty || 0));
    item.availableQty = Number(Math.max(0, qty - used - returned).toFixed(2));

    if (returned >= qty && qty > 0) {
      item.inventoryStatus = 'returned';
    } else if (used >= qty && qty > 0) {
      item.inventoryStatus = 'fully_used';
    } else if (surplus > 0) {
      item.inventoryStatus = 'surplus';
    } else if (used > 0 || returned > 0) {
      item.inventoryStatus = 'partially_used';
    } else {
      item.inventoryStatus = 'in_stock';
    }
  });

  this.subtotal = Number(subtotal.toFixed(2));
  const tax = Number(this.taxAmount || 0);
  this.totalAmount = Number((this.subtotal + tax).toFixed(2));

  // Normalize allocations & prevent double-counting
  let allocatedTotal = 0;
  (this.allocations || []).forEach((alloc) => {
    const amt = Number(alloc.amount || 0);
    allocatedTotal += amt;
    alloc.percentage =
      this.totalAmount > 0 ? Number(((amt / this.totalAmount) * 100).toFixed(2)) : 0;
  });
  this.allocatedAmount = Number(allocatedTotal.toFixed(2));
  this.unallocatedAmount = Number(Math.max(0, this.totalAmount - this.allocatedAmount).toFixed(2));

  next();
});

purchaseSchema.index({ purchaseDate: -1, deleted: 1 });
purchaseSchema.index({ supplierName: 1, deleted: 1 });
purchaseSchema.index({ purchasedBy: 1, purchaseDate: -1 });
purchaseSchema.index({ building: 1, apartmentNumber: 1 });
purchaseSchema.index({ 'allocations.building': 1, 'allocations.apartmentNumber': 1 });
purchaseSchema.index({ 'allocations.workOrder': 1 });
purchaseSchema.index(
  { purchaseNumber: 1 },
  { unique: true, partialFilterExpression: { deleted: { $ne: true } } }
);

const Purchase = mongoose.model('Purchase', purchaseSchema);

module.exports = { Purchase, PurchaseCounter };
