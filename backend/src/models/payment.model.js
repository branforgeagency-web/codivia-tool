const mongoose = require('mongoose');

const { ObjectId } = mongoose.Schema.Types;

// Razorpay orders written by the Codivia home app (same database). READ ONLY here: never save,
// update or index this collection from the admin portal — the home app owns its shape.
const paymentSchema = new mongoose.Schema(
  {
    user: { type: ObjectId, ref: 'User' },
    package: { type: ObjectId, ref: 'Package' },
    // As bought. Only on purchases before 2026-12-28: dept, level and chartStart..chartEnd (the picked set: chart numbers of that level in the dept).
    packageSnapshot: {
      name: String,
      chartCount: Number,
      accessDays: Number,
      price: Number,
      dept: String,
      level: String,
      chartStart: Number,
      chartEnd: Number,
    },
    coupon: { id: { type: ObjectId, ref: 'Coupon' }, code: String, price: Number, discount: Number }, // price = before the discount
    orderId: String,
    paymentId: String,
    amount: Number, // rupees
    currency: String,
    status: String, // created | processing | captured | failed | expired | refunded
    method: String,
    paidAt: Date,
    accessExpiresAt: Date, // null = never expires
    refundedAt: Date,
    failureNotice: { paymentId: String, method: String, reason: String, at: Date }, // the failed try the student is emailed about
  },
  { timestamps: true, strict: false, autoIndex: false, autoCreate: false }
);

module.exports = mongoose.model('Payment', paymentSchema, 'home_payments');
