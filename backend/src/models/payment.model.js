const mongoose = require('mongoose');

const { ObjectId } = mongoose.Schema.Types;

// Razorpay orders written by the Codivia home app (same database). READ ONLY here: never save,
// update or index this collection from the admin portal — the home app owns its shape.
const paymentSchema = new mongoose.Schema(
  {
    user: { type: ObjectId, ref: 'User' },
    package: { type: ObjectId, ref: 'Package' },
    // as bought; chartStart..chartEnd = the set the student picked (chart numbers of that level in the dept)
    packageSnapshot: { name: String, dept: String, chartCount: Number, level: String, chartStart: Number, chartEnd: Number, accessDays: Number, price: Number },
    orderId: String,
    paymentId: String,
    amount: Number, // rupees
    currency: String,
    status: String, // created | processing | captured | failed | expired | refunded
    method: String,
    paidAt: Date,
    accessExpiresAt: Date, // null = never expires
    refundedAt: Date,
  },
  { timestamps: true, strict: false, autoIndex: false, autoCreate: false }
);

module.exports = mongoose.model('Payment', paymentSchema, 'home_payments');
