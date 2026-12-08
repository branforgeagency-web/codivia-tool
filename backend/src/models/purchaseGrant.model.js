const mongoose = require('mongoose');
const { ALLOCATION_LEVEL_KEYS, ALL_LEVELS } = require('../config/allocations');
const { toJSON } = require('./plugins');

const { ObjectId } = mongoose.Schema.Types;

// Charts a student bought: one per captured home-site payment (`payment` is unique, so a purchase is
// granted once). Same range rule as an Allocation: charts start..end of `level` in pool order
// (config/allocations.js); a range past the department's charts fills as charts are uploaded.
// Owned by this backend (the home app only writes `home_payments`).
const purchaseGrantSchema = new mongoose.Schema(
  {
    student: { type: ObjectId, ref: 'User', required: true },
    payment: { type: ObjectId, required: true }, // home_payments _id
    package: { type: ObjectId, ref: 'Package', default: null },
    name: { type: String, default: '' }, // package name as bought
    dept: { type: String, required: true, uppercase: true, trim: true },
    level: { type: String, enum: ALLOCATION_LEVEL_KEYS, default: ALL_LEVELS },
    chartCount: { type: Number, required: true, min: 1 },
    start: { type: Number, required: true, min: 1 },
    end: { type: Number, required: true, min: 1 },
    paidAt: { type: Date, default: null },
    expiresAt: { type: Date, default: null }, // null = never
    revokedAt: { type: Date, default: null }, // set when the payment is refunded
  },
  { timestamps: true }
);

purchaseGrantSchema.index({ payment: 1 }, { unique: true });
purchaseGrantSchema.index({ student: 1, dept: 1 });
purchaseGrantSchema.plugin(toJSON);

module.exports = mongoose.model('PurchaseGrant', purchaseGrantSchema);
