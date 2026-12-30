const mongoose = require('mongoose');

const inventoryTransactionSchema = new mongoose.Schema({
  type: {
    type: String,
    enum: ['purchase_in', 'used', 'surplus_in', 'returned', 'adjusted'],
    required: true,
  },
  quantity: {
    type: Number,
    required: true,
  },
  unitCost: {
    type: Number,
    default: 0,
  },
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
  notes: { type: String, trim: true, default: '' },
  performedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  date: { type: Date, default: Date.now },
});

const materialInventorySchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Material name is required'],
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
    brand: { type: String, trim: true, default: '' },
    sku: { type: String, trim: true, default: '' },
    unit: { type: String, trim: true, default: 'each' },
    unitCost: { type: Number, default: 0, min: 0 },
    quantityPurchased: { type: Number, default: 0, min: 0 },
    quantityUsed: { type: Number, default: 0, min: 0 },
    quantitySurplus: { type: Number, default: 0, min: 0 },
    quantityReturned: { type: Number, default: 0, min: 0 },
    quantityAvailable: { type: Number, default: 0, min: 0 },
    minStockThreshold: { type: Number, default: 0, min: 0 },
    storageLocation: { type: String, trim: true, default: 'DSJ Warehouse' },
    building: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Building',
      default: null,
    },
    sourcePurchase: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Purchase',
      default: null,
    },
    status: {
      type: String,
      enum: ['available', 'low_stock', 'surplus', 'depleted', 'returned'],
      default: 'available',
    },
    notes: { type: String, trim: true, default: '' },
    transactions: {
      type: [inventoryTransactionSchema],
      default: [],
    },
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

materialInventorySchema.pre('save', function (next) {
  const purchased = Number(this.quantityPurchased || 0);
  const used = Number(this.quantityUsed || 0);
  const returned = Number(this.quantityReturned || 0);
  const surplus = Number(this.quantitySurplus || 0);
  const available = Number(Math.max(0, purchased - used - returned).toFixed(2));
  this.quantityAvailable = available;

  if (returned >= purchased && purchased > 0) {
    this.status = 'returned';
  } else if (available <= 0) {
    this.status = 'depleted';
  } else if (surplus > 0) {
    this.status = 'surplus';
  } else if (this.minStockThreshold > 0 && available <= this.minStockThreshold) {
    this.status = 'low_stock';
  } else {
    this.status = 'available';
  }

  next();
});

materialInventorySchema.index({ name: 'text', brand: 'text', sku: 'text', storageLocation: 'text' });
materialInventorySchema.index({ status: 1, category: 1, deleted: 1 });
materialInventorySchema.index({ building: 1, deleted: 1 });

const MaterialInventory = mongoose.model('MaterialInventory', materialInventorySchema);

module.exports = MaterialInventory;
