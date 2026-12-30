const { FINDING_TYPES } = require('../config/auditors');

// Audit history: earlier rounds of an attempt (kept on ChartAudit.rounds when the student corrects
// the chart and continues the audit) and earlier attempts (ChartAttempt, kept on Redo). Nothing in
// here holds the answer key, so the same shape goes to the student and the auditor.

const labelOf = new Map(FINDING_TYPES.map((t) => [t.key, t.label]));
const withLabels = (findings = []) => findings.map((f) => ({ ...f, label: f.label || labelOf.get(f.type) || f.type }));

// Snapshot of a finished audit round, before the corrected submission replaces it.
const roundOf = (audit, result) => ({
  round: result.round || 1,
  resultAt: audit.resultAt,
  submittedAt: result.at,
  autoAccuracy: audit.autoAccuracy,
  finalAccuracy: audit.finalAccuracy ?? null,
  verdict: audit.verdict || null,
  findings: withLabels(audit.findings),
  feedback: audit.feedback || '',
  appeal: audit.appeal || null,
  appeals: audit.appeals || [],
  completedAt: audit.completedAt || null,
  auditorName: (result.audit && result.audit.auditorName) || '',
  endedAt: new Date(),
});

// One earlier attempt (ChartAttempt row) as shown in the history panel.
const attemptView = (a) => {
  const r = a.result || {};
  const audit = a.audit || {};
  const summary = r.audit || null;
  return {
    attempt: a.attempt,
    endedAt: a.endedAt,
    submittedAt: r.at || null,
    accuracy: r.accuracy ?? null,
    autoAccuracy: (r.autoAccuracy !== undefined ? r.autoAccuracy : r.accuracy) ?? null, // null = there was no automatic score
    finalizedAt: audit.finalizedAt || (summary && summary.finalizedAt) || null,
    audit: summary && {
      verdict: summary.verdict || null,
      finalAccuracy: summary.finalAccuracy ?? null,
      findings: withLabels(summary.findings),
      feedback: summary.feedback || '',
      appeal: summary.appeal || null,
      appeals: summary.appeals || [],
      auditorName: summary.auditorName || '',
      at: summary.at || null,
    },
    rounds: audit.rounds || [],
  };
};

module.exports = { withLabels, roundOf, attemptView };
