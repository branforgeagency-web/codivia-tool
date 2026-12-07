const mongoose = require('mongoose');
const { toJSON } = require('./plugins');

const { ObjectId, Mixed } = mongoose.Schema.Types;

// History: one finished attempt of a chart, saved when the student presses Redo. Keeps the score
// (ChartResult) and the whole audit (ChartAudit: findings, feedback, rounds, appeal conversation)
// as they were, so neither the student nor the auditor loses them.
const chartAttemptSchema = new mongoose.Schema(
  {
    student: { type: ObjectId, ref: 'User', required: true },
    chart: { type: String, ref: 'Chart', required: true },
    dept: { type: String, required: true },
    attempt: { type: Number, required: true, min: 1 },
    result: { type: Mixed, default: undefined },
    audit: { type: Mixed, default: undefined },
    endedAt: { type: Date, default: Date.now },
  },
  { versionKey: false }
);

chartAttemptSchema.index({ student: 1, chart: 1, attempt: 1 }, { unique: true });
chartAttemptSchema.plugin(toJSON);

module.exports = mongoose.model('ChartAttempt', chartAttemptSchema);
