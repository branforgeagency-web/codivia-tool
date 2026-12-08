const mongoose = require('mongoose');
const { PACKAGE_STATUS, PACKAGE_STATUSES, PACKAGE_LIMITS: L, PACKAGE_LEVEL_KEYS, PACKAGE_DEFAULTS } = require('../config/packages');
const { toJSON } = require('./plugins');

const { ObjectId } = mongoose.Schema.Types;

// One pricing card on the home page. Prices are whole rupees; `mrp` is the struck-through price.
// Soft delete: `deletedAt` set = gone from the admin list and the home page, kept in the DB.
const packageSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: L.name },
    badge: { type: String, trim: true, default: '', maxlength: L.badge },
    dept: { type: String, ref: 'Department', required: true, uppercase: true, trim: true },
    chartCount: { type: Number, required: true, min: 1, max: L.chartCount },
    level: { type: String, enum: PACKAGE_LEVEL_KEYS, default: PACKAGE_DEFAULTS.level }, // chart difficulty; 'all' = any level
    price: { type: Number, required: true, min: 0, max: L.price },
    mrp: { type: Number, default: null, min: 0, max: L.price },
    description: { type: String, trim: true, default: '', maxlength: L.description },
    highlightNote: { type: String, trim: true, default: '', maxlength: L.highlightNote },
    features: { type: [{ type: String, trim: true, maxlength: L.feature }], default: [] },
    accessDays: { type: Number, required: true, min: 1, max: L.accessDays },
    ctaLabel: { type: String, trim: true, default: '', maxlength: L.ctaLabel },
    footnote: { type: String, trim: true, default: '', maxlength: L.footnote },
    featured: { type: Boolean, default: false }, // the dark "Most popular" card
    status: { type: String, enum: PACKAGE_STATUSES, default: PACKAGE_STATUS.ACTIVE },
    deletedAt: { type: Date, default: null },
    deletedBy: { type: ObjectId, ref: 'User', default: null },
    createdBy: { type: ObjectId, ref: 'User', default: null },
    updatedBy: { type: ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

// `dept` holds the Department id (its key, e.g. CARDIO); `department` populates the record.
packageSchema.virtual('department', { ref: 'Department', localField: 'dept', foreignField: '_id', justOne: true });

packageSchema.index({ deletedAt: 1, status: 1, price: 1 });
packageSchema.index({ dept: 1, deletedAt: 1, status: 1 });
packageSchema.plugin(toJSON);

module.exports = mongoose.model('Package', packageSchema);
