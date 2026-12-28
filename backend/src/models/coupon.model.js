const mongoose = require('mongoose');
const { COUPON_TYPE_KEYS, COUPON_LIMITS: L, COUPON_DEFAULTS } = require('../config/coupons');
const { toJSON } = require('./plugins');

const { ObjectId } = mongoose.Schema.Types;

// A discount code. The website's server reads this collection at checkout: keep the field names in step
// with codivia-home server/models/Coupon.js. Uses are counted from home_payments, never stored here.
const couponSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, uppercase: true, trim: true, maxlength: L.code },
    note: { type: String, trim: true, default: '', maxlength: L.note }, // admin only
    type: { type: String, enum: COUPON_TYPE_KEYS, default: COUPON_DEFAULTS.type },
    value: { type: Number, required: true, min: 1 }, // percent, or rupees
    minAmount: { type: Number, default: null, min: 1 }, // rupees; null = any order
    startsAt: { type: Date, default: null },
    endsAt: { type: Date, default: null },
    maxUses: { type: Number, default: null, min: 1 }, // null = no limit
    maxUsesPerStudent: { type: Number, default: null, min: 1 },
    isActive: { type: Boolean, default: true },
    deletedAt: { type: Date, default: null },
    createdBy: { type: ObjectId, ref: 'User', default: null },
    updatedBy: { type: ObjectId, ref: 'User', default: null },
  },
  { timestamps: true, collection: 'coupons' }
);

// A deleted coupon's code can be used again.
couponSchema.index({ code: 1 }, { unique: true, partialFilterExpression: { deletedAt: null } });
couponSchema.plugin(toJSON);

module.exports = mongoose.model('Coupon', couponSchema);
