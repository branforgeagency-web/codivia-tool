const mongoose = require('mongoose');
const { toJSON } = require('./plugins');
const { ORDER_STATUS, ORDER_STATUS_LIST, EVENT_SOURCE } = require('../config/payments');

const { ObjectId, Mixed } = mongoose.Schema.Types;

// A chart store order. Prices are snapshotted per item when the order is made, so later price
// changes never alter what was paid. amount = sum of the items, in paise, set by the server only.
const itemSchema = new mongoose.Schema(
  {
    chart: { type: String, ref: 'Chart', required: true },
    dept: { type: String, required: true },
    deptName: { type: String, default: '' },
    difficulty: { type: String, required: true },
    workType: { type: String, default: '' },
    amount: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

// Timeline of what happened (created, checkout opened, verified, webhook, failure, admin re-check).
const eventSchema = new mongoose.Schema(
  {
    at: { type: Date, default: Date.now },
    type: { type: String, required: true },
    source: { type: String, enum: Object.values(EVENT_SOURCE), required: true },
    note: { type: String, default: '' },
    data: { type: Mixed, default: undefined },
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    receipt: { type: String, required: true, unique: true },
    student: { type: ObjectId, ref: 'User', required: true },
    status: { type: String, enum: ORDER_STATUS_LIST, default: ORDER_STATUS.CREATED },
    items: { type: [itemSchema], validate: (v) => v.length > 0 },
    amount: { type: Number, required: true, min: 0 },
    currency: { type: String, required: true },
    expiresAt: { type: Date, required: true },
    razorpay: {
      orderId: { type: String, required: true },
      paymentId: { type: String },
      method: { type: String },
    },
    paidAt: Date,
    grantedAt: Date, // set once every chart is granted (a crash in between is repaired on retry)
    failure: { code: String, reason: String, description: String },
    events: { type: [eventSchema], default: [] },
  },
  { timestamps: true }
);

orderSchema.index({ 'razorpay.orderId': 1 }, { unique: true });
orderSchema.index({ 'razorpay.paymentId': 1 }, { unique: true, sparse: true });
orderSchema.index({ student: 1, createdAt: -1 });
orderSchema.index({ status: 1, createdAt: -1 });
orderSchema.index({ 'items.dept': 1, status: 1 });
orderSchema.plugin(toJSON);

module.exports = mongoose.model('Order', orderSchema);
