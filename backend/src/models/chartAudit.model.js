const mongoose = require('mongoose');
const { AUDIT_STATUS, AUDIT_VERDICT_LIST, FINDING_TYPE_KEYS, APPEAL_STATUS, APPEAL_DECISION_KEYS } = require('../config/auditors');
const { toJSON } = require('./plugins');

const { ObjectId, Mixed } = mongoose.Schema.Types;

const findingSchema = new mongoose.Schema(
  {
    code: { type: String, default: '' }, // the code the finding is about (blank = whole chart)
    type: { type: String, enum: FINDING_TYPE_KEYS, required: true },
    comment: { type: String, default: '' },
    item: { type: String, default: '' }, // the worksheet row it is about (utils/auditItems.js key)
  },
  { _id: false }
);

// The student's appeal of one finding (`finding` = its index in findings) and the auditor's answer.
const appealItemSchema = new mongoose.Schema(
  {
    finding: { type: Number, required: true, min: 0 },
    code: { type: String, default: '' },
    type: { type: String, default: '' },
    reason: { type: String, required: true },
    decision: { type: String, enum: APPEAL_DECISION_KEYS, default: undefined },
    reply: { type: String, default: '' },
  },
  { _id: false }
);

const appealSchema = new mongoose.Schema(
  {
    status: { type: String, enum: Object.values(APPEAL_STATUS), required: true },
    at: { type: Date, required: true },
    items: { type: [appealItemSchema], default: [] },
    answeredAt: { type: Date, default: null },
    accuracyBefore: { type: Number, default: undefined },
    accuracyAfter: { type: Number, default: undefined },
  },
  { _id: false }
);

// An auditor's review of one student's submitted chart. One row per (student, chart).
// `resultAt` is the ChartResult.at it reviewed: when the student submits again, the result gets a
// new `at`, so the audit no longer matches and the chart is back in the auditor's queue.
const chartAuditSchema = new mongoose.Schema(
  {
    student: { type: ObjectId, ref: 'User', required: true },
    chart: { type: String, ref: 'Chart', required: true },
    dept: { type: String, required: true },
    auditor: { type: ObjectId, ref: 'User', required: true },
    status: { type: String, enum: [AUDIT_STATUS.DRAFT, AUDIT_STATUS.COMPLETED], default: AUDIT_STATUS.DRAFT },
    resultAt: { type: Number, required: true },
    verdict: { type: String, enum: AUDIT_VERDICT_LIST, default: undefined },
    autoAccuracy: { type: Number, min: 0, max: 100, default: null }, // null = no automatic score (chart without an answer key)
    finalAccuracy: { type: Number, min: 0, max: 100, default: undefined },
    findings: { type: [findingSchema], default: [] },
    reviewed: { type: [String], default: [] }, // worksheet rows the auditor marked Agree
    feedback: { type: String, default: '' },
    completedAt: { type: Date, default: null },
    appeal: { type: appealSchema, default: undefined }, // the latest appeal (open or answered)
    appeals: { type: [appealSchema], default: [] }, // earlier answered appeals of this round, oldest first
    // Earlier audit rounds of this attempt: kept when the student corrects the chart and continues the
    // audit ({ round, resultAt, autoAccuracy, finalAccuracy, verdict, findings, feedback, appeal, appeals,
    // completedAt, auditorName }). Never removed; Redo moves the whole audit to ChartAttempt.
    rounds: { type: [Mixed], default: [] },
    finalizedAt: { type: Date, default: null }, // "Verify & complete": the student can only Redo after this
    reportSentAt: { type: Date, default: null }, // audit report last emailed to the student (queue "Report")
    reportSends: { type: Number, default: 0 },
  },
  { timestamps: true }
);

chartAuditSchema.index({ student: 1, chart: 1 }, { unique: true });
chartAuditSchema.index({ auditor: 1, status: 1 });
chartAuditSchema.plugin(toJSON);

module.exports = mongoose.model('ChartAudit', chartAuditSchema);
