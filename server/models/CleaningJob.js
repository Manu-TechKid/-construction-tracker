const mongoose = require('mongoose');

const DEFAULT_CHECKLIST = [
  { key: 'kitchen', label: 'Kitchen', completed: false, isPending: false, isCustom: false, note: '' },
  { key: 'appliances', label: 'Appliances', completed: false, isPending: false, isCustom: false, note: '' },
  { key: 'washer', label: 'Washer', completed: false, isPending: false, isCustom: false, note: '' },
  { key: 'dryer', label: 'Dryer', completed: false, isPending: false, isCustom: false, note: '' },
  { key: 'bathrooms', label: 'Bathrooms', completed: false, isPending: false, isCustom: false, note: '' },
  { key: 'floors', label: 'Floors', completed: false, isPending: false, isCustom: false, note: '' },
  { key: 'windows', label: 'Windows', completed: false, isPending: false, isCustom: false, note: '' },
  { key: 'doors', label: 'Doors', completed: false, isPending: false, isCustom: false, note: '' },
  { key: 'cabinets', label: 'Cabinets', completed: false, isPending: false, isCustom: false, note: '' },
];

const checklistItemSchema = new mongoose.Schema({
  key: { type: String, trim: true },
  label: { type: String, required: true, trim: true },
  completed: { type: Boolean, default: false },
  isPending: { type: Boolean, default: false },
  isCustom: { type: Boolean, default: false },
  note: { type: String, trim: true, default: '' },
}, { _id: true });

const photoSchema = new mongoose.Schema({
  url: { type: String, required: true },
  filename: { type: String, trim: true },
  type: { type: String, enum: ['before', 'after', 'pending', 'closure'], default: 'before' },
  caption: { type: String, trim: true, default: '' },
  uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  uploadedAt: { type: Date, default: Date.now },
}, { _id: true });

const workerLogSchema = new mongoose.Schema({
  worker: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  workerName: { type: String, trim: true, default: '' },
  clockIn: { type: String, trim: true, default: '' },
  clockOut: { type: String, trim: true, default: '' },
  breakMinutes: { type: Number, min: 0, default: 0 },
  effectiveHours: { type: Number, min: 0, default: 0 },
  returnHours: { type: Number, min: 0, default: 0 },
  paymentMode: { type: String, enum: ['hourly', 'per_unit', 'contract'], default: 'hourly' },
  agreedRate: { type: Number, min: 0, default: 0 },
  earnedAmount: { type: Number, min: 0, default: 0 },
  paidAmount: { type: Number, min: 0, default: 0 },
  pendingBalance: { type: Number, default: 0 },
}, { _id: true });

const returnVisitSchema = new mongoose.Schema({
  reason: {
    type: String,
    enum: ['painting', 'touch_up', 'reclean', 'missing_task', 'manager_request', 'other'],
    default: 'touch_up',
  },
  description: { type: String, trim: true, default: '' },
  assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  assignedToName: { type: String, trim: true, default: '' },
  scheduledDate: { type: Date },
  actualDate: { type: Date },
  hours: { type: Number, min: 0, default: 0 },
  cost: { type: Number, min: 0, default: 0 },
  status: { type: String, enum: ['pending', 'completed'], default: 'pending' },
  closureNotes: { type: String, trim: true, default: '' },
  closurePhotoUrl: { type: String, trim: true, default: '' },
  completedAt: { type: Date },
  completedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  createdAt: { type: Date, default: Date.now },
}, { _id: true });

