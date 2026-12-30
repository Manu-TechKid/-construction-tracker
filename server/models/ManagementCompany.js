const mongoose = require('mongoose');

const managementCompanySchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Management company name is required'],
      trim: true,
      maxlength: [120, 'Company name cannot exceed 120 characters'],
    },
    legalName: {
      type: String,
      trim: true,
    },
    address: {
      type: String,
      trim: true,
    },
    city: {
      type: String,
      trim: true,
    },
    state: {
      type: String,
      trim: true,
    },
    zipCode: {
      type: String,
      trim: true,
    },
    phone: {
      type: String,
      trim: true,
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
    },
    website: {
      type: String,
      trim: true,
    },
    primaryContactName: {
      type: String,
      trim: true,
    },
    primaryContactTitle: {
      type: String,
      trim: true,
    },
    primaryContactPhone: {
      type: String,
      trim: true,
    },
    primaryContactEmail: {
      type: String,
      trim: true,
      lowercase: true,
    },
    paymentTerms: {
      type: String,
      enum: ['net_15', 'net_30', 'net_60', 'net_90'],
      default: 'net_30',
    },
    notes: {
      type: String,
      trim: true,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    deleted: {
      type: Boolean,
      default: false,
    },
    deletedAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

managementCompanySchema.index({ name: 'text', city: 'text', primaryContactName: 'text' });
managementCompanySchema.index(
  { name: 1 },
  { unique: true, partialFilterExpression: { deleted: { $ne: true } } }
);

const ManagementCompany = mongoose.model('ManagementCompany', managementCompanySchema);

module.exports = ManagementCompany;
