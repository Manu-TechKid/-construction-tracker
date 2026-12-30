const mongoose = require('mongoose');
const path = require('path');
const fs = require('fs');

const buildingSchema = new mongoose.Schema({
    name: {
        type: String,
        required: [true, 'Building name is required'],
        trim: true
    },
    address: {
        type: String,
        required: [true, 'Address is required']
    },
    city: {
        type: String,
        required: [true, 'City is required'],
        trim: true
    },
    location: {
        coordinates: {
            latitude: {
                type: Number,
                default: null
            },
            longitude: {
                type: Number,
                default: null
            }
        },
        geofenceRadius: {
            type: Number,
            default: 100, // Default radius in meters
            min: 10,
            max: 1000
        },
        lastUpdated: {
            type: Date,
            default: Date.now
        }
    },
    administrator: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: [true, 'Administrator is required']
    },
    managementCompany: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'ManagementCompany',
        default: null
    },
    paymentTerms: {
        type: String,
        enum: ['net_15', 'net_30', 'net_60', 'net_90'],
        default: 'net_30'
    },
    // Service Manager Contact
    serviceManagerName: {
        type: String,
        trim: true
    },
    serviceManagerEmail: {
        type: String,
        trim: true,
        lowercase: true,
        match: [/^\S+@\S+\.\S+$/, 'Please provide a valid email']
    },
    serviceManagerPhone: {
        type: String,
        trim: true
    },
    // General Manager / Community Manager Contact
    generalManagerName: {
        type: String,
        trim: true
    },
    generalManagerEmail: {
        type: String,
        trim: true,
        lowercase: true,
        match: [/^\S+@\S+\.\S+$/, 'Please provide a valid email']
    },
    generalManagerPhone: {
        type: String,
        trim: true
    },
    
    // Maintenance Manager Contact
    maintenanceManagerName: {
        type: String,
        trim: true
    },
    maintenanceManagerEmail: {
        type: String,
        trim: true,
        lowercase: true,
        match: [/^\S+@\S+\.\S+$/, 'Please provide a valid email']
    },
    maintenanceManagerPhone: {
        type: String,
        trim: true
    },
    
    // Third Contact (Optional)
    thirdContactName: {
        type: String,
        trim: true
    },
    thirdContactRole: {
        type: String,
        trim: true
    },
    thirdContactEmail: {
        type: String,
        trim: true,
        lowercase: true,
        match: [/^\S+@\S+\.\S+$/, 'Please provide a valid email']
    },
    thirdContactPhone: {
        type: String,
        trim: true
    },
    apartments: [{
        number: {
            type: String,
            required: [true, 'Apartment number is required'],
            trim: true
        },
        block: {
            type: String,
            required: [true, 'Block is required'],
            trim: true
        },
        floor: {
            type: String,
            required: [true, 'Floor is required'],
            trim: true
        },
        status: {
            type: String,
            enum: ['vacant', 'occupied', 'under_renovation', 'reserved'],
            default: 'vacant'
        },
        type: {
            type: String,
            enum: ['standard', 'studio', 'loft', 'duplex', 'penthouse', 'other'],
            default: 'standard'
        },
        area: {
            type: Number,
            min: 0
        },
        bedrooms: {
            type: Number,
            min: 0,
            default: 0
        },
        bathrooms: {
            type: Number,
            min: 1,
            default: 1
        },
        notes: {
            type: String,
            trim: true
        },
        createdAt: {
            type: Date,
            default: Date.now
        },
        updatedAt: {
            type: Date,
            default: Date.now
        },
        createdBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: false
        },
        updatedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User'
        },
        photos: [{
            url: {
                type: String,
                required: true
            },
            caption: {
                type: String,
                trim: true
            },
            uploadedBy: {
                type: mongoose.Schema.Types.ObjectId,
                ref: 'User',
                required: true
            },
            uploadedAt: {
                type: Date,
                default: Date.now
            },
            isPrimary: {
                type: Boolean,
                default: false
            }
        }]
    }],
    // Distinct common areas (separate from residential apartments)
    commonAreas: [{
        name: {
            type: String,
            required: [true, 'Common area name is required'],
            trim: true
        },
        areaType: {
            type: String,
            enum: ['lobby', 'hallway', 'stairwell', 'elevator', 'gym', 'pool', 'laundry', 'garage', 'roof', 'office', 'courtyard', 'other'],
            default: 'other'
        },
        floor: {
            type: String,
            trim: true
        },
        areaSqFt: {
            type: Number,
            min: 0
        },
        status: {
            type: String,
            enum: ['active', 'under_maintenance', 'under_renovation'],
            default: 'active'
        },
        notes: {
            type: String,
            trim: true
        },
        createdAt: {
            type: Date,
            default: Date.now
        },
        updatedAt: {
            type: Date,
            default: Date.now
        },
        createdBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User'
        },
        updatedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User'
        }
    }],
    // Paint & finish specifications registry for the property
    paintSpecs: [{
        surface: {
            type: String,
            required: [true, 'Surface or room is required'],
            trim: true
        },
        brand: {
            type: String,
            trim: true
        },
        colorName: {
            type: String,
            trim: true
        },
        colorCode: {
            type: String,
            required: [true, 'Paint/finish code is required'],
            trim: true
        },
        sheen: {
            type: String,
            enum: ['flat', 'matte', 'eggshell', 'satin', 'semi-gloss', 'gloss', 'primer', 'other'],
            default: 'eggshell'
        },
        locationScope: {
            type: String,
            trim: true,
            default: 'All Units'
        },
        notes: {
            type: String,
            trim: true
        },
        createdAt: {
            type: Date,
            default: Date.now
        },
        updatedAt: {
            type: Date,
            default: Date.now
        },
        createdBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User'
        },
        updatedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User'
        }
    }],
    // Property digital document vault (contracts, permits, inspections, guarantees)
    documents: [{
        title: {
            type: String,
            required: [true, 'Document title is required'],
            trim: true
        },
        category: {
            type: String,
            enum: ['contract', 'permit', 'inspection', 'guarantee', 'insurance', 'specification', 'other'],
            default: 'contract'
        },
        url: {
            type: String,
            required: [true, 'Document URL or file is required'],
            trim: true
        },
        filename: {
            type: String,
            trim: true
        },
        expirationDate: {
            type: Date,
            default: null
        },
        notes: {
            type: String,
            trim: true
        },
        uploadedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User'
        },
        uploadedAt: {
            type: Date,
            default: Date.now
        }
    }],
    createdAt: {
        type: Date,
        default: Date.now
    },
    createdBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: false
    },
    updatedAt: {
        type: Date,
        default: Date.now
    },
    updatedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    },
    deleted: {
        type: Boolean,
        default: false
    },
    deletedAt: {
        type: Date
    }
}, {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
});

// Virtual for reminders
buildingSchema.virtual('reminders', {
    ref: 'Reminder',
    localField: '_id',
    foreignField: 'building',
    justOne: false
});

// Indexes for better query performance
buildingSchema.index({ name: 'text', address: 'text', city: 'text' });

// Compound index for unique apartment numbers within a building and block
buildingSchema.index(
  { _id: 1, 'apartments.number': 1, 'apartments.block': 1 },
  { unique: true, partialFilterExpression: { 'apartments.number': { $exists: true } } }
);

// Index for faster apartment lookups
buildingSchema.index({ 'apartments._id': 1 });

// Index for status-based queries
buildingSchema.index({ 'apartments.status': 1 });

// Index for floor-based queries
buildingSchema.index({ 'apartments.floor': 1 });

// Index for type-based queries
buildingSchema.index({ 'apartments.type': 1 });

module.exports = mongoose.model('Building', buildingSchema);
