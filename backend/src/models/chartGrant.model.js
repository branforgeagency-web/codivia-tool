const mongoose = require('mongoose');
const { toJSON } = require('./plugins');
const { GRANT_SOURCE } = require('../config/payments');

const { ObjectId } = mongoose.Schema.Types;

// One chart a student owns outside their allocation range (bought in the store). Together with
// Allocation it decides which charts a student may open (services/chartAccess.service.js).
// Unique per (student, chart): fulfilling an order twice can never grant a chart twice.
const chartGrantSchema = new mongoose.Schema(
  {
    student: { type: ObjectId, ref: 'User', required: true },
    chart: { type: String, ref: 'Chart', required: true },
    dept: { type: String, required: true, uppercase: true, trim: true },
    source: { type: String, enum: Object.values(GRANT_SOURCE), default: GRANT_SOURCE.PURCHASE },
    order: { type: ObjectId, ref: 'Order' },
  },
  { timestamps: true }
);

chartGrantSchema.index({ student: 1, chart: 1 }, { unique: true });
chartGrantSchema.index({ student: 1, dept: 1 });
chartGrantSchema.index({ chart: 1 });
chartGrantSchema.plugin(toJSON);

module.exports = mongoose.model('ChartGrant', chartGrantSchema);
