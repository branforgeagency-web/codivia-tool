const mongoose = require('mongoose');
const { toJSON } = require('./plugins');

const { ObjectId, Mixed } = mongoose.Schema.Types;

// A student's latest score on one chart: one document per (student, chart), so submitting a chart
// again overwrites it and a chart only ever counts once towards a certificate.
// The score fields are the frontend's saved progress entry, unchanged.
const chartResultSchema = new mongoose.Schema(
  {
    student: { type: ObjectId, ref: 'User', required: true },
    chart: { type: String, ref: 'Chart', required: true },
    dept: { type: String, required: true },
    // null = submitted but not scored yet (chart without an answer key). Leave nulls out of every average.
    accuracy: { type: Number, default: null, min: 0, max: 100 },
    scoredBy: { type: String, enum: ['ai'], default: undefined }, // 'ai' = the automatic score came from the AI analysis
    total: { type: Number, required: true, min: 0 },
    correct: { type: Number, required: true, min: 0 }, // how many codes were right
    at: { type: Number, required: true }, // when submitted, ms since epoch
    drgOk: Boolean,
    ip: { type: Mixed, default: undefined }, // inpatient: { rubric: [{ key, label, weight, earned }], drg: { mine, key, mineWeight, keyWeight, grouped … } }
    miss: { type: [String], default: undefined }, // codes missed
    wrong: { type: [Mixed], default: undefined }, // [entered code, audited code] pairs
    // What was graded, kept for the auditor (not sent in the students' results map: see RESULT_LIST_FIELDS).
    submission: { type: Mixed, default: undefined }, // the submitted coding sheet (dx, lines, pcs, drg …)
    checks: { type: [Mixed], default: undefined }, // gradeWork checklist: [{ ok, title, why, kind }]
    // Set when an auditor completes an audit of THIS submission (a new submission replaces the row).
    // `accuracy` then holds the audited score and autoAccuracy the automatic one (null = there was none).
    autoAccuracy: { type: Number, min: 0, max: 100, default: undefined },
    audit: { type: Mixed, default: undefined }, // { verdict, finalAccuracy, autoAccuracy, findings, feedback, auditorName, at, appeal, appeals, finalizedAt }
    auditPausedAt: { type: Date, default: undefined }, // "Correct my coding": taken back from the audit
    round: { type: Number, default: undefined }, // audit round of this submission (1, 2 … after Continue audit)
    attempt: { type: Number, default: undefined }, // attempt number (2, 3 … after Redo)
    // When the student pressed "Submit to Audit" on THIS submission. New submissions store null; rows
    // from before this flag existed have no field and stay in the auditor's queue.
    auditRequestedAt: { type: Date, default: undefined },
  },
  { versionKey: false }
);

chartResultSchema.index({ student: 1, chart: 1 }, { unique: true });
chartResultSchema.index({ student: 1, dept: 1 });
chartResultSchema.plugin(toJSON);

module.exports = mongoose.model('ChartResult', chartResultSchema);
// Fields left out when many results are listed at once (they are large and only the auditor needs them).
module.exports.RESULT_LIST_FIELDS = '-_id -student -submission -checks';
