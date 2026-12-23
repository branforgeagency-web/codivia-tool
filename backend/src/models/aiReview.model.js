const mongoose = require('mongoose');
const { toJSON } = require('./plugins');
const { AI_REVIEW_STATUS, AI_REVIEW_STATUS_LIST } = require('../config/aiReview');

const { ObjectId, Mixed } = mongoose.Schema.Types;

// History of "Validate using AI": one row per run, never overwritten. A run belongs to one submission
// (resultAt = ChartResult.at); `slot` 1..maxRuns is unique per `limitKey` (per chart by default), so two
// clicks at once cannot go past the limit. A failed run gives its slot back (slot unset) but stays in history.
const aiReviewSchema = new mongoose.Schema(
  {
    student: { type: ObjectId, ref: 'User', required: true },
    chart: { type: String, ref: 'Chart', required: true },
    dept: { type: String, required: true },
    resultAt: { type: Number, required: true },
    attempt: { type: Number, default: 1 },
    round: { type: Number, default: undefined },
    slot: { type: Number, default: undefined },
    // What the slot counts over (config AI_REVIEW.limitPer): 'chart', 'a:<attempt>' or 's:<resultAt>'.
    limitKey: { type: String, default: undefined },
    status: { type: String, enum: AI_REVIEW_STATUS_LIST, default: AI_REVIEW_STATUS.RUNNING },
    provider: { type: String, default: '' },
    model: { type: String, default: '' },
    promptVersion: { type: String, default: '' }, // short hash of the prompt used
    text: { type: String, default: '' }, // the AI's answer as given
    data: { type: Mixed, default: undefined }, // the answer parsed, when it is JSON
    error: { type: String, default: undefined, private: true }, // why it failed (server log only)
    usage: { input: Number, output: Number },
    durationMs: { type: Number, default: undefined },
    finishedAt: { type: Date, default: undefined },
  },
  { timestamps: { createdAt: true, updatedAt: false }, versionKey: false }
);

aiReviewSchema.index({ student: 1, chart: 1, createdAt: -1 });
aiReviewSchema.index({ student: 1, chart: 1, resultAt: 1, slot: 1 }, { unique: true, partialFilterExpression: { slot: { $type: 'number' } } });
// The limit itself: one run per slot (1..maxRuns) per student + chart + limitKey, so parallel clicks
// can't pass it. Older runs have no limitKey and are counted by the service instead.
aiReviewSchema.index(
  { student: 1, chart: 1, limitKey: 1, slot: 1 },
  { unique: true, partialFilterExpression: { slot: { $type: 'number' }, limitKey: { $type: 'string' } } }
);
aiReviewSchema.plugin(toJSON);

module.exports = mongoose.model('AiReview', aiReviewSchema);