const cleaningJobSchema = new mongoose.Schema({
  // Section 1: Identification & Responsibilities
  serviceNumber: {
    type: String,
    trim: true,
    index: true,
  },
  date: {
    type: Date,
    default: Date.now,
  },
  serviceDate: {
    type: Date,
  },
  building: {
    type: mongoose.Schema.ObjectId,
    ref: 'Building',
    required: true,
  },
  unit: {
    type: String,
    trim: true,
  },
  subcategory: {
    type: String,
    trim: true,
  },
  cleaningType: {
    type: String,
    enum: ['general_clean', 'touch_up', 'heavy_clean', 'move_in', 'move_out', 'other'],
    default: 'general_clean',
  },
  // Service frequency: one-time vs recurring
  serviceFrequency: {
    type: String,
    enum: ['one_time', 'recurring'],
    default: 'one_time',
  },
  recurrencePattern: {
    type: String,
    enum: ['', 'daily', 'weekly', 'biweekly', 'monthly', 'quarterly', 'custom'],
    default: '',
  },
  recurrenceNotes: {
    type: String,
    trim: true,
    default: '',
  },
  // Rooms / scope cleaned
  roomsCleaned: {
    type: Number,
    min: 0,
    default: 0,
  },
  roomDetails: {
    type: String,
    trim: true,
    default: '',
  },
  // Billing structure: contract-based vs hourly (legacy top-level fields kept synced)
  billingType: {
    type: String,
    enum: ['contract', 'hourly'],
    default: 'contract',
  },
  hoursWorked: {
    type: Number,
    min: 0,
    default: 0,
  },
  hourlyRate: {
    type: Number,
    min: 0,
    default: 0,
  },
  // Responsibilities
  scheduledBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
  },
  scheduledByName: {
    type: String,
    trim: true,
    default: '',
  },
  workers: [
    {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
  ],
  worker: {
    type: String,
    trim: true,
  },
  supervisor: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
  },
  supervisorName: {
    type: String,
    trim: true,
    default: '',
  },
  returnAssignedTo: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
  },
  returnAssignedToName: {
    type: String,
    trim: true,
    default: '',
  },
  finalApproval: {
    approved: { type: Boolean, default: false },
    approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    approvedByName: { type: String, trim: true, default: '' },
    approvedAt: { type: Date },
    notes: { type: String, trim: true, default: '' },
  },
  // Task checklist (Kitchen, Appliances, Washer, Dryer, Bathrooms, Floors, Windows, Doors, Cabinets + custom)
  checklist: {
    type: [checklistItemSchema],
    default: [],
  },
  // Evidence photos (before / after / pending / closure)
  photos: {
    type: [photoSchema],
    default: [],
  },
  // Section 2: Times, Hours, Worker Payments, DSJ Costs & Profit
  workerLogs: {
    type: [workerLogSchema],
    default: [],
  },
  dsjCosts: {
    labor: { type: Number, min: 0, default: 0 },
    materials: { type: Number, min: 0, default: 0 },
    transport: { type: Number, min: 0, default: 0 },
    subcontract: { type: Number, min: 0, default: 0 },
    returnVisit: { type: Number, min: 0, default: 0 },
    other: { type: Number, min: 0, default: 0 },
    total: { type: Number, min: 0, default: 0 },
  },
  clientBilling: {
    billedAmount: { type: Number, min: 0, default: 0 },
    collectedAmount: { type: Number, min: 0, default: 0 },
    pendingReceivable: { type: Number, default: 0 },
    estimatedProfit: { type: Number, default: 0 },
  },
  // Section 3: Pending Tasks & Return Visits ("Alerta roja")
  hasPendingAlert: {
    type: Boolean,
    default: false,
  },
  apartmentOpen: {
    type: Boolean,
    default: false,
  },
  returnVisits: {
    type: [returnVisitSchema],
    default: [],
  },
  // Status & legacy totals
  status: {
    type: String,
    enum: ['pending', 'in_progress', 'completed', 'cancelled'],
    default: 'pending',
  },
  paymentStatus: {
    type: String,
    enum: ['pending', 'paid'],
    default: 'pending',
  },
  cost: {
    type: Number,
    default: 0,
  },
  price: {
    type: Number,
    default: 0,
  },
  observations: {
    type: String,
    trim: true,
    default: '',
  },
  incidents: {
    type: String,
    trim: true,
    default: '',
  },
  supervisorObservations: {
    type: String,
    trim: true,
    default: '',
  },
  pendingItems: {
    type: String,
    trim: true,
    default: '',
  },
  notes: {
    type: String,
    trim: true,
    default: '',
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
}, {
  timestamps: true,
});

cleaningJobSchema.index({ building: 1, unit: 1, serviceDate: -1 });
cleaningJobSchema.index({ building: 1, serviceDate: -1 });
cleaningJobSchema.index({ cleaningType: 1, serviceFrequency: 1, billingType: 1 });
cleaningJobSchema.index({ hasPendingAlert: 1, apartmentOpen: 1 });
cleaningJobSchema.index({ scheduledBy: 1 });

cleaningJobSchema.statics.DEFAULT_CHECKLIST = DEFAULT_CHECKLIST;

const CleaningJob = mongoose.model('CleaningJob', cleaningJobSchema);

module.exports = CleaningJob;