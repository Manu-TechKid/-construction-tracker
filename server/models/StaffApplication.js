const mongoose = require('mongoose');
const crypto = require('crypto');

const staffApplicationCounterSchema = new mongoose.Schema({
  year: { type: Number, required: true, unique: true },
  count: { type: Number, default: 0 },
});

const StaffApplicationCounter =
  mongoose.models.StaffApplicationCounter ||
  mongoose.model('StaffApplicationCounter', staffApplicationCounterSchema);

const DEFAULT_WEEKLY_AVAILABILITY = [
  { day: 'Monday', available: false, preferredStart: '', preferredEnd: '' },
  { day: 'Tuesday', available: false, preferredStart: '', preferredEnd: '' },
  { day: 'Wednesday', available: false, preferredStart: '', preferredEnd: '' },
  { day: 'Thursday', available: false, preferredStart: '', preferredEnd: '' },
  { day: 'Friday', available: false, preferredStart: '', preferredEnd: '' },
  { day: 'Saturday', available: false, preferredStart: '', preferredEnd: '' },
  { day: 'Sunday', available: false, preferredStart: '', preferredEnd: '' },
];

const weeklyAvailabilitySchema = new mongoose.Schema(
  {
    day: {
      type: String,
      enum: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
      required: true,
    },
    available: { type: Boolean, default: false },
    preferredStart: { type: String, trim: true, default: '' },
    preferredEnd: { type: String, trim: true, default: '' },
  },
  { _id: false }
);

const referenceSchema = new mongoose.Schema(
  {
    nameAndRelationship: { type: String, trim: true, default: '' },
    phone: { type: String, trim: true, default: '' },
  },
  { _id: false }
);

const staffApplicationSchema = new mongoose.Schema(
  {
    applicationNumber: {
      type: String,
      trim: true,
      uppercase: true,
    },
    applicationType: {
      type: String,
      enum: ['cleaning', 'construction', 'general'],
      default: 'cleaning',
    },
    // Unique tokenized invite link sent to candidate (no account required)
    inviteToken: {
      type: String,
      unique: true,
      sparse: true,
      index: true,
    },
    tokenExpiresAt: {
      type: Date,
      default: () => new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days
    },
    submittedAt: { type: Date, default: null },

    status: {
      type: String,
      enum: ['invited', 'submitted', 'under_review', 'approved', 'hired', 'rejected'],
      default: 'invited',
    },

    // 01. Applicant Information
    applicantInfo: {
      fullLegalName: { type: String, trim: true, default: '' },
      preferredName: { type: String, trim: true, default: '' },
      phone: { type: String, trim: true, default: '' },
      email: { type: String, trim: true, lowercase: true, default: '' },
      streetAddress: { type: String, trim: true, default: '' },
      city: { type: String, trim: true, default: '' },
      state: { type: String, trim: true, default: '' },
      zipCode: { type: String, trim: true, default: '' },
    },

    // 02. Position & Employment Details
    positionDetails: {
      positionsOfInterest: {
        type: [String],
        default: [],
      },
      otherPosition: { type: String, trim: true, default: '' },
      employmentPreference: {
        type: String,
        enum: ['full_time', 'part_time', 'on_call_flexible', ''],
        default: '',
      },
      legallyAuthorizedUS: { type: Boolean, default: null },
      ableToTravel: { type: Boolean, default: null },
      earliestStartDate: { type: Date, default: null },
    },

    // 03. Weekly Availability (Mon–Sun)
    weeklyAvailability: {
      type: [weeklyAvailabilitySchema],
      default: () => DEFAULT_WEEKLY_AVAILABILITY.map((d) => ({ ...d })),
    },

    // 04. Cleaning Experience & Skills
    experienceAndSkills: {
      yearsOfExperience: { type: String, trim: true, default: '' },
      languagesSpoken: { type: String, trim: true, default: '' },
      cleaningSkills: {
        type: [String],
        default: [],
      },
      additionalSkills: { type: String, trim: true, default: '' },
    },

    // 05. Previous Employment
    previousEmployment: {
      mostRecentEmployer: { type: String, trim: true, default: '' },
      jobTitleDuties: { type: String, trim: true, default: '' },
      datesEmployed: { type: String, trim: true, default: '' },
      employerPhone: { type: String, trim: true, default: '' },
    },

    // 06. Professional References
    references: {
      type: [referenceSchema],
      default: () => [
        { nameAndRelationship: '', phone: '' },
        { nameAndRelationship: '', phone: '' },
      ],
    },

    // 07. Bank Information — Direct Deposit (Optional, encrypted at rest!)
    bankInfo: {
      bankName: { type: String, trim: true, default: '' },
      accountHolderName: { type: String, trim: true, default: '' },
      routingNumberEncrypted: { type: String, select: false, default: '' },
      routingLast4: { type: String, default: '' },
      accountNumberEncrypted: { type: String, select: false, default: '' },
      accountLast4: { type: String, default: '' },
      accountType: {
        type: String,
        enum: ['checking', 'savings', ''],
        default: '',
      },
      hasBankInfo: { type: Boolean, default: false },
      authorized: { type: Boolean, default: false },
    },

    // Certification & Signature
    signature: {
      typedName: { type: String, trim: true, default: '' },
      signatureDataUrl: { type: String, default: '' },
      signedDate: { type: Date, default: null },
    },

    // Optional uploaded CV / Resume document
    resumeFile: {
      url: { type: String, trim: true, default: '' },
      filename: { type: String, trim: true, default: '' },
      mimeType: { type: String, trim: true, default: '' },
      uploadedAt: { type: Date, default: null },
    },

    // Admin / Review Metadata
    linkedUser: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    reviewedAt: { type: Date, default: null },
    reviewNotes: { type: String, trim: true, default: '' },
    internalNotes: { type: String, trim: true, default: '' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    deleted: { type: Boolean, default: false },
    deletedAt: { type: Date, default: null },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

staffApplicationSchema.pre('save', async function (next) {
  if (this.isNew && !this.inviteToken) {
    this.inviteToken = crypto.randomBytes(24).toString('hex');
  }
  if (this.isNew && !this.applicationNumber) {
    try {
      const year = new Date().getFullYear();
      const counter = await StaffApplicationCounter.findOneAndUpdate(
        { year },
        { $inc: { count: 1 } },
        { new: true, upsert: true }
      );
      this.applicationNumber = `APP-${year}-${String(counter.count).padStart(4, '0')}`;
    } catch (err) {
      this.applicationNumber = `APP-${Date.now()}`;
    }
  }
  next();
});

staffApplicationSchema.index({ status: 1, applicationType: 1, deleted: 1 });
staffApplicationSchema.index({ 'applicantInfo.fullLegalName': 'text', 'applicantInfo.email': 'text', 'applicantInfo.phone': 'text' });

staffApplicationSchema.statics.DEFAULT_WEEKLY_AVAILABILITY = DEFAULT_WEEKLY_AVAILABILITY;

const StaffApplication =
  mongoose.models.StaffApplication ||
  mongoose.model('StaffApplication', staffApplicationSchema);

module.exports = { StaffApplication, StaffApplicationCounter, DEFAULT_WEEKLY_AVAILABILITY };
