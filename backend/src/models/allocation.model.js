const mongoose = require('mongoose');
const { toJSON } = require('./plugins');
const { ALL_LEVELS, ALLOCATION_LEVEL_KEYS } = require('../config/allocations');
const { ALL_DISEASES } = require('../config/diseases');

const { ObjectId } = mongoose.Schema.Types;

// The range of a department's charts assigned to a student: charts `start`..`end` (1-based,
// inclusive, by chart `position`). One document per (student, department). Same as the frontend's
// allocation range; a legacy allocation of N charts is { start: 1, end: N }. With a `level` the
// range counts only that difficulty's charts (config/allocations.js); with a `disease` only that disease's.
const allocationSchema = new mongoose.Schema(
  {
    student: { type: ObjectId, ref: 'User', required: true },
    dept: { type: String, required: true, uppercase: true, trim: true },
    start: { type: Number, required: true, min: 1 },
    end: { type: Number, required: true, min: 1 },
    level: { type: String, enum: ALLOCATION_LEVEL_KEYS, default: ALL_LEVELS },
    disease: { type: String, default: ALL_DISEASES }, // all | none (charts without a disease) | a disease id | sys:<system id> or sys:none (a whole system)
  },
  { timestamps: true }
);

allocationSchema.index({ student: 1, dept: 1 }, { unique: true });
allocationSchema.index({ dept: 1 });
allocationSchema.plugin(toJSON);

module.exports = mongoose.model('Allocation', allocationSchema);
