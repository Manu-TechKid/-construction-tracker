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

const employerHistorySchema = new mongoose.Schema(
  {
    company: { type: String, trim: true, default: '' },
    jobTitle: { type: String, trim: true, default: '' },
    fromMonth: { type: String, trim: true, default: '' },
    toMonth: { type: String, trim: true, default: '' },
    employerPhone: { type: String, trim: true, default: '' },
    reasonForLeaving: { type: String, trim: true, default: '' },
    mainDuties: { type: String, trim: true, default: '' },
  },
  { _id: false }
);

const referenceSchema = new mongoose.Schema(
  {
    name: { type: String, trim: true, default: '' },
    relationship: { type: String, trim: true, default: '' },
    // Kept for legacy records created before name/relationship split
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
      enum: ['unified', 'cleaning', 'construction', 'general'],
      default: 'unified',
    },
    inviteToken: {
      type: String,
      unique: true,
      sparse: true,
      index: true,
    },
    tokenExpiresAt: {
      type: Date,
      default: () => new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    },
    submittedAt: { type: Date, default: null },

    status: {
      type: String,
      enum: ['invited', 'submitted', 'under_review', 'approved', 'hired', 'rejected'],
      default: 'invited',
    },

    // 01. Personal Information
    applicantInfo: {
      fullLegalName: { type: String, trim: true, default: '' },
      preferredName: { type: String, trim: true, default: '' },
      phone: { type: String, trim: true, default: '' },
      altPhone: { type: String, trim: true, default: '' },
      email: { type: String, trim: true, lowercase: true, default: '' },
      streetAddress: { type: String, trim: true, default: '' },
      city: { type: String, trim: true, default: '' },
      state: { type: String, trim: true, default: '' },
      zipCode: { type: String, trim: true, default: '' },
      preferredContactMethod: {
        type: String,
        enum: ['Phone call', 'Text message', 'Email', ''],
        default: '',
      },
      over18: { type: Boolean, default: null },
      legallyAuthorizedUS: { type: Boolean, default: null },
      needsSponsorship: { type: Boolean, default: null },
    },

    // 02. Position and Employment Details
    positionDetails: {
      positionsOfInterest: {
        type: [String],
        default: [],
      },
      otherPosition: { type: String, trim: true, default: '' },
      employmentTypes: {
        type: [String],
        default: [],
      },
      // Legacy single-value field kept for backward compatibility
      employmentPreference: {
        type: String,
        enum: ['full_time', 'part_time', 'on_call_flexible', 'contract', ''],
        default: '',
      },
      paySchedule: {
        type: String,
        enum: ['Daily', 'Weekly', 'Every two weeks', ''],
        default: '',
      },
      desiredPayRate: { type: String, trim: true, default: '' },
      earliestStartDate: { type: Date, default: null },
      // Legacy copy kept for older records
      legallyAuthorizedUS: { type: Boolean, default: null },
      ableToTravel: { type: Boolean, default: null },
      willingToWorkOvertime: { type: Boolean, default: null },
      reliableTransportation: { type: Boolean, default: null },
      validDriversLicense: { type: Boolean, default: null },
      canPerformEssentialDuties: { type: Boolean, default: null },
    },

    // 03. Weekly Availability (Mon–Sun)
    weeklyAvailability: {
      type: [weeklyAvailabilitySchema],
      default: () => DEFAULT_WEEKLY_AVAILABILITY.map((d) => ({ ...d })),
    },

    // 04. Experience and Skills
    experienceAndSkills: {
      hasConstructionExperience: { type: Boolean, default: null },
      yearsConstruction: { type: String, trim: true, default: '' },
      yearsCleaning: { type: String, trim: true, default: '' },
      // Legacy combined field
      yearsOfExperience: { type: String, trim: true, default: '' },
      cleaningSkills: {
        type: [String],
        default: [],
      },
      tradeSkills: {
        type: [String],
        default: [],
      },
      certifications: {
        type: [String],
        default: [],
      },
      languagesSpoken: { type: String, trim: true, default: '' },
      additionalSkills: { type: String, trim: true, default: '' },
    },

    // 05. Employment History (2 employers)
    employmentHistory: {
      type: [employerHistorySchema],
      default: () => [
        { company: '', jobTitle: '', fromMonth: '', toMonth: '', employerPhone: '', reasonForLeaving: '', mainDuties: '' },
        { company: '', jobTitle: '', fromMonth: '', toMonth: '', employerPhone: '', reasonForLeaving: '', mainDuties: '' },
      ],
    },
    // Legacy single-employer field kept for backward compatibility
    previousEmployment: {
      mostRecentEmployer: { type: String, trim: true, default: '' },
      jobTitleDuties: { type: String, trim: true, default: '' },
      datesEmployed: { type: String, trim: true, default: '' },
      employerPhone: { type: String, trim: true, default: '' },
    },

    // 06. References and Emergency Contact
    references: {
      type: [referenceSchema],
      default: () => [
        { name: '', relationship: '', nameAndRelationship: '', phone: '' },
        { name: '', relationship: '', nameAndRelationship: '', phone: '' },
      ],
    },
    emergencyContact: {
      name: { type: String, trim: true, default: '' },
      phone: { type: String, trim: true, default: '' },
    },
    referralSource: { type: String, trim: true, default: '' },

    // Legacy encrypted bank info (no longer collected on pre-hire form; kept strictly for older records)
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

    // 07. Declaration & Signatures (including mandatory Maryland Lie Detector Notice)
    signature: {
      lieDetectorSignatureName: { type: String, trim: true, default: '' },
      lieDetectorSignatureDate: { type: Date, default: null },
      typedName: { type: String, trim: true, default: '' },
      signatureDataUrl: { type: String, default: '' },
      signedDate: { type: Date, default: null },
      consentAccepted: { type: Boolean, default: false },
    },

    // Optional uploaded CV / Resume document
    resumeFile: {
      url: { type: String, trim: true, default: '' },
      filename: { type: String, trim: true, default: '' },
      mimeType: { type: String, trim: true, default: '' },
      uploadedAt: { type: Date, default: null },
    },

    // For Office Use Only + Admin Review Metadata
    officeUse: {
      receivedBy: { type: String, trim: true, default: '' },
      remarks: { type: String, trim: true, default: '' },
    },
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
staffApplicationSchema.index({
  'applicantInfo.fullLegalName': 'text',
  'applicantInfo.email': 'text',
  'applicantInfo.phone': 'text',
});

staffApplicationSchema.statics.DEFAULT_WEEKLY_AVAILABILITY = DEFAULT_WEEKLY_AVAILABILITY;

const StaffApplication =
  mongoose.models.StaffApplication ||
  mongoose.model('StaffApplication', staffApplicationSchema);

module.exports = { StaffApplication, StaffApplicationCounter, DEFAULT_WEEKLY_AVAILABILITY };
