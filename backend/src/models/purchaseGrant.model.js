const mongoose = require('mongoose');
const { ALLOCATION_LEVEL_KEYS, ALL_LEVELS } = require('../config/allocations');
const { GRANT_MODE } = require('../config/chartPicks');
const { toJSON } = require('./plugins');

const { ObjectId } = mongoose.Schema.Types;

// One chart this pack unlocks. Kept by chart ID, so deleting or moving other charts never changes it.
const grantChartSchema = new mongoose.Schema(
  {
    chart: { type: String, required: true },
    dept: { type: String, required: true },
    pickedAt: { type: Date, default: Date.now },
    openedAt: { type: Date, default: null }, // set when the student first opens it: from then on it can't be taken back (only matters while PICKS_REMOVABLE)
  },
  { _id: false }
);

// Charts a student bought: one per captured home-site payment (`payment` is unique, so a purchase is
// granted once). `chartCount` = how many charts it gives, `charts` = the ones it unlocks so far.
//   mode picks: the student chooses them (any department, any level).
//   mode range (older packs): start..end of `level` in one `dept`; filled in by pinRanges().
// Owned by this backend (the home app only writes `home_payments`).
const purchaseGrantSchema = new mongoose.Schema(
  {
    student: { type: ObjectId, ref: 'User', required: true },
    payment: { type: ObjectId, required: true }, // home_payments _id; free charts: the student's own _id, so the unique index gives them once per account
    free: { type: Boolean, default: false }, // the free charts every account starts with (FREE_CHARTS)
    package: { type: ObjectId, ref: 'Package', default: null },
    name: { type: String, default: '' }, // package name as bought
    mode: { type: String, enum: Object.values(GRANT_MODE), default: GRANT_MODE.RANGE },
    chartCount: { type: Number, required: true, min: 1 },
    charts: { type: [grantChartSchema], default: [] },
    // range packs only
    dept: { type: String, uppercase: true, trim: true, default: null },
    level: { type: String, enum: ALLOCATION_LEVEL_KEYS, default: ALL_LEVELS },
    start: { type: Number, min: 1, default: null },
    end: { type: Number, min: 1, default: null },
    paidAt: { type: Date, default: null },
    expiresAt: { type: Date, default: null }, // null = never
    revokedAt: { type: Date, default: null }, // set when the payment is refunded
    // Last "ends soon" email: { days before the end, the end date it was about } (services/packReminder.service.js)
    reminded: { type: new mongoose.Schema({ days: Number, expiresAt: Date }, { _id: false }), default: null },
    emailedAt: { type: Date, default: null }, // confirmation email sent (email/account.js)
  },
  { timestamps: true }
);

purchaseGrantSchema.index({ payment: 1 }, { unique: true });
purchaseGrantSchema.index({ student: 1, dept: 1 });
purchaseGrantSchema.index({ 'charts.chart': 1 });
purchaseGrantSchema.index({ expiresAt: 1 });
purchaseGrantSchema.plugin(toJSON);

module.exports = mongoose.model('PurchaseGrant', purchaseGrantSchema);
