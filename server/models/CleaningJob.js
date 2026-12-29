const mongoose = require('mongoose');

const cleaningJobSchema = new mongoose.Schema({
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
  // Billing structure: contract-based vs hourly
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
  // Who scheduled the task
  scheduledBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
  },
  scheduledByName: {
    type: String,
    trim: true,
    default: '',
  },
  // Who performed the work (supports multiple User refs + legacy free-text string)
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

cleaningJobSchema.index({ building: 1, serviceDate: -1 });
cleaningJobSchema.index({ serviceFrequency: 1, billingType: 1 });
cleaningJobSchema.index({ scheduledBy: 1 });

const CleaningJob = mongoose.model('CleaningJob', cleaningJobSchema);

module.exports = CleaningJob;